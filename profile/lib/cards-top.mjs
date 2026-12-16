import crypto from 'node:crypto';
import { buildSubsetFontCss } from './font.mjs';
import { renderIconSvg } from './icons.mjs';
import { textToPixelGrid } from './pixel-font.mjs';
import { escXml, getPortraitShades, wrapSvg } from './theme.mjs';

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function wrapLines(text, maxChars) {
  const words = String(text).split(/\s+/);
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

export async function renderHeaderCard(config, portraitGrid, theme, mode) {
  const width = 1280;
  const height = 420;
  const shades = getPortraitShades(theme, mode);

  // 40x40 portrait grid on the left
  const pSize = 40;
  const pSq = 7;
  const pGap = 1.5;
  const pPitch = pSq + pGap;
  const pX0 = 46;
  const pY0 = 41;

  const portraitRects = [];
  for (let r = 0; r < pSize; r += 1) {
    for (let c = 0; c < pSize; c += 1) {
      const level = portraitGrid[r][c];
      const fill = level < 0 ? theme.squares[0] : shades[level];
      const x = (pX0 + c * pPitch).toFixed(1);
      const y = (pY0 + r * pPitch).toFixed(1);
      const delay = ((r + c) * 0.022).toFixed(2);
      const op = level < 0 ? '0.55' : '1';
      portraitRects.push(
        `<rect class="p-sq" x="${x}" y="${y}" width="${pSq}" height="${pSq}" rx="1.5" fill="${fill}" style="animation-delay:${delay}s;--target-op:${op}" />`
      );
    }
  }

  // Right side: 5x7 pixel font name inside a contribution graph
  const pxGrid = textToPixelGrid(config.name);
  const padCols = 2;
  const padRows = 2;
  const totalCols = pxGrid.width + padCols * 2;
  const totalRows = pxGrid.height + padRows * 2;
  const availW = 796;
  const pitch = Math.min(11, availW / totalCols);
  const sq = +(pitch * 0.8).toFixed(2);
  const nX0 = 432;
  const nY0 = 84;

  const rand = seededRand(1337);
  const litColor = mode === 'light' ? theme.squares[4] : theme.squares[4];
  const sweepColor = mode === 'light' ? '#FF4D52' : '#FFD1D2';
  const dimColor = theme.squares[0];
  const nameRects = [];

  for (let r = 0; r < totalRows; r += 1) {
    for (let c = 0; c < totalCols; c += 1) {
      const gr = r - padRows;
      const gc = c - padCols;
      const isLit =
        gr >= 0 && gr < pxGrid.height && gc >= 0 && gc < pxGrid.width && pxGrid.rows[gr][gc];

      const startShadeIdx = Math.floor(rand() * 3); // random contribution graph 0..2
      const startColor = theme.squares[startShadeIdx];
      const x = (nX0 + c * pitch).toFixed(1);
      const y = (nY0 + r * pitch).toFixed(1);
      const delay = (c * 0.018).toFixed(2);

      if (isLit) {
        nameRects.push(
          `<rect class="n-lit" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="1.8" fill="${litColor}" style="--start-fill:${startColor};--lit-fill:${litColor};--sweep-fill:${sweepColor};animation-delay:${delay}s" />`
        );
      } else {
        nameRects.push(
          `<rect class="n-dim" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="1.8" fill="${dimColor}" style="--start-fill:${startColor};--dim-fill:${dimColor};animation-delay:${delay}s" />`
        );
      }
    }
  }

  const handleText = `@${config.username}`;
  const roleLines = wrapLines(config.role, 45).slice(0, 2);
  const locText = config.location;

  const regularChars = `${handleText}${locText}`;
  const boldChars = roleLines.join('');
  const fontCss = await buildSubsetFontCss(regularChars, boldChars);

  const roleY = 238;
  const roleSvg = roleLines
    .map(
      (line, idx) =>
        `<text class="meta-in" x="${nX0}" y="${roleY + idx * 28}" font-size="20" font-weight="700" fill="${theme.text}">${escXml(line)}</text>`
    )
    .join('\n');

  const locY = roleY + roleLines.length * 28 + 26;
  const pinSvg = `
    <g transform="translate(${nX0}, ${locY - 14})"><g class="meta-in">
      <rect x="2" y="1" width="12" height="12" rx="2.5" fill="none" stroke="${theme.squares[3]}" stroke-width="1.8" />
      <rect x="6" y="5" width="4" height="4" rx="1" fill="${theme.squares[3]}" />
    </g></g>`;

  const css = `
    ${fontCss}
    .p-sq {
      opacity: var(--target-op, 1);
      transform-box: fill-box;
      transform-origin: center;
      animation: pPop 12s linear infinite both;
    }
    @keyframes pPop {
      0% { opacity: 0; transform: scale(0.35); }
      7%, 85% { opacity: var(--target-op, 1); transform: scale(1); }
      93%, 100% { opacity: 0; transform: scale(0.35); }
    }
    .n-lit {
      animation: nLit 12s linear infinite both;
    }
    @keyframes nLit {
      0%, 4% { opacity: 0.9; fill: var(--start-fill); }
      14% { opacity: 1; fill: var(--lit-fill); }
      22% { opacity: 1; fill: var(--sweep-fill); }
      30%, 85% { opacity: 1; fill: var(--lit-fill); }
      93%, 100% { opacity: 0; fill: var(--start-fill); }
    }
    .n-dim {
      opacity: 0.45;
      animation: nDim 12s linear infinite both;
    }
    @keyframes nDim {
      0%, 4% { opacity: 0.85; fill: var(--start-fill); }
      14%, 85% { opacity: 0.45; fill: var(--dim-fill); }
      93%, 100% { opacity: 0; fill: var(--start-fill); }
    }
    .meta-in {
      animation: metaFade 12s ease-in-out infinite both;
    }
    @keyframes metaFade {
      0%, 10% { opacity: 0; transform: translateY(6px); }
      18%, 85% { opacity: 1; transform: translateY(0); }
      93%, 100% { opacity: 0; transform: translateY(4px); }
    }
  `;

  const body = `
    <g>${portraitRects.join('')}</g>
    <text class="meta-in" x="${nX0}" y="62" font-size="14" fill="${theme.secondaryText}">${escXml(handleText)}</text>
    <g>${nameRects.join('')}</g>
    ${roleSvg}
    ${pinSvg}
    <text class="meta-in" x="${nX0 + 24}" y="${locY}" font-size="15" fill="${theme.secondaryText}">${escXml(locText)}</text>
  `;

  return wrapSvg({
    startWithBuild: true,
    width,
    height,
    title: `${config.name} — ${config.role}`,
    css,
    body,
    theme,
  });
}

export async function renderAboutCard(config, theme) {
  const width = 1280;
  const commits = config.about ?? [];
  const rowH = 44;
  const startY = 88;
  const height = Math.max(220, startY + commits.length * rowH + 24);

  const cmdText = '$ git log --graph --oneline --decorate';
  const badgeText = '(HEAD -> main)';

  let regChars = cmdText + badgeText;
  let boldChars = '';

  const rowsSvg = [];
  const railX = 56;
  const lastY = startY + Math.max(0, commits.length - 1) * rowH;

  commits.forEach((item, idx) => {
    const y = startY + idx * rowH;
    const hash = crypto.createHash('sha256').update(item.message).digest('hex').slice(0, 7);
    const delay = (idx * 0.32).toFixed(2);
    const isHead = idx === 0;

    regChars += hash + item.message + (item.date ?? '');
    if (isHead) boldChars += badgeText;

    const msgX = isHead ? 306 : 164;
    const headBadge = isHead
      ? `<rect x="164" y="${y - 16}" width="130" height="22" rx="4" fill="none" stroke="${theme.squares[3]}" stroke-width="1.3" />
         <text x="229" y="${y - 1}" text-anchor="middle" font-size="12" font-weight="700" fill="${theme.squares[3]}">${escXml(badgeText)}</text>`
      : '';

    rowsSvg.push(`
      <g class="c-row" style="animation-delay:${delay}s">
        <rect x="${railX - 6}" y="${y - 11}" width="12" height="12" rx="2.5" fill="${isHead ? theme.squares[3] : theme.squares[2]}" stroke="${theme.card}" stroke-width="2" />
        <text x="82" y="${y}" font-size="14" fill="${theme.squares[3]}">${escXml(hash)}</text>
        ${headBadge}
        <text x="${msgX}" y="${y}" font-size="15" fill="${theme.text}">${escXml(item.message)}</text>
        <text x="1234" y="${y}" text-anchor="end" font-size="13" fill="${theme.secondaryText}">${escXml(item.date ?? '')}</text>
      </g>
    `);
  });

  const fontCss = await buildSubsetFontCss(regChars, boldChars);
  const lineLen = Math.max(1, lastY - startY);

  const css = `
    ${fontCss}
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: drawLine 12s linear infinite both;
    }
    @keyframes drawLine {
      0%, 2% { stroke-dashoffset: ${lineLen}; opacity: 0.3; }
      18%, 85% { stroke-dashoffset: 0; opacity: 1; }
      93%, 100% { stroke-dashoffset: ${lineLen}; opacity: 0; }
    }
    .c-row {
      animation: rowPop 12s linear infinite both;
    }
    @keyframes rowPop {
      0% { opacity: 0; transform: translateX(-8px); }
      7%, 85% { opacity: 1; transform: translateX(0); }
      93%, 100% { opacity: 0; transform: translateX(-8px); }
    }
  `;

  const body = `
    <rect x="44" y="24" width="12" height="12" rx="2.5" fill="${theme.squares[3]}" />
    <text x="68" y="35" font-size="14" fill="${theme.secondaryText}">${escXml(cmdText)}</text>
    <rect x="1194" y="25" width="9" height="9" rx="2" fill="${theme.squares[1]}" />
    <rect x="1209" y="25" width="9" height="9" rx="2" fill="${theme.squares[2]}" />
    <rect x="1224" y="25" width="9" height="9" rx="2" fill="${theme.squares[3]}" />
    <line x1="1" y1="54" x2="${width - 1}" y2="54" stroke="${theme.border}" stroke-width="1" />
    ${commits.length > 1 ? `<line class="branch-line" x1="${railX}" y1="${startY - 5}" x2="${railX}" y2="${lastY - 5}" stroke="${theme.border}" stroke-width="2.5" />` : ''}
    ${rowsSvg.join('\n')}
  `;

  return wrapSvg({
    width,
    height,
    title: 'About — git log',
    css,
    body,
    theme,
  });
}

export async function renderStackCard(config, theme, mode) {
  const width = 1280;
  const items = config.stack ?? [];
  const cols = 8;
  const rows = Math.ceil(items.length / cols);
  const tileW = 134;
  const tileH = tileW;
  const gap = 14;
  const x0 = (width - (cols * tileW + (cols - 1) * gap)) / 2;
  const y0 = 72;
  const height = y0 + rows * tileH + (rows - 1) * gap + 30;

  const heading = 'TECH STACK';
  const countLabel = `${items.length} TOOLS`;
  const boldChars = heading;
  let regChars = countLabel;

  const iconColor = mode === 'light' ? theme.text : theme.text;
  const tilesSvg = items
    .map((item, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = x0 + c * (tileW + gap);
      const y = y0 + r * (tileH + gap);
      const delay = (idx * 0.09).toFixed(2);
      regChars += item.name;

      const iconMarkup = renderIconSvg(item.icon, {
        x: x + tileW / 2 - 15,
        y: y + 33,
        size: 30,
        color: iconColor,
      });

      return `
        <g class="s-tile" style="animation-delay:${delay}s;transform-origin:${x + tileW / 2}px ${y + tileH / 2}px">
          <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="8" fill="${theme.squares[0]}" fill-opacity="0.45" stroke="${theme.border}" stroke-width="1.2" />
          ${iconMarkup}
          <text x="${x + tileW / 2}" y="${y + 96}" text-anchor="middle" font-size="12" fill="${theme.text}">${escXml(item.name)}</text>
        </g>
      `;
    })
    .join('\n');

  const fontCss = await buildSubsetFontCss(regChars, boldChars);

  const css = `
    ${fontCss}
    .s-tile {
      animation: flipTile 12s linear infinite both;
    }
    @keyframes flipTile {
      0% { opacity: 0; transform: scaleX(0); }
      7%, 85% { opacity: 1; transform: scaleX(1); }
      93%, 100% { opacity: 0; transform: scaleX(0); }
    }
  `;

  const body = `
    <rect x="55" y="26" width="12" height="12" rx="2.5" fill="${theme.squares[3]}" />
    <text x="78" y="37" font-size="15" font-weight="700" fill="${theme.text}">${escXml(heading)}</text>
    <text x="1225" y="37" text-anchor="end" font-size="13" fill="${theme.secondaryText}">${escXml(countLabel)}</text>
    ${tilesSvg}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Tech Stack',
    css,
    body,
    theme,
  });
}
