import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.resolve(__dirname, '../fonts');

let regularBufPromise = null;
let boldBufPromise = null;

async function loadFonts() {
  if (!regularBufPromise) {
    regularBufPromise = fs.readFile(path.join(FONTS_DIR, 'JetBrainsMono-Regular.ttf'));
    boldBufPromise = fs.readFile(path.join(FONTS_DIR, 'JetBrainsMono-Bold.ttf'));
  }
  const [regular, bold] = await Promise.all([regularBufPromise, boldBufPromise]);
  return { regular, bold };
}

function uniqueChars(text) {
  const set = new Set([...String(text)]);
  // Always include space and basic fallback glyph
  set.add(' ');
  return [...set].join('');
}

export async function buildSubsetFontCss(regularText, boldText = '') {
  const { regular, bold } = await loadFonts();
  const rules = [];

  if (regularText && regularText.length > 0) {
    const chars = uniqueChars(regularText);
    const sub = await subsetFont(regular, chars, { targetFormat: 'woff2' });
    const b64 = Buffer.from(sub).toString('base64');
    rules.push(
      `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${b64}') format('woff2'); }`
    );
  }

  if (boldText && boldText.length > 0) {
    const chars = uniqueChars(boldText);
    const sub = await subsetFont(bold, chars, { targetFormat: 'woff2' });
    const b64 = Buffer.from(sub).toString('base64');
    rules.push(
      `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 700; src: url('data:font/woff2;base64,${b64}') format('woff2'); }`
    );
  }

  return rules.join('\n');
}
