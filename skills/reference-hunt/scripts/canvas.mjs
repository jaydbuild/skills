#!/usr/bin/env node
// reference-hunt canvas: checks a hunt and lays it out as a pan/zoom canvas. The first frame says what is
// being solved and at which layer (core or outer); each problem is a row of references with numbered marks
// on the parts that are good, and a note beside each mark.
//   node canvas.mjs refs.json [--out ./canvas] [--check] [--width 1440] [--height 900]
// --check runs only the checker (no browser). Without it: captures every ref that has a url and no image,
// writes canvas.html + shots/, and prints the checker report. Exit code 1 when the checker finds errors.
// CHROME_PATH=/path/to/chrome uses that browser instead of Playwright's download.
// Needs Playwright for capture: `npm i -D playwright && npx playwright install chromium` (or VB_PLAYWRIGHT_DIR=<folder with it>).
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const file = args.find((a) => !a.startsWith('--') && !['--out', '--width', '--height'].includes(args[args.indexOf(a) - 1]));
if (!file) { console.error('usage: node canvas.mjs refs.json [--out dir] [--check]'); process.exit(1); }
const base = path.dirname(path.resolve(file));
const hunt = JSON.parse(await fs.readFile(file, 'utf8'));
const out = path.resolve(opt('out', path.join(base, 'canvas')));
const W = +opt('width', 1440), H = +opt('height', 900);

// ---------------- checker ----------------
const VAGUE = /^(clean|modern|nice|minimal|beautiful|sleek|good|great|simple|elegant|cool|polished)\b|\b(looks? (good|nice|clean)|feels? (good|nice|premium))\b/i;
const STOP = new Set(['ui', 'ux', 'design', 'page', 'screen', 'for', 'an', 'a', 'the', 'of', 'and', 'with', 'new', 'app', 'web', 'website', 'product']);
function check(h) {
  const errors = [], warns = [];
  const qs = h.questions || [], refs = h.refs || [];
  if (!h.ask) errors.push('no "ask": write the original request');
  if (!h.job) errors.push('no "job": who arrives, why, and what they decide (level 1)');
  if (!Array.isArray(h.bar) || h.bar.length < 2) errors.push('bar has fewer than 2 hard tests: write them before looking');
  const L = h.layer;
  if (!L || !['core', 'outer'].includes(L.verdict)) errors.push('no "layer" verdict: decide first whether the problem is core (the job, the information) or outer (look and feel)');
  else if (!L.reason) warns.push('the layer verdict has no reason');
  if (qs.length < 3 || qs.length > 6) warns.push(`${qs.length} problems: aim for 3 to 6`);
  const surface = (h.ask || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));
  for (const q of qs) {
    const words = q.q.toLowerCase();
    const hit = surface.filter((w) => new RegExp('\\b' + w + '\\b').test(words));
    if (hit.length) errors.push(`${q.id} still names the surface ("${hit.join('", "')}"): rewrite it as the problem`);
    if (!['core', 'outer'].includes(q.layer)) warns.push(`${q.id} has no layer: core or outer`);
    if (!q.abstract) warns.push(`${q.id} has no abstract question (level 3), so outside references have nothing to answer`);
    const rs = refs.filter((r) => r.q === q.id);
    if (rs.length < 3) errors.push(`${q.id} has ${rs.length} reference(s): keep at least 3`);
    const kinds = new Set(rs.map((r) => r.kind));
    if (rs.length && kinds.size === 1 && kinds.has('concept')) errors.push(`${q.id} is answered only by concept work: add shipped references`);
    const domains = new Set(rs.map((r) => { try { return new URL(r.url).hostname.replace(/^www\./, ''); } catch { return r.source || r.title; } }));
    if (rs.length >= 3 && domains.size < 2) warns.push(`${q.id} comes from one site only`);
    const picks = rs.filter((r) => r.pick).length;
    if (rs.length && picks === 0) warns.push(`${q.id} has no pick: mark the 1 or 2 strongest`);
    if (picks > 2) warns.push(`${q.id} has ${picks} picks: keep it to 1 or 2`);
  }
  refs.forEach((r, i) => {
    const id = `ref ${i + 1} (${r.title || r.url || '?'})`;
    if (!qs.some((q) => q.id === r.q)) errors.push(`${id} answers no listed problem ("${r.q}")`);
    if (!r.url && !r.image) errors.push(`${id} has no url or image`);
    if (!r.mechanism || r.mechanism.trim().split(/\s+/).length < 8) errors.push(`${id}: mechanism missing or too short. One sentence on HOW it solves the problem`);
    else if (VAGUE.test(r.mechanism.trim())) errors.push(`${id}: mechanism is an adjective ("${r.mechanism.slice(0, 40)}…"), not a mechanism`);
    if (!r.take) warns.push(`${id}: no "take"`);
    if (!r.dontCopy) warns.push(`${id}: no "dontCopy"`);
    if (!['shipped', 'concept', 'outside'].includes(r.kind)) errors.push(`${id}: kind must be shipped, concept or outside`);
    if (!r.maker) warns.push(`${id}: no maker`);
    const ms = Array.isArray(r.marks) ? r.marks : [];
    if (!ms.length) errors.push(`${id}: no marks. Point at the part that is good`);
    ms.forEach((m, j) => {
      const nums = [m.x, m.y, m.w, m.h];
      if (!nums.every((v) => typeof v === 'number' && v >= 0 && v <= 100) || m.x + m.w > 100.5 || m.y + m.h > 100.5 || m.w < 0.5 || m.h < 0.5)
        errors.push(`${id} mark ${j + 1}: x, y, w, h must be percents of the image and stay inside it`);
      if (!m.note || m.note.trim().split(/\s+/).length < 5) errors.push(`${id} mark ${j + 1}: note too short. Say what is there and what it does`);
      else if (VAGUE.test(m.note.trim())) errors.push(`${id} mark ${j + 1}: note is an adjective ("${m.note.slice(0, 40)}"), not what it does`);
    });
  });
  const outside = refs.filter((r) => r.kind === 'outside').length / Math.max(1, refs.length);
  const minOut = h.quotas?.outside ?? 0.3;
  if (outside < minOut) errors.push(`outside-category share ${Math.round(outside * 100)}% is under the ${Math.round(minOut * 100)}% quota`);
  const sources = new Set(refs.map((r) => r.sourceType || r.kind));
  if (sources.size < 3) warns.push(`only ${sources.size} source type(s): use at least 3`);
  return { errors, warns, stats: { marks: refs.reduce((n, r) => n + (r.marks || []).length, 0), problems: qs.length, refs: refs.length, outside: Math.round(outside * 100), picks: refs.filter((r) => r.pick).length } };
}

function report(c) {
  console.log(`\nproblems ${c.stats.problems}  references ${c.stats.refs}  marks ${c.stats.marks}  outside ${c.stats.outside}%  picks ${c.stats.picks}`);
  if (!c.errors.length && !c.warns.length) console.log('checker: clean');
  c.errors.forEach((e) => console.log('  ERROR ' + e));
  c.warns.forEach((w) => console.log('  warn  ' + w));
}

const result = check(hunt);
if (args.includes('--check')) { report(result); process.exit(result.errors.length ? 1 : 0); }

// ---------------- capture ----------------
async function loadPlaywright() {
  const tries = [() => import('playwright')];
  for (const b of [process.env.VB_PLAYWRIGHT_DIR, process.cwd()].filter(Boolean)) tries.push(() => import(pathToFileURL(createRequire(path.join(b, 'x.js')).resolve('playwright')).href));
  for (const t of tries) { try { const m = await t(); return m.chromium || m.default.chromium; } catch {} }
  console.error('Playwright not found. Run: npm i -D playwright && npx playwright install chromium'); process.exit(2);
}
await fs.mkdir(path.join(out, 'shots'), { recursive: true });
const need = hunt.refs.map((r, i) => ({ r, i })).filter(({ r }) => r.url && !r.image);
if (need.length) {
  const chromium = await loadPlaywright();
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'light' });
  for (const { r, i } of need) {
    const shot = path.join(out, 'shots', String(i + 1).padStart(2, '0') + '.jpg');
    const page = await ctx.newPage();
    try {
      await page.goto(r.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
      await page.evaluate(() => document.fonts.ready);
      // a CAPTCHA or block page is not a reference
      const blocked = await page.evaluate(() => { const t = (document.title + ' ' + (document.body ? document.body.innerText.slice(0, 3000) : '')).toLowerCase();
        const m = t.match(/unusual traffic|captcha|not a robot|verify you are human|are you a robot|access denied|enable javascript and cookies|just a moment|attention required/); return m && m[0]; });
      if (blocked) throw new Error('blocked page ("' + blocked + '"): open it in a real browser and save an image instead');
      // walk the page once so lazy images load, then wait for them
      await page.evaluate(async () => { const step = innerHeight * 0.8; for (let y = 0; y < Math.min(document.body.scrollHeight, 20000); y += step) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } scrollTo(0, 0); });
      await page.evaluate(() => Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 4000); }))));
      if (r.scrollTo) await page.evaluate((y) => window.scrollTo(0, y), r.scrollTo);
      if (r.selector) { const broken = await page.locator(r.selector).first().evaluate((e) => e.tagName === 'IMG' && (!e.complete || e.naturalWidth === 0));
        if (broken) throw new Error('the image at "' + r.selector + '" did not load: you have not seen it, save the real image instead'); }
      if (r.selector) await page.locator(r.selector).first().screenshot({ path: shot, type: 'jpeg', quality: 82, timeout: 15000 });
      else await page.screenshot({ path: shot, type: 'jpeg', quality: 82 });
      r._shot = 'shots/' + path.basename(shot);
      console.log(`captured ${i + 1}. ${r.title}`);
    } catch (e) { r._err = String(e.message || e).split('\n')[0]; result.errors.push(`ref ${i + 1} (${r.title}) capture failed: ${r._err}`); console.log(`FAILED  ${i + 1}. ${r.title}: ${r._err}`); }
    await page.close();
  }
  await browser.close();
}
for (const [i, r] of hunt.refs.entries()) if (r.image) {
  const dst = path.join(out, 'shots', String(i + 1).padStart(2, '0') + path.extname(r.image));
  try { await fs.copyFile(path.resolve(base, r.image), dst); r._shot = 'shots/' + path.basename(dst); }
  catch { r._err = 'image not found: ' + r.image; result.errors.push(`ref ${i + 1} (${r.title}): image not found (${r.image})`); }
}

// ---------------- canvas ----------------
// The page is assets/canvas-template.html; the hunt goes in as one JSON blob.
const tpl = await fs.readFile(new URL('../assets/canvas-template.html', import.meta.url), 'utf8');
const data = {
  ask: hunt.ask, job: hunt.job, bar: hunt.bar || [], layer: hunt.layer || null,
  questions: hunt.questions || [],
  refs: hunt.refs.map((r, i) => ({ n: i + 1, q: r.q, title: r.title, maker: r.maker, kind: r.kind, pick: !!r.pick, url: r.url || null,
    shot: r._shot || null, err: r._err || null, marks: r.marks || [], take: r.take || '', dontCopy: r.dontCopy || '', mechanism: r.mechanism || '' })),
  stats: result.stats, errors: result.errors, warns: result.warns,
};
const json = JSON.stringify(data).replace(/</g, '\\u003c');
const page = tpl.replace('/*HUNT*/null', () => json).replace('<!--TITLE-->', () => String(hunt.ask || 'Reference hunt').replace(/[&<>]/g, ''));
await fs.writeFile(path.join(out, 'canvas.html'), page);
console.log('\ncanvas: ' + path.join(out, 'canvas.html'));
report(result);
process.exit(result.errors.length ? 1 : 0);
