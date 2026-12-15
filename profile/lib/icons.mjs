import * as simpleIcons from 'simple-icons';

const LINE_ICONS = {
  linkedin: `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" transform="translate(0,0)">
    <rect x="2" y="2" width="20" height="20" rx="3"/>
    <line x1="7.5" y1="10.5" x2="7.5" y2="17"/>
    <circle cx="7.5" cy="7.2" r="0.9" fill="currentColor" stroke="none"/>
    <path d="M11.5 17v-6.5m0 2.2c0-1.6 1.3-2.5 2.7-2.5 1.5 0 2.3 1 2.3 2.7V17"/>
  </g>`,
  portfolio: `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="9.5"/>
    <ellipse cx="12" cy="12" rx="4.2" ry="9.5"/>
    <line x1="2.5" y1="12" x2="21.5" y2="12"/>
  </g>`,
  code: `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="8 7 3 12 8 17"/>
    <polyline points="16 7 21 12 16 17"/>
    <line x1="13.5" y1="5" x2="10.5" y2="19"/>
  </g>`,
};

export function renderIconSvg(iconKey, { x = 0, y = 0, size = 24, color = 'currentColor' } = {}) {
  const scale = (size / 24).toFixed(4);

  if (iconKey && iconKey.startsWith('si') && simpleIcons[iconKey]) {
    const icon = simpleIcons[iconKey];
    return `<g transform="translate(${x}, ${y}) scale(${scale})" fill="${color}">
      <path d="${icon.path}"/>
    </g>`;
  }

  const line = LINE_ICONS[iconKey] ?? LINE_ICONS.code;
  return `<g transform="translate(${x}, ${y}) scale(${scale})" style="color: ${color}">
    ${line}
  </g>`;
}
