import fs from 'node:fs/promises';

export const count = (n) => Number.isSafeInteger(n) && n >= 0;
export function check(ok) {
  if (!ok) throw new Error('Missing or invalid profile data');
}
const day = 86400000;
const date = (ms) => new Date(ms).toISOString().slice(0, 10);

export async function fetchLeetCode({ username, endpoint }, file, streaks) {
  const now = new Date().toISOString();
  const old = await fs
    .readFile(file, 'utf8')
    .then(JSON.parse)
    .catch(() => null);
  const cache = old?.username === username ? old : { username };
  async function query(fields) {
    const response = await fetch(endpoint, {
      method: 'POST',
      signal: AbortSignal.timeout(20000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'query($u:String!){' + fields + '}', variables: { u: username } }),
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const result = await response.json();
    check(!result.errors?.length && result.data);
    return result.data;
  }
  const jobs = {
    async problems() {
      const { matchedUser: m, allQuestionsCount: q } = await query(`
        allQuestionsCount {difficulty count}
        matchedUser(username:$u){profile{ranking} submitStatsGlobal{acSubmissionNum{difficulty count}}}`);
      const solved = m.submitStatsGlobal.acSubmissionNum;
      const get = (rows, k) => rows.find((r) => r.difficulty === k)?.count;
      const bars = ['Easy', 'Medium', 'Hard'].map((name) => {
        const n = get(solved, name),
          total = get(q, name);
        check(count(n) && count(total) && total > 0 && n <= total);
        return { name, n, total };
      });
      const total = get(solved, 'All');
      check(count(total) && total === bars.reduce((s, b) => s + b.n, 0));
      const rank = m.profile?.ranking;
      return { bars, total, rank: count(rank) && rank > 0 ? rank : cache.problems?.rank };
    },
    async contests() {
      const result =
        await query(`userContestRanking(username:$u){rating globalRanking attendedContestsCount}
        userContestRankingHistory(username:$u){attended rating contest{startTime}}`);
      const r = result.userContestRanking,
        rows = result.userContestRankingHistory;
      check(Array.isArray(rows) && rows.every((x) => typeof x.attended === 'boolean'));
      const history = rows
        .filter((x) => x.attended)
        .map((x) => {
          check(Number.isFinite(x.rating) && count(x.contest.startTime));
          return { rating: x.rating, date: date(x.contest.startTime * 1000) };
        })
        .sort((a, b) => a.date.localeCompare(b.date));
      if (!history.length && !r?.attendedContestsCount) {
        check(!cache.contests?.attended && (r === null || r?.attendedContestsCount === 0));
        return { attended: 0, history };
      }
      check(count(r.attendedContestsCount) && r.attendedContestsCount > 0 && Number.isFinite(r.rating));
      check(history.length || !cache.contests?.history?.length);
      return {
        history,
        attended: r.attendedContestsCount,
        rating: r.rating,
        rank: count(r.globalRanking) && r.globalRanking > 0 ? r.globalRanking : cache.contests?.rank,
      };
    },
    async activity() {
      const { matchedUser: m } = await query(
        'matchedUser(username:$u){userCalendar{submissionCalendar}}',
      );
      const raw = JSON.parse(m.userCalendar.submissionCalendar);
      check(raw && !Array.isArray(raw) && Object.keys(raw).length);
      const counts = new Map();
      for (const [ts, n] of Object.entries(raw)) {
        check(/^\d{9,10}$/.test(ts) && count(n));
        counts.set(date(Number(ts) * 1000), n);
      }
      const end = Date.parse(now.slice(0, 10));
      const days = Array.from({ length: 365 }, (_, i) => {
        const d = date(end - (364 - i) * day);
        return { date: d, contributionCount: counts.get(d) ?? 0 };
      });
      const total = days.reduce((s, d) => s + d.contributionCount, 0);
      check(total > 0);
      return {
        days,
        total,
        active: days.filter((d) => d.contributionCount).length,
        ...streaks([{ contributionDays: days }]),
      };
    },
  };
  let updated = false;
  await Promise.all(
    Object.entries(jobs).map(async ([key, job]) => {
      try {
        cache[key] = { ...(await job()), fetchedAt: now };
        updated = true;
        console.log('Updated LeetCode', key);
      } catch (e) {
        console.warn('Keeping cached LeetCode', key, e.message.match(/HTTP \d+/)?.[0] ?? e.name);
      }
    }),
  );
  if (updated) {
    cache.fetchedAt = now;
    await fs.writeFile(file + '.tmp', JSON.stringify(cache, null, 2));
    await fs.rename(file + '.tmp', file);
  }
}
