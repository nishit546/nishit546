import { wrapSvg, escXml } from './theme.mjs';
import { buildSubsetFontCss } from './font.mjs';

const number = (n) => (Number.isFinite(n) ? Math.round(n).toLocaleString('en-US') : 'N/A');
const css = `
  .step,.pulse {transform-box:fill-box;transform-origin:center;animation:build 12s ease infinite both}
  .pulse {animation-name:glow}
  @keyframes build {
    0%,96%,100% {opacity:0;transform:scale(.78)}
    6%,86% {opacity:1;transform:scale(1)}
  }
  @keyframes glow {
    0%,96%,100% {opacity:0}
    6%,86% {opacity:1}
    19% {filter:brightness(1.6);transform:scale(1.14)}
    25% {filter:brightness(1);transform:scale(1)}
  }`;

export async function leetCard(kind, data, t, config) {
  const wide = ['heading', 'activity'].includes(kind);
  const width = wide ? 1280 : 630,
    height = kind === 'heading' ? 108 : 340;
  const muted = t.secondaryText,
    accent = t.squares[4],
    gold = t.amber[4];
  let body = '',
    regular = '',
    bold = '';
  function text(x, y, value, size = 16, color = t.text, strong = false, anchor = 'start', delay = null) {
    if (strong) bold += value;
    else regular += value;
    const motion = delay === null ? '' : `class="step" style="animation-delay:${delay}s"`;
    body += `<text ${motion} x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${strong ? 700 : 400}" fill="${color}">${escXml(value)}</text>`;
  }
  function square(x, y, s, color, delay = 0, glow = false, w = s) {
    body += `<rect x="${x}" y="${y}" width="${w}" height="${s}" rx="2" fill="${color}" class="${glow ? 'pulse' : 'step'}" style="animation-delay:${delay.toFixed(3)}s"/>`;
  }
  const title = {
    heading: 'Competitive Programming',
    problems: 'PROBLEMS SOLVED',
    contests: 'CONTEST RATING',
    activity: 'SUBMISSION ACTIVITY',
  }[kind];
  const d = data[kind];
  if (kind === 'heading') {
    [
      '00000100',
      '00001000',
      '00010000',
      '00101100',
      '01000010',
      '10011111',
      '01000000',
      '00100010',
      '00011100',
    ].forEach((row, i) =>
      [...row].forEach((bit, j) => {
        if (bit === '1') square(42 + j * 8, 18 + i * 8, 7, i === 5 ? t.text : gold, (i + j) * 0.063);
      }),
    );
    text(134, 48, title, 28, t.text, true);
    text(134, 78, 'LeetCode · Data Structures & Algorithms', 18, muted);
    for (let i = 0; i < 84; i++)
      square(
        943 + 14 * (i % 21),
        28 + 14 * Math.floor(i / 21),
        10,
        t.amber[(i * 17 + (i % 7)) % 5],
        (i % 21) * 0.06,
      );
  } else {
    square(34, 26, 12, t.squares[3]);
    text(56, 37, title, 15, t.text, true);
    if (d?.days?.length)
      text(
        width - 34,
        37,
        d.days[0].date + ' / ' + d.days.at(-1).date + ' UTC',
        14,
        muted,
        false,
        'end',
      );
    if (!d || (kind === 'activity' && !d.days?.length)) {
      text(width / 2, 180, 'Data unavailable', 21, muted, true, 'middle', 0.2);
    } else if (kind === 'problems') {
      text(34, 106, number(d.total), 52, t.text, true, 'start', 0.12);
      text(594, 99, 'Global rank  ' + number(d.rank), 18, muted, false, 'end', 0.22);
      d.bars?.forEach(({ name, n, total }, i) => {
        const y = 147 + i * 61,
          color = config.difficulty[i];
        square(36, y - 12, 12, color, i * 0.28);
        text(60, y, name, 17, t.text, true, 'start', i * 0.28);
        text(594, y, number(n) + ' / ' + number(total), 17, t.text, false, 'end', i * 0.28);
        for (let j = 0; j < 35; j++) {
          const x = 36 + j * 16,
            delay = i * 0.28 + j * 0.024;
          square(x, y + 11, 13, t.squares[0], delay);
          const fraction = Math.min(1, (35 * n) / total - j);
          if (fraction > 0) square(x, y + 11, 13, color, delay + 0.18, false, 13 * fraction);
        }
      });
    } else if (kind === 'contests') {
      if (!d.attended) {
        for (let i = 0; i < 5; i++) square(259 + i * 24, 112, 16, t.amber[i], i * 0.14);
        text(
          315,
          184,
          d.attended === 0 ? 'No rated contests yet' : 'Contest data unavailable',
          24,
          t.text,
          true,
          'middle',
        );
        text(315, 222, 'Rating history will appear here.', 16, muted, false, 'middle');
      } else {
        const h = d.history ?? [],
          values = h.map((p) => p.rating);
        const min = Math.min(...values),
          max = Math.max(...values);
        [d.rating, d.rank, d.attended, max].forEach((value, i) => {
          text(34 + i * 145, 84, ['Rating', 'Global rank', 'Contests', 'Peak'][i], 15, muted);
          text(34 + i * 145, 116, number(value), 24, t.text, true, 'start', i * 0.11);
        });
        if (!h.length) text(315, 224, 'History unavailable', 17, muted, false, 'middle');
        else {
          const X = (i) => (h.length === 1 ? 335 : 94 + (480 * i) / (h.length - 1));
          const Y = (v) => (max === min ? 210 : 264 - (106 * (v - min)) / (max - min));
          for (const v of new Set([min, max])) {
            text(34, Y(v) + 5, number(v), 14, muted);
            body += `<path d="M88 ${Y(v)}h502" stroke="${t.border}"/>`;
          }
          h.forEach(({ rating, date }, i) => {
            const x = X(i),
              y = Y(rating),
              delay = (i / h.length) * 1.5;
            if (i)
              body += `<path class="step" style="animation-delay:${delay}s" d="M${X(i - 1)} ${Y(values[i - 1])}L${x} ${y}" stroke="${gold}" stroke-width="2"/>`;
            square(x - 5, y - 5, 10, accent, delay);
            if (!i || i === h.length - 1)
              text(x, 307, date, 14, muted, false, h.length === 1 ? 'middle' : i ? 'end' : 'start');
          });
        }
      }
    } else {
      const offset = new Date(d.days[0].date).getUTCDay();
      const peak = Math.max(...d.days.map((v) => v.contributionCount));
      ['Mon', 'Wed', 'Fri'].forEach((v, i) => text(34, 111 + i * 42, v, 14, muted));
      let last = -4;
      d.days.forEach(({ date, contributionCount: n }, i) => {
        const w = Math.floor((offset + i) / 7),
          x = 83 + w * 22,
          y = 76 + ((offset + i) % 7) * 21;
        if (date.endsWith('-01') && w - last >= 3) {
          text(
            x,
            65,
            new Date(date).toLocaleString('en', { month: 'short', timeZone: 'UTC' }),
            14,
            muted,
          );
          last = w;
        }
        const lit = date >= d.longestStreak?.start && date <= d.longestStreak?.end;
        square(
          x,
          y,
          17,
          t.amber[n ? Math.ceil(4 * Math.sqrt(n / peak)) : 0],
          w * 0.022 + (lit ? i * 0.001 : 0),
          lit,
        );
      });
      [d.total, d.active, d.currentStreak?.length, d.longestStreak?.length].forEach((v, i) => {
        text(
          83 + i * 298,
          260,
          ['Submissions', 'Active days', 'Current streak', 'Longest streak'][i],
          16,
          muted,
        );
        text(
          83 + i * 298,
          300,
          number(v) + (i > 1 ? (v === 1 ? ' day' : ' days') : ''),
          27,
          t.text,
          true,
          'start',
          0.1 * i,
        );
      });
    }
  }
  return wrapSvg({
    width,
    height,
    title,
    body,
    theme: t,
    css: css + (await buildSubsetFontCss(regular, bold)),
  });
}
