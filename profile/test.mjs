import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { SaxesParser } from 'saxes';
import { leetCard } from './lib/cards-leetcode.mjs';
import { renderStatsCard, renderLanguagesCard, renderStreakCard } from './lib/cards-data.mjs';
import { fetchLeetCode } from './lib/leetcode.mjs';

const config = JSON.parse(await fs.readFile('profile/config.json'));
const readme = await fs.readFile('README.md', 'utf8');
const files = await fs.readdir('profile/cards');
const pictures = [
  ...readme.matchAll(
    /<picture>.*?srcset="profile\/cards\/(.+?)-dark.svg"><img src="profile\/cards\/\1-light.svg" alt="[^"]+" width="(\d+%)"/g,
  ),
];
assert.equal(pictures.length, 12 + config.links.length + config.projects.length);
for (const [, id, width] of pictures) {
  const half = /^(stats|languages|leetcode-problems|leetcode-contests|project-\d+)$/;
  assert.equal(width, id.startsWith('link-') ? '23%' : half.test(id) ? '49%' : '100%');
  for (const mode of ['dark', 'light']) assert(files.includes(id + '-' + mode + '.svg'));
}
for (const item of [...config.links, ...config.projects])
  assert(readme.includes('href="' + item.url + '"'));
assert.equal(readme.split('href="https://leetcode.com/u/' + config.leetcode.username + '/"').length, 5);
for (const file of files.filter((x) => x.endsWith('.svg'))) {
  const svg = await fs.readFile('profile/cards/' + file, 'utf8');
  new SaxesParser({ xmlns: true }).write(svg).close();
  assert.match(svg, /data:font\/woff2;base64,d09GMg/);
  assert.match(svg, /prefers-reduced-motion: reduce[^}]*animation: none !important/);
  assert.match(svg, /@keyframes/);
  assert.doesNotMatch(svg, /<script|<image|@import|url\(['"]?https?:|>NaN|>undefined|>null|Sample data/);
  const match = file.match(/^project-(\d+)-/);
  if (match) {
    const lines = [...svg.matchAll(/font-size="13.5"[^>]*>([^<]+)</g)].map((m) => m[1]);
    assert.equal(lines.join(' '), config.projects[match[1] - 1].description.replaceAll('&', '&amp;'));
    assert(lines.every((line) => line.length * 13.5 * 0.6 < 562));
  }
}
const t = config.colors.dark;
for (const render of [renderStatsCard, renderLanguagesCard, renderStreakCard]) {
  assert.match(
    await render({ stats: { commits: null }, languages: null, calendar: null }, t, 'dark'),
    /N\/A/,
  );
}
assert.match(
  await leetCard('contests', { contests: { attended: 0, history: [] } }, t),
  /No rated contests yet/,
);
for (const k of ['activity', 'problems', 'contests'])
  assert.match(await leetCard(k, {}, t), /Data unavailable/);

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'profile-test-'));
const file = path.join(temp, 'cache.json');
const original = globalThis.fetch;
try {
  const cache = JSON.stringify({ username: config.leetcode.username, fetchedAt: 'previous' });
  await fs.writeFile(file, cache);
  for (const response of [
    () => new Response(null, { status: 429 }),
    () => Response.json({ data: null }),
    () => {
      throw new Error('offline');
    },
  ]) {
    globalThis.fetch = response;
    await fetchLeetCode(config.leetcode, file);
    assert.equal(await fs.readFile(file, 'utf8'), cache);
  }
} finally {
  globalThis.fetch = original;
  await fs.unlink(file);
  await fs.rmdir(temp);
}
console.log(
  'Passed XML, embedded assets, motion rules, README links and widths, project copy, missing data and cache tests.',
);
