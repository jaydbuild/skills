#!/usr/bin/env node
// visual-balance CLI. Measures where a UI's visual weight sits and saves an overlay PNG + JSON per target.
//   node balance.mjs <url-or-file> [more urls...] -s ".card" [--width 1440] [--height 900] [--theme dark|light]
//        [--dpr 2] [--bg "#0b0b0c"] [--out ./balance-out] [--wait ".ready"] [--heat 8  (adds a fine heat map, 8px cells, to the JSON)]
// Several URLs (e.g. option switches ?bal=1 ?bal=2) print a comparison table.
// CHROME_PATH=/path/to/chrome uses that browser instead of Playwright's download.
// Needs Playwright: `npm i -D playwright && npx playwright install chromium` (or set VB_PLAYWRIGHT_DIR to a folder that has it).
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

async function loadPlaywright() {
  try { return await import('playwright'); } catch {}
  for (const base of [process.env.VB_PLAYWRIGHT_DIR, process.cwd()].filter(Boolean)) {
    try { return await import(pathToFileURL(createRequire(path.join(base, 'x.js')).resolve('playwright')).href); } catch {}
  }
  console.error('Playwright not found. Run: npm i -D playwright && npx playwright install chromium');
  process.exit(2);
}

function parseArgs(argv) {
  const o = { urls: [], heat: null, selector: 'body', width: 1440, height: 900, theme: null, dpr: 2, bg: null, out: './balance-out', wait: null };
  const alias = { s: 'selector', w: 'width', h: 'height', o: 'out' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('-')) { const k = alias[a.replace(/^-+/, '')] || a.replace(/^-+/, ''); o[k] = argv[++i]; }
    else o.urls.push(a);
  }
  o.width = +o.width; o.height = +o.height; o.dpr = +o.dpr;
  o.urls = o.urls.map((u) => { if (/^[a-z]+:\/\//i.test(u)) return u; const m = u.match(/^([^?#]*)(.*)$/); return pathToFileURL(path.resolve(m[1])).href + m[2]; });
  return o;
}

const slug = (u, i) => { const x = new URL(u); const base = (x.pathname.split('/').filter(Boolean).pop() || x.hostname) + x.search; return String(i + 1).padStart(2, '0') + '-' + base.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 60); };

function summary(r) {
  const lines = [];
  lines.push(`size ${r.size.w}x${r.size.h}  background ${r.bg}  density ${(r.density * 100).toFixed(1)}%`);
  lines.push(`quarters  TL ${r.quarters.tl}  TR ${r.quarters.tr}  BL ${r.quarters.bl}  BR ${r.quarters.br}`);
  lines.push(`left/right ${r.leftRight.join('/')}  top/bottom ${r.topBottom.join('/')}  diagonal ${r.diagonal}  centre of mass ${r.centreOfMass.x}%, ${r.centreOfMass.y}%`);
  lines.push(`dead cells ${r.deadCells}  words ${r.crowding.words}  text pieces ${r.crowding.textPieces}  text coverage ${r.crowding.textCoverage}%  type styles ${r.crowding.typeStyles}`);
  lines.push('heaviest:');
  r.units.forEach((u, i) => lines.push(`  ${i + 1}. ${Math.round(u.share * 100)}%  ${u.unit}`));
  lines.push(`  frame/surface itself ${Math.round(r.frameShare * 100)}%`);
  lines.push(r.flags.length ? 'flags:\n  - ' + r.flags.join('\n  - ') : 'flags: none');
  return lines.join('\n');
}

const o = parseArgs(process.argv.slice(2));
if (!o.urls.length) { console.error('usage: node balance.mjs <url-or-file> [...] -s <selector> [--theme dark] [--out dir]'); process.exit(1); }
const pw = await loadPlaywright();
const chromium = pw.chromium || (pw.default && pw.default.chromium);
const src = await fs.readFile(path.join(here, 'balance.js'), 'utf8');
await fs.mkdir(o.out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const rows = [];
try {
  for (const [i, url] of o.urls.entries()) {
    const ctx = await browser.newContext({ viewport: { width: o.width, height: o.height }, deviceScaleFactor: o.dpr, ...(o.theme ? { colorScheme: o.theme } : {}) });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    if (o.wait) await page.waitForSelector(o.wait);
    await page.locator(o.selector).first().waitFor();
    await page.evaluate(src);
    let prep = await page.evaluate((sel) => window.__visualBalancePrepare(sel), o.selector);
    if (!prep.fitsViewport) { await page.setViewportSize({ width: o.width, height: prep.height + 40 }); prep = await page.evaluate((sel) => window.__visualBalancePrepare(sel), o.selector); }
    const png = 'data:image/png;base64,' + (await page.screenshot({ type: 'png' })).toString('base64');
    const r = await page.evaluate((a) => window.__visualBalance(a), { png, selector: o.selector, bg: o.bg, heatCell: o.heat ? +o.heat : null });
    const name = slug(url, i);
    if (r.overlay) await fs.writeFile(path.join(o.out, name + '.png'), Buffer.from(r.overlay.split(',')[1], 'base64'));
    delete r.overlay;
    await fs.writeFile(path.join(o.out, name + '.json'), JSON.stringify({ url, selector: o.selector, ...r }, null, 2));
    console.log(`\n== ${url}  [${o.selector}]\n${r.empty ? r.note : summary(r)}\noverlay: ${path.join(o.out, name + '.png')}`);
    if (!r.empty) rows.push({ name: url.split('/').pop().slice(0, 34), r });
    await ctx.close();
  }
} finally { await browser.close(); }

if (rows.length > 1) {
  console.log('\ncompare            L/R     T/B     diag  centre    top element  words  styles  flags');
  for (const { name, r } of rows) {
    console.log(`${name.padEnd(18).slice(0, 18)} ${r.leftRight.join('/').padEnd(7)} ${r.topBottom.join('/').padEnd(7)} ${String(r.diagonal).padStart(4)}  ${(r.centreOfMass.x + ',' + r.centreOfMass.y).padEnd(8)}  ${String(Math.round((r.units[0]?.share || 0) * 100) + '%').padStart(5)}        ${String(r.crowding.words).padStart(5)}  ${String(r.crowding.typeStyles).padStart(6)}  ${r.flags.length}`);
  }
}
