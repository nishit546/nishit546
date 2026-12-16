import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const OUT_DIR = path.join(__dirname, 'data');
const OUT_PATH = path.join(OUT_DIR, 'github.json');

const USER_QUERY = `
query($login: String!, $cursor: String) {
  user(login: $login) {
    followers {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(
      first: 100
      ownerAffiliations: OWNER
      isFork: false
      after: $cursor
    ) {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        name
        stargazerCount
        languages(first: 100, orderBy: { field: SIZE, direction: DESC }) {
          pageInfo { hasNextPage }
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

async function graphql(token, query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    signal: AbortSignal.timeout(20000),
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards-fetcher',
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    throw new Error(`GitHub HTTP ${res.status}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }
  return json.data;
}

function computeStreaks(weeks) {
  const days = weeks.flatMap((w) => w.contributionDays);
  if (days.length === 0) {
    return {
      currentStreak: { length: 0, start: null, end: null },
      longestStreak: { length: 0, start: null, end: null },
    };
  }

  let longest = { length: 0, start: null, end: null };
  let runLen = 0;
  let runStart = null;

  for (const day of days) {
    if (day.contributionCount > 0) {
      if (runLen === 0) runStart = day.date;
      runLen += 1;
      if (runLen >= longest.length) {
        longest = { length: runLen, start: runStart, end: day.date };
      }
    } else {
      runLen = 0;
      runStart = null;
    }
  }

  // Current streak: walk backwards from the last day.
  // If today has 0 contributions, allow yesterday to still count as active streak.
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].contributionCount === 0) {
    idx -= 1;
  }

  let curLen = 0;
  let curEnd = null;
  let curStart = null;
  while (idx >= 0 && days[idx].contributionCount > 0) {
    if (curLen === 0) curEnd = days[idx].date;
    curStart = days[idx].date;
    curLen += 1;
    idx -= 1;
  }

  return {
    currentStreak: { length: curLen, start: curStart, end: curEnd },
    longestStreak: longest,
  };
}

function aggregateLanguages(repos) {
  const totals = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node.name;
      const prev = totals.get(name) ?? { name, size: 0, color: edge.node.color };
      prev.size += edge.size;
      totals.set(name, prev);
    }
  }

  const sorted = [...totals.values()].sort((a, b) => b.size - a.size);
  const totalBytes = sorted.reduce((acc, item) => acc + item.size, 0);
  if (totalBytes === 0) return [];

  return sorted.map((item) => ({
    name: item.name,
    size: item.size,
    percent: (item.size / totalBytes) * 100,
    color: item.color,
  }));
}

async function loadDotEnv() {
  try {
    const raw = await fs.readFile(path.join(ROOT, '.env'), 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // .env is optional
  }
}

import { fetchLeetCode, count, check } from './lib/leetcode.mjs';

async function github() {
  await loadDotEnv();
  const token = (process.env.PROFILE_TOKEN || process.env.GITHUB_TOKEN)?.trim();
  if (!token) {
    console.log('Set GITHUB_TOKEN or PROFILE_TOKEN for GitHub. Keeping any cached data.');
    return;
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const login = config.username;

  let cursor = null;
  let hasNextPage = true;
  let userMeta = null;
  const allRepos = [];

  while (hasNextPage) {
    const data = await graphql(token, USER_QUERY, { login, cursor });
    const user = data?.user;
    if (!user) {
      throw new Error(`GitHub user "${login}" not found.`);
    }
    if (!userMeta) {
      userMeta = user;
    }
    const page = user.repositories;
    check(
      count(page.totalCount) &&
        Array.isArray(page.nodes) &&
        typeof page.pageInfo.hasNextPage === 'boolean',
    );
    check(!page.pageInfo.hasNextPage || (page.pageInfo.endCursor && page.pageInfo.endCursor !== cursor));
    for (const repo of page.nodes) {
      check(count(repo.stargazerCount));
      let info = repo.languages.pageInfo;
      while (info.hasNextPage) {
        check(info.endCursor);
        const next = await graphql(
          token,
          `
            query ($login: String!, $name: String!, $after: String!) {
              repository(owner: $login, name: $name) {
                languages(first: 100, after: $after, orderBy: { field: SIZE, direction: DESC }) {
                  pageInfo {
                    hasNextPage
                    endCursor
                  }
                  edges {
                    size
                    node {
                      name
                      color
                    }
                  }
                }
              }
            }
          `,
          { login, name: repo.name, after: info.endCursor },
        );
        const more = next.repository.languages;
        check(more.edges.length && more.pageInfo.endCursor !== info.endCursor);
        repo.languages.edges.push(...more.edges);
        info = more.pageInfo;
      }
      check(info.hasNextPage === false);
      for (const edge of repo.languages.edges) check(count(edge.size) && edge.node.name);
    }
    allRepos.push(...(user.repositories?.nodes ?? []));
    hasNextPage = Boolean(user.repositories?.pageInfo?.hasNextPage);
    cursor = user.repositories?.pageInfo?.endCursor ?? null;
  }

  const cc = userMeta.contributionsCollection;
  const calendar = cc.contributionCalendar;
  check(allRepos.length === userMeta.repositories.totalCount);
  check(
    [
      cc.totalCommitContributions,
      cc.totalPullRequestContributions,
      cc.totalIssueContributions,
      userMeta.followers.totalCount,
      calendar.totalContributions,
    ].every(count),
  );
  const days = calendar.weeks.flatMap((w) => w.contributionDays);
  check(
    days.length >= 365 &&
      days.every(
        (d, i) =>
          count(d.contributionCount) &&
          Number.isFinite(Date.parse(d.date)) &&
          (!i || Date.parse(d.date) - Date.parse(days[i - 1].date) === 86400000),
      ),
  );
  const { currentStreak, longestStreak } = computeStreaks(calendar.weeks);
  check(new Set(allRepos.map((r) => r.name)).size === allRepos.length);
  const totalStars = allRepos.reduce((sum, r) => sum + (r.stargazerCount ?? 0), 0);

  const payload = {
    fetchedAt: new Date().toISOString(),
    username: login,
    stats: {
      commits: cc.totalCommitContributions,
      prs: cc.totalPullRequestContributions ?? 0,
      issues: cc.totalIssueContributions ?? 0,
      stars: totalStars,
      repos: userMeta.repositories?.totalCount ?? allRepos.length,
      followers: userMeta.followers?.totalCount ?? 0,
    },
    languages: aggregateLanguages(allRepos),
    calendar: {
      totalContributions: calendar.totalContributions ?? 0,
      weeks: calendar.weeks,
      currentStreak,
      longestStreak,
    },
  };

  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.writeFile(OUT_PATH + '.tmp', JSON.stringify(payload, null, 2), 'utf8');
  await fs.rename(OUT_PATH + '.tmp', OUT_PATH);
  console.log(`Saved GitHub data for ${login} to ${path.relative(ROOT, OUT_PATH)}`);
}

const config = JSON.parse(await fs.readFile(CONFIG_PATH));
await fs.mkdir(OUT_DIR, { recursive: true });
const results = await Promise.allSettled([
  github(),
  fetchLeetCode(config.leetcode, path.join(OUT_DIR, 'leetcode.json'), computeStreaks),
]);
results.forEach((r, i) => {
  if (r.status === 'rejected')
    console.warn(
      ['GitHub', 'LeetCode'][i],
      'update failed. Keeping cache.',
      r.reason.name,
      r.reason.message.match(/HTTP \d+/)?.[0] ?? '',
    );
});
