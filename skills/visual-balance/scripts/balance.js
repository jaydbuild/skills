/* visual-balance: in-page measuring script.
   Evaluate this file in the page, then:
     await window.__visualBalancePrepare(selector)   // instant scroll into view + wait until still
     <take a VIEWPORT screenshot>
     await window.__visualBalance({ png, selector, bg?, overlay? })
   png      = a VIEWPORT screenshot of the current page as a data URL (png or jpeg). The element must be inside the viewport.
   selector = CSS selector (or element) of the piece to measure. Default 'body' (whole viewport).
   bg       = optional CSS colour of the surface. Default: the most common colour inside the element.
   Returns numbers + flags + an overlay PNG (data URL). No dependencies.

   Model (Arnheim's lever, measured on pixels): each pixel weighs its colour distance (CIE76 delta E) from the
   background, so contrast, darkness-on-light, brightness-on-dark and saturation all add weight, and size adds it
   by area. Balance point = the centre of mass of that weight. Not modelled: meaning (faces, readable words),
   isolation, texture complexity. */
(() => {
  const LUT = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const v = i / 255; LUT[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const lab = (r, g, b) => {
    const R = LUT[r], G = LUT[g], B = LUT[b];
    const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
    const Y = R * 0.2126 + G * 0.7152 + B * 0.0722;
    const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
    const fx = f(X), fy = f(Y), fz = f(Z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  };
  const cssRGB = (c) => {
    const x = document.createElement('canvas').getContext('2d');
    x.fillStyle = c; x.fillRect(0, 0, 1, 1);
    const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]];
  };
  const alpha = (c) => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return c === 'transparent' ? 0 : 1; const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; };
  const round = (v, d = 0) => { const k = Math.pow(10, d); return Math.round(v * k) / k; };
  const pct = (v) => Math.round(v * 100);
  const MEDIA = /^(IMG|SVG|CANVAS|VIDEO|PICTURE|INPUT|TEXTAREA|SELECT|BUTTON|HR|IFRAME)$/;

  const label = (e) => {
    const t = (e.getAttribute('aria-label') || e.getAttribute('alt') || e.getAttribute('placeholder') || e.innerText || e.textContent || '')
      .trim().replace(/\s+/g, ' ');
    const tag = e.tagName.toLowerCase();
    const cls = typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/)[0] : '';
    const short = t.length > 36 ? t.substring(0, 35) + '…' : t;
    return tag + (e.id ? '#' + e.id : cls) + (short ? ' "' + short + '"' : '');
  };
  const hasDirectText = (e) => { for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim()) return true; return false; };
  const ownPaint = (cs) =>
    alpha(cs.backgroundColor) > 0.02 || cs.backgroundImage !== 'none' || cs.boxShadow !== 'none' ||
    ['Top', 'Right', 'Bottom', 'Left'].some((s) => parseFloat(cs['border' + s + 'Width']) > 0 && alpha(cs['border' + s + 'Color']) > 0.02);

  // Call before the screenshot: jumps (no smooth scroll) so the element is in view, waits until scroll and layout
  // hold still for two frames 120ms apart, and remembers the scroll position the screenshot must match.
  window.__visualBalancePrepare = async function (selector) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el) throw new Error('visual-balance: selector not found: ' + selector);
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) {
      const html = document.documentElement, prev = html.style.scrollBehavior;
      html.style.scrollBehavior = 'auto';
      el.scrollIntoView({ block: r.height > innerHeight ? 'start' : 'center', inline: 'nearest', behavior: 'instant' });
      html.style.scrollBehavior = prev;
    }
    await document.fonts.ready;
    let last = '';
    for (let i = 0; i < 40; i++) {
      const b = el.getBoundingClientRect();
      const busy = document.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getTiming().iterations !== Infinity);
      const key = busy ? 'busy' : [scrollX, scrollY, b.x, b.y, b.width, b.height].map(Math.round).join(',');
      if (key !== 'busy' && key === last) break;
      last = key; await new Promise((res) => setTimeout(res, 120));
    }
    window.__vbScroll = [scrollX, scrollY];
    return { fitsViewport: el.getBoundingClientRect().height <= innerHeight, height: Math.ceil(el.getBoundingClientRect().height) };
  };

  window.__visualBalance = async function (opts) {
    const o = Object.assign({ selector: 'body', noise: 4, full: 100, topUnits: 6, optical: 0.47, overlay: true, bg: null }, opts || {});
    const el = typeof o.selector === 'string' ? document.querySelector(o.selector) : o.selector;
    if (!el) throw new Error('visual-balance: selector not found: ' + o.selector);
    if (window.__vbScroll && (Math.abs(window.__vbScroll[0] - scrollX) > 1 || Math.abs(window.__vbScroll[1] - scrollY) > 1))
      throw new Error('visual-balance: the page scrolled after prepare; take the screenshot again');
    const img = new Image(); img.src = o.png; await img.decode();
    if (Math.abs(img.naturalWidth / img.naturalHeight - innerWidth / innerHeight) > 0.02)
      throw new Error('visual-balance: screenshot is not the current viewport (' + img.naturalWidth + 'x' + img.naturalHeight + ' vs ' + innerWidth + 'x' + innerHeight + ')');
    const scale = img.naturalWidth / window.innerWidth;
    const r = el.getBoundingClientRect();
    const x0 = Math.max(0, r.left), y0 = Math.max(0, r.top), x1 = Math.min(innerWidth, r.right), y1 = Math.min(innerHeight, r.bottom);
    if (x1 - x0 < 2 || y1 - y0 < 2) throw new Error('visual-balance: element is outside the viewport; scroll it into view first');
    const clipped = x0 > r.left + 1 || y0 > r.top + 1 || x1 < r.right - 1 || y1 < r.bottom - 1;
    const sx = Math.round(x0 * scale), sy = Math.round(y0 * scale);
    const W = Math.max(1, Math.round((x1 - x0) * scale)), H = Math.max(1, Math.round((y1 - y0) * scale));
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, sx, sy, W, H, 0, 0, W, H);
    const px = ctx.getImageData(0, 0, W, H).data;

    // 1. background = most common colour (5 bits per channel), averaged exactly
    let bgRGB;
    if (o.bg) bgRGB = cssRGB(o.bg);
    else {
      const m = new Map();
      for (let i = 0; i < px.length; i += 4) { const k = ((px[i] >> 3) << 10) | ((px[i + 1] >> 3) << 5) | (px[i + 2] >> 3); m.set(k, (m.get(k) || 0) + 1); }
      let bk = 0, bc = -1; for (const [k, c] of m) if (c > bc) { bc = c; bk = k; }
      let sr = 0, sg = 0, sb = 0, n = 0;
      for (let i = 0; i < px.length; i += 4) { const k = ((px[i] >> 3) << 10) | ((px[i + 1] >> 3) << 5) | (px[i + 2] >> 3); if (k === bk) { sr += px[i]; sg += px[i + 1]; sb += px[i + 2]; n++; } }
      bgRGB = [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)];
    }
    const bgLab = lab(bgRGB[0], bgRGB[1], bgRGB[2]);

    // 2. weight per pixel
    const w = new Float32Array(W * H);
    const span = o.full - o.noise;
    let total = 0, mx = 0, my = 0;
    const Q = [0, 0, 0, 0]; // TL TR BL BR
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const p = i * 4; const L = lab(px[p], px[p + 1], px[p + 2]);
      const dE = Math.hypot(L[0] - bgLab[0], L[1] - bgLab[1], L[2] - bgLab[2]);
      const v = dE <= o.noise ? 0 : Math.min(1, (dE - o.noise) / span);
      if (!v) continue;
      w[i] = v; total += v; mx += v * (x + 0.5); my += v * (y + 0.5);
      Q[(y + 0.5 < H / 2 ? 0 : 2) + (x + 0.5 < W / 2 ? 0 : 1)] += v;
    }
    if (total === 0) return { empty: true, note: 'no weight above the background', bg: 'rgb(' + bgRGB.join(',') + ')' };
    const cx = mx / total / W, cy = my / total / H;
    const q = Q.map((v) => v / total);

    // 3. coarse grid (4 rows, columns by aspect) for dead areas
    const rows = 4, cols = Math.max(2, Math.min(12, Math.round((4 * W) / H)));
    const grid = Array.from({ length: rows }, () => new Array(cols).fill(0));
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (w[i]) grid[Math.min(rows - 1, Math.floor((y * rows) / H))][Math.min(cols - 1, Math.floor((x * cols) / W))] += w[i];
    const meanCell = total / (rows * cols);
    const dead = grid.flat().filter((v) => v < 0.15 * meanCell).length;

    // 4. which element carries the weight: each CSS pixel is owned by the smallest visible unit covering it
    const Wc = Math.ceil(x1 - x0), Hc = Math.ceil(y1 - y0);
    const owner = new Int32Array(Wc * Hc).fill(-1);
    const units = [];
    const textStyles = new Map(); let textPieces = 0;
    for (const e of el.querySelectorAll('*')) {
      if (e instanceof SVGElement && !(e instanceof SVGSVGElement)) continue;
      if (e instanceof SVGSVGElement && e.parentElement && e.parentElement.closest('svg')) continue;
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.02) continue;
      const b = e.getBoundingClientRect(); if (b.width < 1 || b.height < 1) continue;
      const txt = hasDirectText(e);
      if (txt) { textPieces++; const k = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim() + ' ' + cs.fontSize + ' ' + cs.fontWeight + ' ' + cs.color; textStyles.set(k, (textStyles.get(k) || 0) + 1); }
      if (!(txt || MEDIA.test(e.tagName.toUpperCase()) || e.getAttribute('role') === 'button' || ownPaint(cs))) continue;
      units.push({ e, b, area: b.width * b.height, weight: 0 });
    }
    units.sort((a, b) => b.area - a.area);
    units.forEach((u, idx) => {
      const ux0 = Math.max(0, Math.floor(u.b.left - x0)), uy0 = Math.max(0, Math.floor(u.b.top - y0));
      const ux1 = Math.min(Wc, Math.ceil(u.b.right - x0)), uy1 = Math.min(Hc, Math.ceil(u.b.bottom - y0));
      for (let y = uy0; y < uy1; y++) owner.fill(idx, y * Wc + ux0, y * Wc + ux1);
    });
    let frame = 0;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      if (!w[i]) continue;
      const k = owner[Math.min(Hc - 1, Math.floor(y / scale)) * Wc + Math.min(Wc - 1, Math.floor(x / scale))];
      if (k < 0) frame += w[i]; else units[k].weight += w[i];
    }
    // repeated siblings (dots, chips, rows, bars) read as one mass: roll 3+ same-kind siblings up to their parent
    const kind = (e) => e.tagName + '.' + (typeof e.className === 'string' ? e.className.trim().split(/\s+/)[0] : '');
    const sib = new Map();
    for (const u of units) { const p = u.e.parentElement; if (!p || p === el.parentElement) continue; const k = kind(u.e); const m = sib.get(p) || new Map(); m.set(k, (m.get(k) || 0) + 1); sib.set(p, m); }
    const groups = new Map();
    for (const u of units) {
      const p = u.e.parentElement; const n = p && sib.get(p) && sib.get(p).get(kind(u.e));
      const key = n >= 3 ? p : u.e;
      const g = groups.get(key) || { e: key, weight: 0, n: n >= 3 ? n : 0, kid: u.e.tagName.toLowerCase() };
      g.weight += u.weight; groups.set(key, g);
    }
    const ranked = [...groups.values()].filter((g) => g.weight / total >= 0.02).sort((a, b) => b.weight - a.weight).slice(0, o.topUnits).map((g) => {
      let b = g.e.getBoundingClientRect();
      const pe = g.e.parentElement, pr = pe && pe.getBoundingClientRect();
      const inFilled = pe && pe !== el && ownPaint(getComputedStyle(pe)) && pr.width * pr.height <= 1.25 * b.width * b.height;
      if (!g.n && !inFilled && hasDirectText(g.e) && !ownPaint(getComputedStyle(g.e))) { const rr = document.createRange(); rr.selectNodeContents(g.e); const tb = rr.getBoundingClientRect(); if (tb.width > 0) b = tb; }
      return { unit: g.n ? label(g.e).split(' "')[0] + ' (' + g.n + 'x ' + g.kid + ')' : label(g.e), share: round(g.weight / total, 3),
        box: { x: round(b.left - x0), y: round(b.top - y0), w: round(b.width), h: round(b.height) } };
    });

    // 5. crowding: words, text coverage, type styles
    const mask = new Uint8Array(Wc * Hc);
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const rg = document.createRange();
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (!n.textContent.trim()) continue;
      const pe = n.parentElement; if (!pe) continue;
      const pcs = getComputedStyle(pe); if (pcs.visibility === 'hidden' || pcs.display === 'none') continue;
      rg.selectNodeContents(n);
      for (const lr of rg.getClientRects()) {
        const a0 = Math.max(0, Math.floor(lr.left - x0)), b0 = Math.max(0, Math.floor(lr.top - y0));
        const a1 = Math.min(Wc, Math.ceil(lr.right - x0)), b1 = Math.min(Hc, Math.ceil(lr.bottom - y0));
        for (let y = b0; y < b1; y++) mask.fill(1, y * Wc + a0, y * Wc + Math.max(a0, a1));
      }
    }
    let covered = 0; for (let i = 0; i < mask.length; i++) covered += mask[i];
    const words = (el.innerText || '').trim().split(/\s+/).filter(Boolean).length;
    const styles = [...textStyles.entries()].sort((a, b) => b[1] - a[1]).map(([k, c]) => ({ style: k, uses: c }));

    // 6. flags: starting thresholds, judged against intent (see SKILL.md)
    const flags = [];
    const L = q[0] + q[2], T = q[0] + q[1], diag = q[0] + q[3] - (q[1] + q[2]);
    if (L > 0.6) flags.push('left-heavy: ' + pct(L) + '/' + pct(1 - L) + ' left/right');
    if (L < 0.4) flags.push('right-heavy: ' + pct(L) + '/' + pct(1 - L) + ' left/right');
    if (Math.abs(diag) > 0.25) flags.push('diagonal weight: ' + (diag > 0 ? 'top-left + bottom-right' : 'top-right + bottom-left') + ' carry ' + pct(0.5 + Math.abs(diag) / 2) + '%');
    if (Math.abs(cy - o.optical) > 0.12) flags.push((cy < o.optical ? 'top' : 'bottom') + '-heavy: centre of mass at ' + pct(cy) + '% height (optical centre ~' + pct(o.optical) + '%)');
    ['top-left', 'top-right', 'bottom-left', 'bottom-right'].forEach((n, i) => { if (q[i] < 0.1) flags.push('near-empty quarter: ' + n + ' holds ' + pct(q[i]) + '%'); });
    if (ranked[0] && ranked[0].share > 0.35 && (!ranked[1] || ranked[0].share > 1.5 * ranked[1].share)) flags.push('one element dominates, carrying ' + pct(ranked[0].share) + '%: ' + ranked[0].unit);
    const once = styles.filter((s) => s.uses === 1).length;
    if (styles.length > 7) flags.push(styles.length + ' text styles (' + once + ' used once)');
    if (clipped) flags.push('element is clipped by the viewport: numbers cover the visible part only');

    const report = {
      size: { w: Wc, h: Hc, scale: round(scale, 2) }, bg: 'rgb(' + bgRGB.join(',') + ')',
      density: round(total / (W * H), 4),
      quarters: { tl: pct(q[0]), tr: pct(q[1]), bl: pct(q[2]), br: pct(q[3]) },
      leftRight: [pct(L), 100 - pct(L)], topBottom: [pct(T), 100 - pct(T)], diagonal: pct(diag),
      centreOfMass: { x: round(cx * 100, 1), y: round(cy * 100, 1) },
      grid: grid.map((row) => row.map((v) => pct(v / total))), deadCells: dead + '/' + rows * cols,
      units: ranked, frameShare: round(frame / total, 3),
      crowding: { words, textPieces, textCoverage: pct(covered / (Wc * Hc)), typeStyles: styles.length, styles },
      flags,
    };

    // 6b. optional fine heat map (CSS px cells), normalised to its max, for custom renders
    if (o.heatCell) {
      const hc = o.heatCell * scale, hw = Math.ceil(W / hc), hh = Math.ceil(H / hc), hm = new Float32Array(hw * hh);
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (w[i]) hm[Math.floor(y / hc) * hw + Math.floor(x / hc)] += w[i];
      let top = 0; for (const v of hm) top = Math.max(top, v);
      report.heat = { cell: o.heatCell, cols: hw, rows: hh, max: round(top, 1), v: Array.from(hm, (v) => round(v / top, 3)) };
    }

    // 7. overlay (same language as the demo film): surface veil, soft weight field, crosshair,
    //    quarter numbers, heaviest elements in blue, centre ring -> balance point
    if (o.overlay) {
      const s = scale, strip = Math.round(30 * s);
      const dark = bgLab[0] < 50;
      const ink = dark ? '242,242,243' : '17,17,19', ground = bgRGB.join(','), heatC = dark ? '255,77,133' : '255,45,111', blue = dark ? '91,140,255' : '47,107,255';
      const oc = document.createElement('canvas'); oc.width = W; oc.height = H + strip;
      const g = oc.getContext('2d');
      g.drawImage(cv, 0, 0);
      g.fillStyle = 'rgba(' + ground + ',0.45)'; g.fillRect(0, 0, W, H);
      // weight field: 8px cells, blurred, multiplied on light surfaces and added on dark ones
      const c = Math.max(2, Math.round(8 * s)), gw = Math.ceil(W / c), gh = Math.ceil(H / c), heat = new Float32Array(gw * gh);
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (w[i]) heat[Math.floor(y / c) * gw + Math.floor(x / c)] += w[i];
      let hmax = 0; for (const v of heat) hmax = Math.max(hmax, v);
      const off = document.createElement('canvas'); off.width = gw; off.height = gh; const ox = off.getContext('2d');
      const im = ox.createImageData(gw, gh), hc = heatC.split(',').map(Number);
      for (let i = 0; i < gw * gh; i++) { im.data[i * 4] = hc[0]; im.data[i * 4 + 1] = hc[1]; im.data[i * 4 + 2] = hc[2]; im.data[i * 4 + 3] = Math.round(255 * Math.min(1, Math.pow(heat[i] / hmax, 0.55))); }
      ox.putImageData(im, 0, 0);
      g.save(); g.globalCompositeOperation = dark ? 'screen' : 'multiply'; g.globalAlpha = 0.9; g.imageSmoothingEnabled = true; g.filter = 'blur(' + Math.round(5 * s) + 'px)';
      g.drawImage(off, 0, 0, gw * c, gh * c); g.restore();
      // crosshair
      g.strokeStyle = 'rgba(' + ink + ',0.32)'; g.lineWidth = Math.max(1, 0.75 * s); g.setLineDash([3 * s, 3 * s]);
      g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke(); g.setLineDash([]);
      const fs = Math.round(10 * s); g.font = '600 ' + fs + 'px ui-monospace, "SF Mono", Menlo, monospace'; g.lineJoin = 'round';
      // heaviest three elements
      ranked.slice(0, 3).forEach((u, i) => {
        const bx = u.box.x * s - 3 * s, by = u.box.y * s - 3 * s, bw = u.box.w * s + 6 * s, bh = u.box.h * s + 6 * s;
        g.strokeStyle = 'rgba(' + blue + ',' + (i ? 0.55 : 1) + ')'; g.lineWidth = 1.25 * s; g.beginPath(); g.roundRect(bx, by, bw, bh, 5 * s); g.stroke();
        const t = (i ? (i + 1) + '  ' : '') + pct(u.share) + '%', tw = g.measureText(t).width + 10 * s, ty = Math.max(0, by - fs - 8 * s);
        g.fillStyle = 'rgba(' + blue + ',' + (i ? 0.55 : 1) + ')'; g.beginPath(); g.roundRect(Math.max(0, bx + bw - tw), ty, tw, fs + 6 * s, 4 * s); g.fill();
        g.fillStyle = '#fff'; g.textBaseline = 'top'; g.textAlign = 'left'; g.fillText(t, Math.max(0, bx + bw - tw) + 5 * s, ty + 3 * s);
      });
      // quarter numbers beside the centre (moved to the strip on small pieces)
      const small = Hc < 160 || Wc < 240;
      const lab = (txt, X, Y, al, bl) => { g.textAlign = al; g.textBaseline = bl; g.strokeStyle = 'rgba(' + ground + ',0.9)'; g.lineWidth = 3 * s; g.strokeText(txt, X, Y); g.fillStyle = 'rgba(' + ink + ',0.8)'; g.fillText(txt, X, Y); };
      if (!small) { const gx = 15 * s, gy = 16 * s;
        lab(pct(q[0]) + '%', W / 2 - gx, H / 2 - gy, 'right', 'bottom'); lab(pct(q[1]) + '%', W / 2 + gx, H / 2 - gy, 'left', 'bottom');
        lab(pct(q[2]) + '%', W / 2 - gx, H / 2 + gy, 'right', 'top'); lab(pct(q[3]) + '%', W / 2 + gx, H / 2 + gy, 'left', 'top'); }
      // centre ring, link, balance point
      g.strokeStyle = 'rgba(' + ink + ',0.6)'; g.lineWidth = 1 * s; g.beginPath(); g.arc(W / 2, H / 2, 5 * s, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(' + ink + ',0.85)'; g.lineWidth = 1.25 * s; g.beginPath(); g.moveTo(W / 2, H / 2); g.lineTo(cx * W, cy * H); g.stroke();
      g.fillStyle = 'rgba(' + ground + ',1)'; g.beginPath(); g.arc(cx * W, cy * H, 8.5 * s, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(' + ink + ',1)'; g.beginPath(); g.arc(cx * W, cy * H, 6 * s, 0, Math.PI * 2); g.fill();
      // strip
      g.fillStyle = dark ? '#0b0b0c' : '#111113'; g.fillRect(0, H, W, strip); g.fillStyle = '#f2f2f3'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText((small ? 'TL ' + pct(q[0]) + ' TR ' + pct(q[1]) + ' BL ' + pct(q[2]) + ' BR ' + pct(q[3]) + '   ' : '') + 'L/R ' + pct(L) + '/' + (100 - pct(L)) + '   T/B ' + pct(T) + '/' + (100 - pct(T)) + '   diag ' + pct(diag) + '   centre ' + pct(cx) + ',' + pct(cy) + '   flags ' + flags.length, 8 * s, H + strip / 2);
      report.overlay = oc.toDataURL('image/png');
    }
    return report;
  };
})();
