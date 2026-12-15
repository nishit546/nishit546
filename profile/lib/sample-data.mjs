function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function getSampleData(username) {
  const rand = seededRandom(5462026);
  const weeks = [];
  const endDate = new Date('2026-12-15T00:00:00Z');
  const totalDays = 53 * 7;
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - (totalDays - 1));

  // Create a realistic sample year with a clear 18-day longest streak and 5-day current streak
  const days = [];
  let totalContributions = 0;

  for (let i = 0; i < totalDays; i += 1) {
    const d = new Date(startDate);
    d.setUTCDate(d.getUTCDate() + i);
    const iso = d.toISOString().slice(0, 10);

    let count = 0;
    if (i >= 180 && i <= 197) {
      count = 2 + Math.floor(rand() * 7); // 18-day longest streak
    } else if (i >= totalDays - 5) {
      count = 1 + Math.floor(rand() * 5); // 5-day current streak
    } else if (i === totalDays - 6) {
      count = 0;
    } else {
      const r = rand();
      if (r > 0.42) count = 1 + Math.floor(rand() * 6);
      if (r > 0.85) count += 4;
    }

    totalContributions += count;
    const level =
      count === 0 ? 'NONE'
      : count <= 2 ? 'FIRST_QUARTILE'
      : count <= 4 ? 'SECOND_QUARTILE'
      : count <= 7 ? 'THIRD_QUARTILE'
      : 'FOURTH_QUARTILE';

    days.push({ date: iso, contributionCount: count, contributionLevel: level });
  }

  for (let w = 0; w < 53; w += 1) {
    weeks.push({ contributionDays: days.slice(w * 7, w * 7 + 7) });
  }

  return {
    isSample: true,
    username,
    stats: {
      commits: 412,
      prs: 28,
      issues: 14,
      stars: 19,
      repos: 24,
      followers: 5,
    },
    languages: [
      { name: 'TypeScript', percent: 38.4, size: 384000 },
      { name: 'JavaScript', percent: 31.2, size: 312000 },
      { name: 'Python', percent: 14.6, size: 146000 },
      { name: 'CSS', percent: 8.8, size: 88000 },
      { name: 'HTML', percent: 7.0, size: 70000 },
    ],
    calendar: {
      totalContributions,
      weeks,
      currentStreak: {
        length: 5,
        start: days[totalDays - 5].date,
        end: days[totalDays - 1].date,
      },
      longestStreak: {
        length: 18,
        start: days[180].date,
        end: days[197].date,
      },
    },
  };
}
