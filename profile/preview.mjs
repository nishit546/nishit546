import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(__dirname, 'config.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const PORT = Number(process.env.PORT || 4173);

function renderColumn(config, mode) {
  const projects = config.projects ?? [];
  const links = config.links ?? [];

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects
      .slice(i, i + 2)
      .map(
        (p, off) =>
          `<a href="${p.url}" target="_blank" rel="noreferrer" style="width:49%;display:inline-block"><img src="/cards/project-${i + off + 1}-${mode}.svg" alt="${p.name}" style="width:100%;display:block" /></a>`
      )
      .join('');
    projectRows.push(`<div class="row">${pair}</div>`);
  }

  const linkRow = links
    .map(
      (l) =>
        `<a href="${l.url}" target="_blank" rel="noreferrer" style="width:23%;display:inline-block"><img src="/cards/link-${l.id}-${mode}.svg" alt="${l.label}" style="width:100%;display:block" /></a>`
    )
    .join('');

  return `
    <section class="readme-wrap ${mode}">
      <div class="mode-badge">${mode.toUpperCase()} MODE (GitHub 896px width)</div>
      <div class="stack">
        <img src="/cards/header-${mode}.svg" alt="Header" class="full" />
        <img src="/cards/about-${mode}.svg" alt="About" class="full" />
        <img src="/cards/stack-${mode}.svg" alt="Stack" class="full" />
        <div class="row">
          <img src="/cards/stats-${mode}.svg" alt="Stats" style="width:49%" />
          <img src="/cards/languages-${mode}.svg" alt="Languages" style="width:49%" />
        </div>
        <img src="/cards/streak-${mode}.svg" alt="Streak" class="full" />
        ${[['heading'],['problems','contests'],['activity']].map(row=>`<div class="row">${row.map(k=>`<a style="width:${row.length===1?100:49}%" href="https://leetcode.com/u/${config.leetcode.username}/"><img class="full" src="/cards/leetcode-${k}-${mode}.svg" alt="LeetCode ${k}"></a>`).join('')}</div>`).join('')}
        <img src="/cards/projects-heading-${mode}.svg" alt="Projects Heading" class="full" />
        ${projectRows.join('\n')}
        <div class="row">${linkRow}</div>
        <img src="/cards/footer-${mode}.svg" alt="Footer" class="full" />
      </div>
    </section>
  `;
}

async function buildHtml() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${config.username} — GitHub Profile Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 20px 60px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      background: #0d1117;
      color: #e6edf3;
    }
    header {
      max-width: 1840px;
      margin: 0 auto 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }
    h1 { font-size: 18px; margin: 0; }
    .tabs { display: flex; gap: 8px; }
    button {
      background: #21262d;
      color: #e6edf3;
      border: 1px solid #30363d;
      padding: 6px 12px;
      border-radius: 6px;
      cursor: pointer;
      font-family: inherit;
      font-size: 13px;
    }
    button.active { background: #e1141a; border-color: #e1141a; color: #fff; }
    .grid {
      max-width: 1840px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 896px));
      justify-content: center;
      gap: 28px;
    }
    .readme-wrap {
      width: 100%;
      max-width: 896px;
      padding: 24px;
      border-radius: 12px;
      border: 1px solid #30363d;
    }
    .readme-wrap.light { background: #ffffff; color: #1f2328; border-color: #d0d7de; }
    .readme-wrap.dark { background: #0d1117; color: #e6edf3; border-color: #30363d; }
    .mode-badge {
      font-size: 12px;
      font-weight: 700;
      margin-bottom: 14px;
      opacity: 0.75;
    }
    .stack { display: flex; flex-direction: column; gap: 12px; }
    .full { width: 100%; display: block; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 1.5%; }
  </style>
</head>
<body>
  <header>
    <h1>@${config.username} — Animated SVG Profile Cards Preview</h1>
    <div class="tabs">
      <button class="active" onclick="setView('both', this)">Side by Side</button>
      <button onclick="setView('light', this)">Light Only</button>
      <button onclick="setView('dark', this)">Dark Only</button>
    </div>
  </header>
  <main class="grid" id="grid">
    ${renderColumn(config, 'light')}
    ${renderColumn(config, 'dark')}
  </main>
  <script>
    function setView(mode, btn) {
      document.querySelectorAll('.tabs button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelector('.readme-wrap.light').style.display = mode === 'dark' ? 'none' : 'block';
      document.querySelector('.readme-wrap.dark').style.display = mode === 'light' ? 'none' : 'block';
    }
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath === '/' || urlPath === '/index.html') {
      const html = await buildHtml();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    if (urlPath.startsWith('/cards/') && urlPath.endsWith('.svg')) {
      const safeName = path.basename(urlPath);
      const svg = await fs.readFile(path.join(CARDS_DIR, safeName), 'utf8');
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
      res.end(svg);
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    res.writeHead(500);
    res.end(String(err));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}`);
});
