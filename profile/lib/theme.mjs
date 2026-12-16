function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r, g, b) {
  const toHex = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function lerpColor(c1, c2, t) {
  const [r1, g1, b1] = hexToRgb(c1);
  const [r2, g2, b2] = hexToRgb(c2);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/**
 * Generates 7 accent shades from theme.squares[1..4].
 * Light mode reverses order so dark image pixels get dark accent shades;
 * Dark mode keeps order so bright image pixels get bright accent shades.
 */
export function getPortraitShades(theme, mode) {
  const stops = theme.squares.slice(1); // 4 stops
  const shades = [];
  for (let i = 0; i < 7; i += 1) {
    const pos = (i / 6) * (stops.length - 1);
    const idx = Math.min(stops.length - 2, Math.floor(pos));
    const t = pos - idx;
    shades.push(lerpColor(stops[idx], stops[idx + 1], t));
  }
  return mode === 'light' ? shades.reverse() : shades;
}

/**
 * Returns distinct high-contrast colors for language chart & dots,
 * anchored to the theme's accent palette.
 */
export function getLanguagePalette(theme, mode) {
  if (mode === 'light') {
    return [
      theme.squares[3], // primary accent (#E1141A)
      theme.squares[4], // deep crimson (#9A0B10)
      theme.squares[2], // coral (#F08A80)
      '#D97706',        // warm amber
      '#7C3AED',        // muted violet
      theme.secondaryText,
    ];
  }
  return [
    theme.squares[4],   // bright coral-red (#FF5A5E)
    theme.squares[3],   // primary red (#E1141A)
    theme.squares[2],   // rich crimson (#9A1218)
    '#F59E0B',          // warm amber
    '#A78BFA',          // soft violet
    theme.secondaryText,
  ];
}

export function escXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function wrapSvg({ width, height, title, css, body, theme, startWithBuild = false }) {
  // Browsers defer offscreen image animation. Enter the hold phase on first paint.
  if (!startWithBuild) {
    css = css.replaceAll('12s ', '12s -4s ');
    body = body.replace(/animation-delay:([\d.]+)s/g, (_, delay) =>
      'animation-delay:' + (Number(delay) - 4).toFixed(3) + 's');
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escXml(title)}">
  <title>${escXml(title)}</title>
  <style><![CDATA[
    .bg { fill: ${theme.card}; stroke: ${theme.border}; stroke-width: 1.5; }
    text { font-family: 'JetBrains Mono', monospace; }
    ${css}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
        stroke-dashoffset: 0 !important;
      }
    }
  ]]></style>
  <rect class="bg" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="12" />
  ${body}
</svg>
`;
}
