// Mondo aperto in pixel art top-down (stile dungeon crawler): legge la scena Three.js del mondo originale (window.__dbaScene)
// e la ridisegna in 2D a tile: terreno per bioma, strade, laghi, e ogni oggetto (alberi, case, nemici, PNG) come sprite
// pixel-art generato dalle sue forme 3D. Eroi con gli sprite della battaglia. Disattivabile: localStorage.dba_px2d='0'.
(function () {
  const K = window.__pixelKit;
  if (!K || !window.__dbaPx2D) return;
  const { clamp, shade, hash, hexRGB, rgb, PAL, heroSprite, flameSprite } = K;

  // ---- geografia del mondo originale: griglia 4x4 a serpentina, un bioma per cella ----
  const HW = 2400, CS = 1200, PATH = [], CI = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) PATH.push({ cx: r % 2 ? 3 - c : c, cz: r });
  PATH.forEach((p, k) => { CI[p.cz * 4 + p.cx] = k; });
  const cellOf = (x, z) => CI[clamp(Math.floor((z + HW) / CS), 0, 3) * 4 + clamp(Math.floor((x + HW) / CS), 0, 3)];
  const TH = ['fire', 'frost', 'nature', 'shadow', 'storm', 'blood', 'crystal', 'magma', 'sand', 'ancient', 'bone', 'light', 'void', 'abyss'];
  const GRASS = ['#4f7a2c', '#487226', '#2e4a1a', '#5d7a34', '#223514', '#ffd080'];
  const palOf = (k) => k === 0 ? GRASS : k === 15 ? PAL.shadow : (PAL[TH[k - 1]] || PAL.def);

  const TILE = 2;                 // unità di mondo per tile
  const PS = 3;                   // pixel dello schermo per pixel interno
  const ARCHP = { tank: '#c83a2a', healer: '#f0e060', melee: '#e8e8f0', ranged: '#ff60e0' };
  let pxc = null, ctx = null, rdC = null, last = performance.now(), clock = 0;
  const st = { roads: null, ponds: null, pondTry: 0, hero: {}, avg: new WeakMap(), cache: new Map(), stepAcc: {} };

  // ---- strade: segmenti in una griglia di bucket ----
  function buildRoads() {
    const R = window.__dbaRoads; if (!R || !R.length) return null; const GS = 24, B = new Map();
    for (const r of R) { const pts = r.pts, hw = (r.w || 6) / 2 + 1; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], s = { ax: a[0], az: a[1], bx: b[0], bz: b[1], hw };
      for (let gx = Math.floor((Math.min(a[0], b[0]) - hw) / GS); gx <= Math.floor((Math.max(a[0], b[0]) + hw) / GS); gx++) for (let gz = Math.floor((Math.min(a[1], b[1]) - hw) / GS); gz <= Math.floor((Math.max(a[1], b[1]) + hw) / GS); gz++) { const key = gx * 100000 + gz; let l = B.get(key); if (!l) B.set(key, l = []); l.push(s); } } }
    return { B, GS };
  }
  function onRoad(x, z) {
    const R = st.roads; if (!R) return false; const l = R.B.get(Math.floor(x / R.GS) * 100000 + Math.floor(z / R.GS)); if (!l) return false;
    for (const s of l) { const dx = s.bx - s.ax, dz = s.bz - s.az, L = dx * dx + dz * dz || 1, t = clamp(((x - s.ax) * dx + (z - s.az) * dz) / L, 0, 1), px = s.ax + dx * t - x, pz = s.az + dz * t - z; if (px * px + pz * pz <= s.hw * s.hw) return true; }
    return false;
  }
  // ---- laghi: gruppi con disco d'acqua ----
  function findPonds(S) {
    const out = []; for (const g of S.children) { if (g.type !== 'Group' || g.children.length !== 3) continue; const m = g.children[0]; if (m && m.geometry && m.geometry.type === 'CircleGeometry' && m.geometry.parameters) out.push({ x: g.position.x, z: g.position.z, r: m.geometry.parameters.radius * (m.scale ? m.scale.x : 1) }); }
    return out;
  }
  const inPond = (x, z) => { const P = st.ponds; if (!P) return 0; for (const q of P) { const dx = x - q.x, dz = z - q.z; if (dx * dx + dz * dz < q.r * q.r * 1.1) return 1; } return 0; };

  // ---- generazione sprite dalle forme 3D (proiezione obliqua, raster a righe: bordi netti) ----
  function avgColor(img) {
    if (!img) return null; let c = st.avg.get(img); if (c !== undefined) return c; c = null;
    try { const k = document.createElement('canvas'); k.width = k.height = 4; const g = k.getContext('2d'); g.drawImage(img, 0, 0, 4, 4); const d = g.getImageData(0, 0, 4, 4).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < 64; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; } c = [r / 16, gg / 16, b / 16]; } catch (e) {}
    st.avg.set(img, c); return c;
  }
  function matColor(mat) {
    if (Array.isArray(mat)) mat = mat[0]; if (!mat) return [128, 128, 128];
    let c = mat.color && mat.color.getHex ? hexRGB('#' + ('000000' + mat.color.getHex().toString(16)).slice(-6)) : [200, 200, 200];
    if (mat.map && mat.map.image) { const a = avgColor(mat.map.image); if (a) c = c.map((v, i) => v * a[i] / 255); }
    if (mat.emissive && mat.emissive.getHex && (mat.emissiveIntensity || 0) > 0) { const e = hexRGB('#' + ('000000' + mat.emissive.getHex().toString(16)).slice(-6)), k = Math.min(1, mat.emissiveIntensity); c = c.map((v, i) => Math.min(255, v + e[i] * k)); }
    if (mat.isMeshBasicMaterial && mat.color) c = c.map((v) => Math.min(255, v * 1.1));
    return c;
  }
  const C3 = (c) => rgb(c), LT = (c) => rgb(c.map((v) => Math.min(255, v * 1.28 + 14))), DK = (c) => rgb(c.map((v) => v * .68));

  function bake(o) {
    o.updateMatrixWorld(true); const ge = o.matrixWorld.elements, gx = ge[12], gy = ge[13], gz = ge[14], parts = [];
    o.traverse((m) => {
      if (!m.isMesh || !m.geometry || !m.geometry.parameters && m.geometry.type !== 'BufferGeometry') return;
      for (let q = m; q && q !== o; q = q.parent) if (q.visible === false) return;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material; if (!mat || mat.visible === false || (mat.transparent && mat.opacity < .35)) return;
      const e = m.matrixWorld.elements, sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10]), g = m.geometry, p = g.parameters || {}, col = matColor(mat), t = g.type;
      const part = { cx: e[12] - gx, cy: e[13] - gy, cz: e[14] - gz, col };
      if (t === 'BoxGeometry') Object.assign(part, { t: 'b', w: p.width * sx, h: p.height * sy, d: p.depth * sz });
      else if (t === 'CylinderGeometry') Object.assign(part, { t: 'c', rt: p.radiusTop * Math.max(sx, sz), rb: p.radiusBottom * Math.max(sx, sz), h: p.height * sy });
      else if (t === 'ConeGeometry') Object.assign(part, { t: 'c', rt: 0, rb: p.radius * Math.max(sx, sz), h: p.height * sy });
      else if (t === 'SphereGeometry') Object.assign(part, { t: 's', r: p.radius * Math.max(sx, sz), ry: p.radius * sy });
      else if (t === 'TorusGeometry') Object.assign(part, { t: 'b', w: (p.radius + p.tube) * 2 * sx, h: p.tube * 2 * sy, d: p.tube * 2 * sz });
      else if (t === 'BufferGeometry') { if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox; if (!bb) return; const w = (bb.max.x - bb.min.x) * sx, h = (bb.max.y - bb.min.y) * sy, d = (bb.max.z - bb.min.z) * sz; if (w * h * d < 1e-4 || h < .02) return; Object.assign(part, { t: 'b', w, h, d }); }
      else return;
      if (part.t === 'b' && part.h < .05 && part.w > .5) return;           // lastre piatte a terra
      parts.push(part);
    });
    if (!parts.length) return null;
    return parts;
  }
  function render(parts, u) {
    const sy = (y, z) => Math.round(-y * .9 * u + z * .3 * u);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const ext = (a, b, c, d) => { x0 = Math.min(x0, a); x1 = Math.max(x1, b); y0 = Math.min(y0, c); y1 = Math.max(y1, d); };
    for (const p of parts) {
      if (p.t === 'b') ext((p.cx - p.w / 2) * u, (p.cx + p.w / 2) * u, sy(p.cy + p.h / 2, p.cz - p.d / 2), sy(p.cy - p.h / 2, p.cz + p.d / 2));
      else if (p.t === 'c') { const r = Math.max(p.rt, p.rb); ext((p.cx - r) * u, (p.cx + r) * u, sy(p.cy + p.h / 2, p.cz) - r * .3 * u, sy(p.cy - p.h / 2, p.cz) + r * .3 * u); }
      else ext((p.cx - p.r) * u, (p.cx + p.r) * u, sy(p.cy + p.ry, p.cz), sy(p.cy - p.ry, p.cz));
    }
    const W = Math.ceil(x1 - x0) + 4, H = Math.ceil(y1 - y0) + 4; if (!(W > 2 && H > 2) || W > 700 || H > 700) { st.big = (st.big || 0) + 1; return null; }
    const ox = Math.round(-x0) + 2, oy = Math.round(-y0) + 2, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const R = (x, y, w, h, col) => { if (w <= 0 || h <= 0) return; g.fillStyle = col; g.fillRect(x, y, w, h); };
    parts.sort((a, b) => (a.cz - b.cz) || (a.cy - b.cy));
    for (const p of parts) {
      const bx = Math.round(p.cx * u) + ox, c0 = C3(p.col), lt = LT(p.col), dk = DK(p.col);
      if (p.t === 'b') {
        const xl = Math.round((p.cx - p.w / 2) * u) + ox, xr = Math.round((p.cx + p.w / 2) * u) + ox, yt = sy(p.cy + p.h / 2, p.cz + p.d / 2) + oy, yb = sy(p.cy - p.h / 2, p.cz + p.d / 2) + oy, ytop = sy(p.cy + p.h / 2, p.cz - p.d / 2) + oy;
        R(xl, yt, xr - xl, yb - yt, c0); R(xr - Math.max(1, Math.round((xr - xl) * .22)), yt, Math.max(1, Math.round((xr - xl) * .22)), yb - yt, dk); R(xl, ytop, xr - xl, yt - ytop, lt);
      } else if (p.t === 'c') {
        const yt = sy(p.cy + p.h / 2, p.cz) + oy, yb = sy(p.cy - p.h / 2, p.cz) + oy, n = Math.max(1, yb - yt);
        for (let i = 0; i < n; i++) { const t = i / n, r = (p.rt + (p.rb - p.rt) * t) * u, w = Math.max(1, Math.round(r * 2)), x = bx - Math.round(r); R(x, yt + i, w, 1, c0); R(x, yt + i, Math.max(1, Math.round(w * .3)), 1, lt); R(x + w - Math.max(1, Math.round(w * .28)), yt + i, Math.max(1, Math.round(w * .28)), 1, dk); }
        const rc = Math.max(p.rt, p.rb) * u; if (p.rt > 0 && p.rt >= p.rb * .5) { const eh = Math.max(1, Math.round(p.rt * u * .3)); for (let i = -eh; i <= 0; i++) { const f = Math.sqrt(Math.max(0, 1 - (i / eh) * (i / eh))), w = Math.round(p.rt * u * 2 * f); R(bx - (w >> 1), yt + i, w, 1, lt); } } else if (rc > 0) R(bx, yt, 1, 1, lt);
      } else {
        const cyp = sy(p.cy, p.cz) + oy, ry = Math.max(1, Math.round(p.ry * .9 * u)), rx = p.r * u;
        for (let i = -ry; i <= ry; i++) { const f = Math.sqrt(Math.max(0, 1 - (i / ry) * (i / ry))), w = Math.max(1, Math.round(rx * 2 * f)), x = bx - (w >> 1); R(x, cyp + i, w, 1, i < -ry * .3 ? lt : c0); R(x + w - Math.max(1, Math.round(w * .3)), cyp + i, Math.max(1, Math.round(w * .3)), 1, dk); }
      }
    }
    // contorno scuro di 1 px
    const o = document.createElement('canvas'); o.width = W + 2; o.height = H + 2; const og = o.getContext('2d');
    for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) og.drawImage(c, dx, dy);
    og.globalCompositeOperation = 'source-in'; og.fillStyle = '#17120e'; og.fillRect(0, 0, W + 2, H + 2); og.globalCompositeOperation = 'source-over'; og.drawImage(c, 1, 1);
    return { c: o, ox: ox + 1, oy: oy + 1, w: W + 2 };
  }
  function spriteFor(o, u) {
    let rec = o.userData.__px;
    if (rec === undefined || rec.u !== u) {
      let spr = null;
      try { const parts = bake(o); if (parts) { const key = parts.map((p) => [p.t, Math.round(p.cx * 2), Math.round(p.cy * 2), Math.round(p.cz * 2), Math.round((p.w || p.rb || p.r) * 4), Math.round((p.h || p.ry) * 4), p.col.map((v) => v >> 4).join(',')].join(':')).join('|') + '@' + u; spr = st.cache.get(key); if (!spr) { spr = render(parts, u) || false; st.cache.set(key, spr); } } } catch (e) { spr = false; }
      rec = o.userData.__px = { u, spr };
    }
    return rec.spr;
  }


  // ---- riempimento: elementi decorativi per bioma (sprite pixel art procedurali, solo visivi) ----
  const KINDS = { 0: ['pine', 'bush', 'flower', 'rock', 'tree'], 15: ['dead', 'crystal', 'shroom', 'rock'], fire: ['dead', 'rock', 'ember', 'rock'], magma: ['rock', 'ember', 'dead'], frost: ['icepine', 'shard', 'rock', 'shard'], nature: ['pine', 'tree', 'bush', 'flower', 'bush'],
    shadow: ['dead', 'crystal', 'shroom', 'rock'], storm: ['rock', 'dead', 'shard', 'rock'], blood: ['dead', 'spike', 'rock', 'bone'], crystal: ['crystal', 'crystal', 'shard', 'rock'], sand: ['cactus', 'rock', 'bone', 'cactus'],
    ancient: ['pillar', 'rock', 'dead', 'rock'], bone: ['bone', 'dead', 'rock', 'bone'], light: ['pillar', 'flower', 'bush', 'tree'], void: ['crystal', 'dead', 'shroom'], abyss: ['shard', 'shroom', 'rock', 'crystal'] };
  const decoCache = new Map();
  function decoSprite(kind, pal, T, v, glowc) {
    const key = kind + '|' + pal[0] + '|' + T + '|' + v; let r = decoCache.get(key); if (r) return r;
    const k = T / 12, W = Math.ceil(22 * k), H = Math.ceil(30 * k), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), bx = Math.round(W / 2), by = Math.round(H - 3 * k);
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(bx + x * k), Math.round(by + y * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))); };
    const leaf = pal[3], lt = shade(leaf, .3), dk = shade(leaf, -.38), trunk = '#4a3420', acc = pal[5], rock = shade(pal[3], -.1), rl = shade(pal[3], .25), rd = shade(pal[3], -.45);
    const blob = (cx, cy, rx, ry, col, hi) => { for (let i = -ry; i <= ry; i++) { const f = Math.sqrt(Math.max(0, 1 - (i / ry) * (i / ry))), w = Math.max(1, Math.round(rx * 2 * f)); R(cx - w / 2, cy + i, w, 1, col); R(cx - w / 2, cy + i, Math.max(1, w * .3), 1, i < 0 ? hi : col); R(cx + w / 2 - Math.max(1, w * .25), cy + i, Math.max(1, w * .25), 1, dk); } };
    const tri = (cx, top, bot, hw, col) => { for (let y = top; y <= bot; y++) { const f = (y - top) / Math.max(1, bot - top), w = Math.max(1, Math.round(hw * 2 * f)); R(cx - w / 2, y, w, 1, col); R(cx - w / 2, y, Math.max(1, w * .3), 1, lt); R(cx + w / 2 - Math.max(1, w * .25), y, Math.max(1, w * .25), 1, dk); } };
    const ice = kind === 'icepine' || kind === 'shard';
    if (kind === 'tree') { R(-1, -5, 2, 5, trunk); R(-1, -5, 1, 5, '#6a4a2a'); blob(0, -9, 5, 4, leaf, lt); blob(-3, -7, 3, 3, dk, leaf); blob(3, -8, 3, 3, leaf, lt); }
    else if (kind === 'pine' || kind === 'icepine') { R(-1, -3, 2, 3, trunk); const c0 = kind === 'icepine' ? '#cfe6f4' : leaf; for (let i = 0; i < 3; i++) tri(0, -17 + i * 4, -6 + i * 3, 5 - i * .6, i % 2 ? c0 : shade(c0, -.12)); }
    else if (kind === 'dead') { R(-1, -9, 2, 9, '#3a2c22'); R(-1, -9, 1, 9, '#5a4636'); R(-4, -8, 3, 1, '#3a2c22'); R(-5, -10, 1, 3, '#3a2c22'); R(1, -6, 3, 1, '#3a2c22'); R(3, -8, 1, 3, '#3a2c22'); R(0, -12, 1, 3, '#3a2c22'); }
    else if (kind === 'bush') { blob(0, -3, 4, 3, leaf, lt); blob(-3, -2, 2.5, 2, dk, leaf); if (v) { R(1, -5, 1, 1, '#ff6a9a'); R(-2, -3, 1, 1, '#ffe060'); } }
    else if (kind === 'flower') { for (let i = 0; i < 3; i++) { const fx = -5 + i * 5 + (v % 2), fc = ['#ff6a9a', '#ffe060', '#fff', '#a0a0ff'][(i + v) % 4], fh = 3 + ((i + v) % 2) * 2; R(fx, -fh, 1, fh, '#3a7a2a'); R(fx - 1, -fh - 1, 3, 1, fc); R(fx, -fh - 2, 1, 3, fc); R(fx, -fh - 1, 1, 1, '#ffd040'); R(fx - 2, -2, 2, 1, '#4a8a34'); } }
    else if (kind === 'rock') { blob(0, -3, 5, 3, rock, rl); blob(4, -1, 2.5, 2, rd, rock); R(-3, -4, 2, 1, rl); }
    else if (kind === 'ember') { blob(0, -3, 4, 3, '#2a1810', '#4a2a18'); R(-2, -3, 1, 2, acc); R(1, -4, 1, 3, '#ffd060'); R(0, -2, 2, 1, acc); }
    else if (kind === 'shard') { tri(0, -12, 0, 3, '#bfe6ff'); tri(-4, -8, 0, 2, '#8cc8ee'); tri(4, -7, 0, 2, '#d8f4ff'); }
    else if (kind === 'crystal') { const cc = acc; tri(0, -13, 0, 3, cc); tri(-4, -8, 0, 2, shade(cc, -.25)); tri(4, -9, 0, 2, shade(cc, .25)); R(0, -11, 1, 3, '#fff8'); }
    else if (kind === 'cactus') { R(-1, -11, 3, 11, '#3f8a3a'); R(-1, -11, 1, 11, '#58aa48'); R(-4, -8, 3, 2, '#3f8a3a'); R(-4, -10, 2, 3, '#3f8a3a'); R(2, -6, 3, 2, '#3f8a3a'); R(4, -8, 2, 3, '#3f8a3a'); }
    else if (kind === 'shroom') { R(-1, -4, 2, 4, '#e8e0d0'); blob(0, -6, 4, 2, acc, shade(acc, .3)); R(-2, -7, 1, 1, '#fff'); R(1, -6, 1, 1, '#fff'); }
    else if (kind === 'bone') { R(-4, -1, 8, 2, '#e8e0c8'); R(-5, -2, 2, 2, '#e8e0c8'); R(-5, 0, 2, 2, '#e8e0c8'); R(3, -2, 2, 2, '#e8e0c8'); R(3, 0, 2, 2, '#e8e0c8'); blob(0, -5, 3, 3, '#e8e0c8', '#fff'); R(-2, -5, 1, 2, '#17120e'); R(1, -5, 1, 2, '#17120e'); }
    else if (kind === 'spike') { tri(0, -14, 0, 2, '#7a2a2a'); tri(-4, -9, 0, 2, '#5a1a1a'); tri(4, -10, 0, 2, '#9a3a3a'); }
    else if (kind === 'pillar') { R(-3, -14, 6, 14, rock); R(-3, -14, 2, 14, rl); R(2, -14, 1, 14, rd); R(-4, -15, 8, 2, rl); R(-4, -1, 8, 2, rd); R(-2, -8, 2, 1, rd); }
    // contorno
    const o = document.createElement('canvas'); o.width = W + 2; o.height = H + 2; const og = o.getContext('2d');
    for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) og.drawImage(c, dx, dy);
    og.globalCompositeOperation = 'source-in'; og.fillStyle = ice ? '#2a4a6a' : '#17120e'; og.fillRect(0, 0, W + 2, H + 2); og.globalCompositeOperation = 'source-over'; og.drawImage(c, 1, 1);
    r = { c: o, ox: bx + 1, oy: by + 1, w: W }; decoCache.set(key, r); return r;
  }

  function ensureCanvas() {
    if (rdC && rdC.isConnected) return true;
    rdC = null; for (const c of document.querySelectorAll('canvas')) if (c.style && c.style.getPropertyValue('--dbapx') && c !== pxc) { rdC = c; break; }
    if (!rdC) return false;
    if (!pxc) { pxc = document.createElement('canvas'); pxc.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;image-rendering:pixelated;image-rendering:crisp-edges;image-rendering:pixelated'; ctx = pxc.getContext('2d'); }
    const par = rdC.parentNode; if (getComputedStyle(par).position === 'static') par.style.position = 'relative';
    par.insertBefore(pxc, rdC.nextSibling); rdC.style.visibility = 'hidden'; return true;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000); last = now; clock += dt;
    const api = window.__dbaWAPI; if (!api || !api.S || !ensureCanvas()) { if (pxc) pxc.style.display = 'none'; return; }
    if (!rdC.offsetParent && rdC.offsetWidth === 0) { pxc.style.display = 'none'; return; } pxc.style.display = '';
    const S = api.S, me = api.me, cw = pxc.clientWidth, ch = pxc.clientHeight; if (!cw || !ch || !me) return;
    const W = Math.ceil(cw / PS), H = Math.ceil(ch / PS); if (pxc.width !== W) pxc.width = W; if (pxc.height !== H) pxc.height = H;
    const zm = api.zm || 1, T = Math.max(8, Math.round(Math.min(W, H) / 11 / zm)), u = T / TILE, k = T / 12, ui = Math.max(1, Math.round(u * 2) / 2);
    if (!st.roads) st.roads = buildRoads(); if (!st.ponds && S.children.length > 1000 && st.pondTry++ < 5) { const p = findPonds(S); if (p.length || st.pondTry >= 5) st.ponds = p; }
    const dbg = window.__pxCenter, cx = dbg ? dbg.x : me.x, cz = dbg ? dbg.z : me.z, P = (x, z) => [Math.round((x - cx) * u + W / 2), Math.round((z - cz) * u + H / 2)];
    ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1; ctx.fillStyle = '#0a0907'; ctx.fillRect(0, 0, W, H);

    // ---- terreno ----
    const x0 = Math.floor((cx - W / 2 / u) / TILE) - 1, x1 = Math.ceil((cx + W / 2 / u) / TILE) + 1, z0 = Math.floor((cz - H / 2 / u) / TILE) - 1, z1 = Math.ceil((cz + H / 2 / u) / TILE) + 1;
    const spk = (px, py, tx, tz, col, n) => { ctx.fillStyle = col; const s = Math.max(1, k | 0); for (let i = 0; i < n; i++) ctx.fillRect(px + Math.floor(hash(tx * 7 + i, tz * 13 + i * 3) * (T - 1)), py + Math.floor(hash(tx * 3 + i * 5, tz * 11 + i) * (T - 1)), s, s); };
    for (let tz = z0; tz <= z1; tz++) for (let tx = x0; tx <= x1; tx++) {
      const wx = tx * TILE + TILE / 2, wz = tz * TILE + TILE / 2, [px, py] = P(tx * TILE, tz * TILE), pal = palOf(cellOf(wx, wz));
      if (inPond(wx, wz)) { const sh = ((clock * 2 + tx * .7 + tz * .5) | 0) & 1; ctx.fillStyle = sh ? '#2f86b8' : '#2b7cae'; ctx.fillRect(px, py, T, T); ctx.fillStyle = '#6cc0e4'; ctx.fillRect(px + 2, py + ((clock * 6 + tx * 5 + tz * 3) % T | 0), Math.max(2, T / 3 | 0), 1); continue; }
      if (onRoad(wx, wz)) { ctx.fillStyle = hash(tx, tz) > .5 ? '#8a7a55' : '#7f704d'; ctx.fillRect(px, py, T, T); ctx.fillStyle = '#5a4e34'; ctx.fillRect(px, py + T - 1, T, 1); ctx.fillRect(px + T - 1, py, 1, T); if (hash(tx + 5, tz + 9) > .6) spk(px, py, tx, tz, '#4a4028', 2); continue; }
      ctx.fillStyle = hash(tx, tz) > .5 ? pal[0] : pal[1]; ctx.fillRect(px, py, T, T);
      ctx.fillStyle = pal[2]; ctx.fillRect(px, py + T - 1, T, 1); ctx.fillRect(px + T - 1, py, 1, T);
      if (hash(tx + 91, tz + 17) > .6) spk(px, py, tx, tz, pal[4], 2);
      const hv = hash(tx + 31, tz + 57), kk = Math.max(1, k | 0);
      if (hv > .88) { ctx.fillStyle = shade(pal[0], .3); const bx = px + (T >> 2) + Math.floor(hash(tx, tz + 3) * (T >> 1)), by = py + (T >> 1); ctx.fillRect(bx, by, kk, 3 * kk); ctx.fillRect(bx - 2 * kk, by + kk, kk, 2 * kk); ctx.fillRect(bx + 2 * kk, by + kk, kk, 2 * kk); }
      else if (hv > .82) { ctx.fillStyle = shade(pal[3], .1); ctx.fillRect(px + (T >> 2), py + (T >> 1), 3 * kk, 2 * kk); ctx.fillStyle = pal[2]; ctx.fillRect(px + (T >> 2), py + (T >> 1) + 2 * kk, 3 * kk, kk); }
      else if (hv < .035) { ctx.fillStyle = pal[5]; ctx.fillRect(px + (T >> 1), py + (T >> 1), 2 * kk, 2 * kk); ctx.fillStyle = '#fff8'; ctx.fillRect(px + (T >> 1), py + (T >> 1), kk, kk); }
    }

    // ---- oggetti dalla scena (tutti i gruppi di primo livello), ordinati per profondità ----
    const hsList = api.hs || [], hsSet = new Set(hsList.map((a) => a.g)), vx = W / 2 / u + 14, vz = H / 2 / u + 16, draw = [];
    for (const o of S.children) {
      if (o.type !== 'Group' || (o.visible === false && !dbg) || hsSet.has(o)) continue; const p = o.position, dx = p.x - cx, dz = p.z - cz; if (dx > vx || dx < -vx || dz > vz || dz < -vz + 10 || p.y > 40) continue;
      if (o.userData && o.userData.h) continue; const spr = spriteFor(o, ui); if (spr) draw.push({ z: p.z, o, spr, x: p.x });
    }
    // elementi di riempimento: un blocco 3x3 tile ha ~65% di probabilità di contenere qualcosa
    { const BS = TILE * 3, b0x = Math.floor((cx - W / 2 / u) / BS) - 2, b1x = Math.ceil((cx + W / 2 / u) / BS) + 2, b0z = Math.floor((cz - H / 2 / u) / BS) - 1, b1z = Math.ceil((cz + H / 2 / u) / BS) + 4;
      for (let bz = b0z; bz <= b1z; bz++) for (let bx = b0x; bx <= b1x; bx++) {
        const h1 = hash(bx * 3 + 11, bz * 5 + 7); if (h1 > .66) continue; const wx = (bx + .15 + hash(bx + 1, bz + 2) * .7) * BS, wz = (bz + .15 + hash(bx + 4, bz + 9) * .7) * BS;
        if (Math.abs(wx) > HW - 8 || Math.abs(wz) > HW - 8 || inPond(wx, wz) || onRoad(wx, wz)) continue;
        const kc = cellOf(wx, wz), kl = KINDS[kc === 0 || kc === 15 ? kc : TH[kc - 1]] || KINDS.nature, kind = kl[Math.floor(hash(bx + 21, bz + 3) * kl.length)], sp = decoSprite(kind, palOf(kc), T, Math.floor(hash(bx, bz) * 3));
        draw.push({ z: wz, x: wx, spr: sp, deco: 1 });
      } }
    for (const a of hsList) draw.push({ z: a.g.position.z, hero: a }); draw.sort((a, b) => a.z - b.z);
    window.__pxStat = { drawn: draw.length, big: st.big || 0, u: ui, T };
    const party = api.party || [], lead = api.lead, E = window.DBAEngine && window.DBAEngine.CLASSES || {}, labels = [];
    for (const d of draw) {
      if (d.hero) {
        const a = d.hero, p = a.g.position, [px, py] = P(p.x, p.z), s = st.hero[a.id] = st.hero[a.id] || { x: p.x, z: p.z, face: 1, step: 0 }, mx = p.x - s.x, mz = p.z - s.z, mv = Math.hypot(mx, mz);
        if (Math.abs(mx) > .003) s.face = mx > 0 ? 1 : -1; s.step += mv * 3; s.x = p.x; s.z = p.z;
        const pd = party[a.i] || {}, cl = E[pd.classKey] || {}, arch = pd.arch || cl.arch || 'melee';
        ctx.globalAlpha = .4; ctx.fillStyle = '#000'; ctx.fillRect(px - 5 * k, py - k, 10 * k, 2 * k); ctx.globalAlpha = 1;
        if (a.dead) { ctx.fillStyle = '#c8c4b0'; ctx.fillRect(px - 3 * k, py - 2 * k, 6 * k, 2 * k); ctx.fillStyle = '#17120e'; ctx.fillRect(px - 2 * k, py - 3 * k, k, k); ctx.fillRect(px + k, py - 3 * k, k, k); continue; }
        const spr = heroSprite(cl.color || '#8a9a6a', ARCHP[arch] || '#c83a2a', arch, Math.floor(s.step) & 1), bob = mv > .004 && (Math.floor(s.step * 2) & 1) ? -k : 0;
        ctx.save(); ctx.translate(px, py + bob); ctx.scale(s.face, 1); ctx.drawImage(spr, -8 * k, -15 * k, 16 * k, 16 * k); ctx.restore();
        if (a.id === lead) { ctx.fillStyle = '#ffe27a'; const yy = py - 19 * k + Math.sin(clock * 5) * k; ctx.fillRect(px - 2 * k, yy, 4 * k, k); ctx.fillRect(px - k, yy + k, 2 * k, k); }
        continue;
      }
      const [px, py] = P(d.x, d.z), s = d.spr; if (s.w > 6) { ctx.globalAlpha = .3; ctx.fillStyle = '#000'; const sw = Math.min(s.w * .5, 14 * k); ctx.fillRect(px - sw / 2, py - k, sw, 2 * k); ctx.globalAlpha = 1; }
      ctx.drawImage(s.c, px - s.ox, py - s.oy);
    }

    // ---- illuminazione: giorno/notte dal colore del cielo + vignetta ----
    try { const bg = S.background && S.background.getHex ? S.background.getHex() : 0x80a0d0, lum = (((bg >> 16) & 255) + ((bg >> 8) & 255) + (bg & 255)) / 765, a = clamp((.5 - lum) * 1.3, 0, .6); if (a > .02) { ctx.fillStyle = 'rgba(8,10,40,' + a.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); } } catch (e) {}
    { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .8); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  }
  requestAnimationFrame(frame);
})();
