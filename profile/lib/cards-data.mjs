import { buildSubsetFontCss } from './font.mjs';
import { renderIconSvg } from './icons.mjs';
import { escXml, getLanguagePalette, wrapSvg } from './theme.mjs';

function sampleBadge(isSample, x, y, theme) {
  if (!isSample) return '';
  return `
    <g>
      <rect x="${x - 96}" y="${y - 14}" width="96" height="20" rx="4" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1" />
      <text x="${x - 48}" y="${y}" text-anchor="middle" font-size="11" fill="${theme.secondaryText}">Sample data</text>
    </g>
  `;
}

function wrapLines(text, maxChars) {
  const words = String(text).split(/\s+/).flatMap(word=>word.match(new RegExp(`.{1,${maxChars}}`, "gu")) ?? []);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if ((cur + ' ' + w).length <= maxChars) {
      cur += ' ' + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function formatRange(start, end) {
  if (!start || !end) return '—';
  const fmt = (iso) => {
    const d = new Date(`${iso}T00:00:00Z`);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  };
  return `${fmt(start)} – ${fmt(end)}`;
}

export async function renderStatsCard(data, theme, mode) {
  const width = 630;
  const height = 340;
  const s = data.stats ?? {};
  const metrics = [
    { label: 'Commits', value: s.commits },
    { label: 'PRs', value: s.prs },
    { label: 'Issues', value: s.issues },
    { label: 'Stars', value: s.stars },
    { label: 'Repos', value: s.repos },
  ];

  const heading = 'GITHUB STATS  /  LOG SCALE';
  const sampleTxt = data.isSample ? 'Sample data' : '';
  const scope = 'Past year: commits, PRs, issues  /  Now: owned non-fork stars & repos';
  let regChars = sampleTxt + scope;
  let boldChars = heading;

  const maxBlocks = 10;
  const blockW = 14;
  const blockH = 14;
  const blockGap = 4;
  const colSpacing = 118;
  const startX = 79;
  const baseY = 278;

  const towersSvg = metrics
    .map((m, colIdx) => {
      const val = Math.max(0, Number(m.value) || 0);
      const blocks =
        val === 0 ? 0 : Math.min(maxBlocks, Math.max(1, Math.round(Math.log10(val + 1) * 3.2)));
      const cx = startX + colIdx * colSpacing;
      const valStr = Number.isFinite(m.value) ? String(val) : 'N/A';
      regChars += m.label;
      boldChars += valStr;

      const rects = [];
      for (let b = 0; b < blocks; b += 1) {
        const y = baseY - (b + 1) * (blockH + blockGap);
        const shadeIdx = Math.min(4, 1 + Math.floor((b / maxBlocks) * 4));
        const fill = mode === 'light' ? theme.squares[shadeIdx] : theme.squares[shadeIdx];
        const delay = (colIdx * 0.16 + b * 0.06).toFixed(2);
        for (const dx of [-18,0,18]) rects.push(
          `<rect class="drop-b" x="${cx + dx - blockW / 2}" y="${y}" width="${blockW}" height="${blockH}" rx="3" fill="${fill}" style="animation-delay:${delay}s" />`
        );
      }

      const topY = baseY - blocks * (blockH + blockGap) - 10;
      const numDelay = (colIdx * 0.16 + blocks * 0.06 + 0.08).toFixed(2);

      return `
        <g>
          ${rects.join('\n')}
          <text class="num-pop" x="${cx}" y="${topY}" text-anchor="middle" font-size="16" font-weight="700" fill="${theme.text}" style="animation-delay:${numDelay}s">${escXml(valStr)}</text>
          <text x="${cx}" y="306" text-anchor="middle" font-size="13" fill="${theme.secondaryText}">${escXml(m.label)}</text>
        </g>
      `;
    })
    .join('\n');

  const fontCss = await buildSubsetFontCss(regChars, boldChars);

  const css = `
    ${fontCss}
    .drop-b {
      animation: dropBlock 12s linear infinite both;
    }
    @keyframes dropBlock {
      0% { opacity: 0; transform: translateY(-24px); }
      7%, 85% { opacity: 1; transform: translateY(0); }
      93%, 100% { opacity: 0; transform: translateY(-10px); }
    }
    .num-pop {
      animation: numFade 12s linear infinite both;
    }
    @keyframes numFade {
      0% { opacity: 0; }
      7%, 85% { opacity: 1; }
      93%, 100% { opacity: 0; }
    }
  `;

  const body = `
    <rect x="34" y="26" width="12" height="12" rx="2.5" fill="${theme.squares[3]}" />
    <text x="56" y="37" font-size="15" font-weight="700" fill="${theme.text}">${escXml(heading)}</text>
    ${sampleBadge(data.isSample, width - 30, 36, theme)}
    <text x="315" y="329" font-size="12" text-anchor="middle" fill="${theme.secondaryText}">${escXml(scope)}</text>
    ${towersSvg}
  `;

  return wrapSvg({
    width,
    height,
    title: 'GitHub Stats',
    css,
    body,
    theme,
  });
}

function allocate100(langs) {
  if (!langs.length) return [];
  const top = langs.slice(0, 4);
  const restPct = langs.slice(4).reduce((sum, l) => sum + l.percent, 0);
  const items = [...top];
  if (restPct > 0) {
    items.push({ name: 'Other', percent: restPct });
  }
  const totalPct = items.reduce((s, l) => s + l.percent, 0) || 1;
  const raw = items.map((l) => (l.percent / totalPct) * 100);
  const floors = raw.map((v) => Math.floor(v));
  let rem = 100 - floors.reduce((a, b) => a + b, 0);
  const order = raw
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < rem; k += 1) {
    floors[order[k % order.length].i] += 1;
  }
  return items.map((l, i) => ({
    name: l.name,
    percent: l.percent,
    squares: floors[i],
  }));
}

export async function renderLanguagesCard(data, theme, mode) {
  const width = 630;
  const height = 340;
  const heading = 'LANGUAGES  /  OWNED NON-FORKS';
  const palette = getLanguagePalette(theme, mode);
  const buckets = allocate100(data.languages ?? []);

  let regChars = data.isSample ? 'Sample data' : buckets.length ? '' : 'N/A';
  let boldChars = heading;

  const cellColors = [];
  buckets.forEach((b, idx) => {
    const color = palette[idx % palette.length];
    for (let k = 0; k < b.squares; k += 1) {
      cellColors.push(color);
    }
  });
  while (cellColors.length < 100) cellColors.push(theme.squares[0]);

  const sq = 19;
  const gap = 3;
  const x0 = 40;
  const y0 = 76;
  const gridRects = [];

  for (let i = 0; i < 100; i += 1) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = x0 + c * (sq + gap);
    const y = y0 + r * (sq + gap);
    const delay = (i * 0.018).toFixed(2);
    gridRects.push(
      `<rect class="l-sq" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${cellColors[i]}" style="animation-delay:${delay}s" />`
    );
  }

  const legendX = 296;
  const legendY0 = 98;
  const legendSvg = buckets
    .map((b, idx) => {
      const y = legendY0 + idx * 42;
      const color = palette[idx % palette.length];
      const pctStr = `${b.percent.toFixed(2)}%`;
      regChars += b.name + pctStr;
      const delay = (0.2 + idx * 0.14).toFixed(2);
      return `
        <g class="leg-in" style="animation-delay:${delay}s">
          <rect x="${legendX}" y="${y - 12}" width="14" height="14" rx="3" fill="${color}" />
          <text x="${legendX + 24}" y="${y}" font-size="14" fill="${theme.text}">${escXml(b.name)}</text>
          <text x="590" y="${y}" text-anchor="end" font-size="13" fill="${theme.secondaryText}">${escXml(pctStr)}</text>
        </g>
      `;
    })
    .join('\n');

  const fontCss = await buildSubsetFontCss(regChars, boldChars);

  const css = `
    ${fontCss}
    .l-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: lPop 12s linear infinite both;
    }
    @keyframes lPop {
      0% { opacity: 0; transform: scale(0.3); }
      6%, 85% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.3); }
    }
    .leg-in {
      animation: legFade 12s linear infinite both;
    }
    @keyframes legFade {
      0% { opacity: 0; transform: translateX(8px); }
      8%, 85% { opacity: 1; transform: translateX(0); }
      93%, 100% { opacity: 0; transform: translateX(8px); }
    }
  `;

  const body = `
    <rect x="34" y="26" width="12" height="12" rx="2.5" fill="${theme.squares[3]}" />
    <text x="56" y="37" font-size="15" font-weight="700" fill="${theme.text}">${escXml(heading)}</text>
    ${sampleBadge(data.isSample, width - 30, 36, theme)}
    ${gridRects.join('\n')}
    ${legendSvg || `<text x="345" y="180" fill="${theme.text}">N/A</text>`}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Top Languages',
    css,
    body,
    theme,
  });
}

const LEVEL_INDEX = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

export async function renderStreakCard(data, theme, mode) {
  const width = 1280;
  const height = 260;
  const cal = data.calendar ?? {};
  const weeks = cal.weeks ?? [];
  const longest = cal.longestStreak ?? { length: "N/A", start: null, end: null };
  const current = cal.currentStreak ?? { length: "N/A", start: null, end: null };

  const heading = 'CONTRIBUTION STREAK';
  const totalVal = String(cal.totalContributions ?? "N/A");
  const curVal = `${current.length} ${current.length===1?'day':'days'}`;
  const longVal = `${longest.length} ${longest.length===1?'day':'days'}`;
  const totalSub = weeks.length ? weeks[0].contributionDays[0].date+' / '+weeks.at(-1).contributionDays.at(-1).date : 'Unavailable';
  const curSub = formatRange(current.start, current.end);
  const longSub = formatRange(longest.start, longest.end);

  const labels = ['Total Contributions', 'Current Streak', 'Longest Streak'];
  const regChars =
    (data.isSample ? 'Sample data' : '') +
    labels.join('') +
    totalSub +
    curSub +
    longSub;
  const boldChars = heading + totalVal + curVal + longVal;

  const sq = 12;
  const gap = 3;
  const x0 = 46;
  const y0 = 84;
  const streakHighlight = mode === 'light' ? '#FF2A30' : '#FF8588';

  // Track longest streak day index for sequential highlight
  let streakIdx = 0;
  const rects = [];

  weeks.forEach((week, wIdx) => {
    (week.contributionDays ?? []).forEach((day, dIdx) => {
      const x = x0 + wIdx * (sq + gap);
      const y = y0 + new Date(day.date).getUTCDay() * (sq + gap);
      const lvl = LEVEL_INDEX[day.contributionLevel] ?? (day.contributionCount > 0 ? 2 : 0);
      const baseFill = theme.squares[lvl];
      const inLongest =
        longest.start &&
        longest.end &&
        day.date >= longest.start &&
        day.date <= longest.end &&
        day.contributionCount > 0;

      if (inLongest) {
        const popDelay = (wIdx * 0.022).toFixed(2);
        const litDelay = (1.5 + streakIdx * Math.min(.055, 3 / longest.length)).toFixed(2);
        streakIdx += 1;
        rects.push(
          `<rect class="g-sq" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.5" fill="${baseFill}" style="animation-delay:${popDelay}s" />`,
          `<rect class="s-lit" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.5" fill="${streakHighlight}" stroke="${theme.text}" stroke-width="0.9" style="animation-delay:${litDelay}s" />`
        );
      } else {
        const popDelay = (wIdx * 0.022).toFixed(2);
        rects.push(
          `<rect class="g-sq" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.5" fill="${baseFill}" style="animation-delay:${popDelay}s" />`
        );
      }
    });
  });

  const statX = 876;
  const statsBlock = `
    <g class="st-in" style="animation-delay:0.4s">
      <text x="${statX}" y="94" font-size="12" fill="${theme.secondaryText}">${escXml(labels[0])}</text>
      <text x="${statX}" y="118" font-size="22" font-weight="700" fill="${theme.text}">${escXml(totalVal)}</text>
      <text x="${statX + 190}" y="116" font-size="12" fill="${theme.secondaryText}">${escXml(totalSub)}</text>
    </g>
    <g class="st-in" style="animation-delay:0.6s">
      <text x="${statX}" y="152" font-size="12" fill="${theme.secondaryText}">${escXml(labels[1])}</text>
      <text x="${statX}" y="176" font-size="22" font-weight="700" fill="${theme.text}">${escXml(curVal)}</text>
      <text x="${statX + 190}" y="174" font-size="12" fill="${theme.secondaryText}">${escXml(curSub)}</text>
    </g>
    <g class="st-in" style="animation-delay:0.8s">
      <text x="${statX}" y="210" font-size="12" fill="${theme.secondaryText}">${escXml(labels[2])}</text>
      <text x="${statX}" y="234" font-size="22" font-weight="700" fill="${theme.squares[3]}">${escXml(longVal)}</text>
      <text x="${statX + 190}" y="232" font-size="12" fill="${theme.secondaryText}">${escXml(longSub)}</text>
    </g>
  `;

  const fontCss = await buildSubsetFontCss(regChars, boldChars);

  const css = `
    ${fontCss}
    .g-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: gPop 12s linear infinite both;
    }
    @keyframes gPop {
      0% { opacity: 0; transform: scale(0.3); }
      6%, 85% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.3); }
    }
    .s-lit {
      transform-box: fill-box;
      transform-origin: center;
      animation: sLit 12s linear infinite both;
    }
    @keyframes sLit {
      0%, 4% { opacity: 0; transform: scale(0.8); }
      10%, 84% { opacity: 1; transform: scale(1); }
      92%, 100% { opacity: 0; transform: scale(0.8); }
    }
    .st-in {
      animation: stFade 12s linear infinite both;
    }
    @keyframes stFade {
      0% { opacity: 0; transform: translateX(8px); }
      8%, 85% { opacity: 1; transform: translateX(0); }
      93%, 100% { opacity: 0; transform: translateX(8px); }
    }
  `;

  const body = `
    <rect x="46" y="26" width="12" height="12" rx="2.5" fill="${theme.squares[3]}" />
    <text x="68" y="37" font-size="15" font-weight="700" fill="${theme.text}">${escXml(heading)}</text>
    ${sampleBadge(data.isSample, width - 46, 36, theme)}
    ${rects.join('\n')}
    <line x1="852" y1="74" x2="852" y2="236" stroke="${theme.border}" stroke-width="1.2" />
    ${statsBlock}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Contribution Streak',
    css,
    body,
    theme,
  });
}

export async function renderProjectsHeadingCard(config, theme) {
  const width = 1280;
  const height = 72;
  const heading = 'FEATURED PROJECTS';
  const countTxt = `${(config.projects ?? []).length} REPOSITORIES`;

  const fontCss = await buildSubsetFontCss(countTxt, heading);
  const css = `
    ${fontCss}
    .h-sq {
      animation: hPop 12s linear infinite both;
    }
    @keyframes hPop {
      0% { opacity: 0; transform: scale(0.4); }
      8%, 85% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.4); }
    }
  `;

  const squares = [0, 1, 2, 3]
    .map((i) => {
      const x = 46 + i * 16;
      return `<rect class="h-sq" x="${x}" y="30" width="12" height="12" rx="2.5" fill="${theme.squares[i + 1]}" style="animation-delay:${(i * 0.08).toFixed(2)}s" />`;
    })
    .join('');

  const body = `
    ${squares}
    <text x="120" y="41" font-size="16" font-weight="700" fill="${theme.text}">${escXml(heading)}</text>
    <text x="${width - 46}" y="41" text-anchor="end" font-size="13" fill="${theme.secondaryText}">${escXml(countTxt)}</text>
  `;

  return wrapSvg({
    width,
    height,
    title: 'Featured Projects',
    css,
    body,
    theme,
  });
}

export async function renderProjectCard(project, index, theme, mode) {
  const width = 630;
  const height = 228;
  const descLines = wrapLines(project.description, 62);
  const extra = Math.max(0,descLines.length - 4) * 22;
  const tags = project.tags ?? [];

  const regChars = descLines.join('') + project.language + tags.join('');
  const boldChars = project.name;
  const fontCss = await buildSubsetFontCss(regChars, boldChars);

  const baseDelay = index * 0.14;

  const descSvg = descLines
    .map(
      (line, i) =>
        `<text class="p-el" x="34" y="${84 + i * 22}" font-size="13.5" fill="${theme.secondaryText}" style="animation-delay:${(baseDelay + 0.12 + i * 0.06).toFixed(2)}s">${escXml(line)}</text>`
    )
    .join('\n');

  // Tag pills at bottom
  let tagX = 34;
  const tagY = 176 + extra;
  const tagsSvg = tags
    .map((tag, i) => {
      const padW = Math.max(54, tag.length * 7.4 + 20);
      const el = `
        <g class="p-el" style="animation-delay:${(baseDelay + 0.25 + i * 0.07).toFixed(2)}s">
          <rect x="${tagX}" y="${tagY}" width="${padW}" height="24" rx="4" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1" />
          <text x="${tagX + padW / 2}" y="${tagY + 16}" text-anchor="middle" font-size="11.5" fill="${theme.text}">${escXml(tag)}</text>
        </g>
      `;
      tagX += padW + 10;
      return el;
    })
    .join('\n');

  const langDotColor = mode === 'light' ? theme.squares[3] : theme.squares[4];

  const css = `
    ${fontCss}
    .p-el {
      animation: pFade 12s linear infinite both;
    }
    @keyframes pFade {
      0% { opacity: 0; transform: translateY(6px); }
      8%, 85% { opacity: 1; transform: translateY(0); }
      93%, 100% { opacity: 0; transform: translateY(6px); }
    }
  `;

  const body = `
    <g class="p-el" style="animation-delay:${baseDelay.toFixed(2)}s">
      <rect x="34" y="30" width="14" height="14" rx="3" fill="${theme.squares[3]}" />
      <text x="58" y="43" font-size="18" font-weight="700" fill="${theme.text}">${escXml(project.name)}</text>
      <rect x="${width - 167}" y="31" width="10" height="10" rx="2.5" fill="${langDotColor}" />
      <text x="${width - 149}" y="41" font-size="13" fill="${theme.secondaryText}">${escXml(project.language)}</text>
    </g>
    <path class="p-el" d="M587 47l14-14m-12 0h12v12" stroke="${theme.text}" stroke-width="2" fill="none"/>
    ${[0,1,2,3].map(i=>`<rect class="p-el" style="animation-delay:${i*.15}s" x="${548+i*13}" y="${184+extra}" width="9" height="9" rx="2" fill="${theme.squares[i+1]}"/>`).join('')}
    ${descSvg}
    ${tagsSvg}
  `;

  return wrapSvg({
    width,
    height: height + extra,
    title: `${project.name} — ${project.language}`,
    css,
    body,
    theme,
  });
}

export async function renderLinkCard(link, index, theme) {
  const width = 305;
  const height = 96;
  const fontCss = await buildSubsetFontCss(link.handle, link.label);
  const delay = (index * 0.12).toFixed(2);

  const css = `
    ${fontCss}
    .lk-in {
      animation: lkPop 12s linear infinite both;
    }
    @keyframes lkPop {
      0% { opacity: 0; transform: scale(0.92); }
      8%, 85% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.92); }
    }
  `;

  const iconSvg = renderIconSvg(link.icon, {
    x: 34,
    y: 35,
    size: 26,
    color: theme.text,
  });

  const body = `
    <g class="lk-in" style="animation-delay:${delay}s;transform-origin:center">
      <rect x="22" y="23" width="50" height="50" rx="8" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1" />
      ${[0,1,2,3].map(i=>`<rect class="lk-in" style="animation-delay:${.2*i}s" x="${24+39*(i%2)}" y="${25+39*Math.floor(i/2)}" width="6" height="6" rx="1" fill="${theme.squares[2]}"/>`).join('')}
      ${iconSvg}
      <text x="88" y="44" font-size="15" font-weight="700" fill="${theme.text}">${escXml(link.label)}</text>
      <text x="88" y="65" font-size="11.5" fill="${theme.secondaryText}">${escXml(link.handle)}</text>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    title: `${link.label} (${link.handle})`,
    css,
    body,
    theme,
  });
}

export async function renderFooterCard(theme) {
  const width = 1280;
  const height = 110;
  const cmd = '$ git push origin main';
  const status = 'Everything up-to-date';
  const fontCss = await buildSubsetFontCss(cmd, status);

  const count = 44;
  const sq = 22;
  const gap = 5;
  const x0 = 48;
  const y0 = 60;

  const barRects = [];
  for (let i = 0; i < count; i += 1) {
    const x = x0 + i * (sq + gap);
    const delay = (i * 0.035).toFixed(2);
    const shadeIdx = 1 + (i % 4);
    barRects.push(
      `<rect x="${x}" y="${y0}" width="${sq}" height="${sq}" rx="3" fill="${theme.squares[0]}" />`,
      `<rect class="f-sq" x="${x}" y="${y0}" width="${sq}" height="${sq}" rx="3" fill="${theme.squares[shadeIdx]}" style="animation-delay:${delay}s" />`
    );
  }

  const css = `
    ${fontCss}
    .f-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: fPop 12s linear infinite both;
    }
    @keyframes fPop {
      0% { opacity: 0; transform: scale(0.4); }
      5%, 85% { opacity: 1; transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.4); }
    }
    .f-done {
      animation: fDone 12s linear infinite both;
    }
    @keyframes fDone {
      0%, 14% { opacity: 0; transform: translateX(8px); }
      20%, 85% { opacity: 1; transform: translateX(0); }
      93%, 100% { opacity: 0; transform: translateX(8px); }
    }
  `;

  const body = `
    <rect x="48" y="25" width="12" height="12" rx="2.5" fill="${theme.squares[3]}" />
    <text x="70" y="36" font-size="14" fill="${theme.secondaryText}">${escXml(cmd)}</text>
    <text class="f-done" x="${width - 48}" y="36" text-anchor="end" font-size="14" font-weight="700" fill="${theme.squares[3]}">${escXml(status)}</text>
    ${barRects.join('\n')}
  `;

  return wrapSvg({
    width,
    height,
    title: 'git push origin main — Everything up-to-date',
    css,
    body,
    theme,
  });
}
