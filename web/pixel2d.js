// Scena di battaglia in pixel art top-down (stile dungeon crawler): sostituisce Scene3D con la stessa interfaccia
// (frame, event, showNames, autoRotate, opts). Per tornare al 3D: localStorage.dba_gfx='3d' oppure ?gfx=3d.
(function () {
  const orig3d = window.Scene3D;
  let want3d = false;
  try { want3d = /[?&]gfx=3d/.test(location.search) || localStorage.getItem('dba_gfx') === '3d'; } catch (e) {}
  if (want3d && orig3d) return;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hexRGB = (h) => { h = String(h || '#888').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); const n = parseInt(h, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgb = (a) => 'rgb(' + a.map((x) => clamp(Math.round(x), 0, 255)).join(',') + ')';
  const shade = (h, k) => { const c = hexRGB(h); return rgb(c.map((x) => k >= 0 ? x + (255 - x) * k : x * (1 + k))); };
  const hash = (x, y) => { let h = (Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return (h % 10000) / 10000; };
  const ARCH = { tank: '#3b82f6', healer: '#4ade80', melee: '#f59e0b', ranged: '#c084fc' };

  // palette per tema: [pavimento A, pavimento B, linee, muro, puntini, bagliore]
  const PAL = {
    def: ['#5e5a24', '#575320', '#37341a', '#6e5d29', '#2d2810', '#ffb040'],
    fire: ['#5a3a20', '#523419', '#33200f', '#6e4a26', '#2a1408', '#ff7a20'], magma: ['#4e3020', '#472b1a', '#2c1a0e', '#66402a', '#220f06', '#ff6a10'],
    phoenix: ['#5a4020', '#523a1a', '#33240f', '#725026', '#2a1a08', '#ffd060'],
    frost: ['#4a6678', '#446074', '#2c4050', '#6a8ea4', '#223644', '#bfeaff'], crystal: ['#3f6070', '#3a5868', '#25404c', '#5e8ea0', '#1c3440', '#a0f0ff'], ancient: ['#4a5560', '#444e58', '#2c343c', '#66727e', '#222a30', '#a0d0ff'],
    nature: ['#3e5a24', '#38521f', '#243a14', '#58682c', '#1c2a0e', '#b0e060'], venom: ['#44561f', '#3d4e1b', '#27341100', '#5a6a28', '#1e2a0c', '#b0ff60'],
    shadow: ['#3a3250', '#342c48', '#221c32', '#4e4468', '#181226', '#b080ff'], void: ['#2e2a46', '#29253f', '#1b182c', '#443e66', '#12101f', '#9a70ff'], abyss: ['#243a50', '#20344a', '#14222f', '#3a5878', '#0e1a28', '#60b0ff'],
    blood: ['#58262a', '#512226', '#34141a', '#703238', '#240a0e', '#ff4a4a'], bone: ['#6a6450', '#625c4a', '#403c30', '#7e7860', '#2e2a20', '#fff0c0'],
    light: ['#7a7450', '#726c4a', '#4c4830', '#8e8660', '#34301c', '#fff4a0'], storm: ['#3e4660', '#38405a', '#242a3c', '#56628a', '#181c2c', '#80c0ff'],
    sand: ['#7a6a3a', '#726234', '#4a3e20', '#8e7a44', '#342a14', '#ffe090']
  };
  PAL.venom[2] = '#273411';

  // ---- sprite procedurali ----
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const FLAME = [
    '....o.......', '....oo..o...', '...ooo..oo..', '..oooo.ooo..', '.ooyyoooyo..', '.oyyyyoyyoo.',
    '.oyyywyyyoo.', 'ooyywwwyyoo.', 'ooyywwwyyoo.', '.ooyywyyoo..', '..ooyyyoo...', '...oooo.....'];
  const flameCache = {};
  function flameSprite(col, fr) {
    const key = col + fr; if (flameCache[key]) return flameCache[key];
    const c = cv(12, 12), g = c.getContext('2d'), base = hexRGB(col), pal = { o: rgb(base.map((x, i) => i === 0 ? x : x * .75)), y: rgb(base.map((x) => x + (255 - x) * .55)), w: rgb(base.map((x) => x + (255 - x) * .88)) };
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { const ch = FLAME[y][fr ? 11 - x : x]; if (ch !== '.') { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }
    return (flameCache[key] = c);
  }
  const heroCache = {};
  function heroSprite(base, acc, arch, fr) {
    const key = [base, acc, arch, fr].join('|'); if (heroCache[key]) return heroCache[key];
    const c = cv(16, 16), g = c.getContext('2d'), R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const O = '#17120e', lt = shade(base, .28), dk = shade(base, -.3), body = shade(acc, -.1);
    R(6, 0, 3, 2, acc); R(5, 1, 1, 1, acc);                       // pennacchio
    R(4, 2, 8, 7, O); R(5, 2, 6, 6, base); R(5, 2, 6, 1, lt);     // elmo
    R(5, 4, 6, 3, '#26262c'); R(6, 5, 1, 1, '#cfcfcf'); R(8, 5, 1, 1, '#cfcfcf'); R(10, 5, 1, 1, '#cfcfcf'); // visiera a griglia
    R(4, 9, 8, 4, O); R(5, 9, 6, 3, body); R(5, 11, 6, 1, dk);     // torso
    const l = fr ? 1 : 0; R(5, 13, 2, 2 + l, O); R(9, 13, 2, 3 - l, O); R(5, 13, 2, 1, dk); R(9, 13, 2, 1, dk);
    if (arch === 'tank') { R(11, 8, 4, 7, O); R(12, 9, 2, 5, '#8b8f98'); R(12, 9, 2, 1, '#c8ccd4'); }
    else if (arch === 'melee') { R(12, 3, 1, 9, '#e0e4ec'); R(11, 12, 3, 1, '#d4a030'); R(12, 13, 1, 2, '#6a4a22'); }
    else if (arch === 'ranged') { R(1, 6, 1, 9, '#6a4a22'); R(0, 4, 3, 3, O); R(0, 5, 3, 1, '#ff80ff'); R(1, 4, 1, 3, '#e060ff'); }
    else { R(1, 6, 1, 9, '#6a4a22'); R(0, 4, 3, 3, O); R(1, 4, 1, 3, '#4ade80'); R(0, 5, 3, 1, '#86efac'); }
    return (heroCache[key] = c);
  }
  const bossCache = {};
  function bossSprite(col, up) {
    const key = col + (up ? 'u' : 'd'); if (bossCache[key]) return bossCache[key];
    const c = cv(24, 24), g = c.getContext('2d'), R = (x, y, w, h, k) => { g.fillStyle = k; g.fillRect(x, y, w, h); };
    const O = '#120d0a', b = col, lt = shade(col, .3), dk = shade(col, -.35);
    R(5, 4, 3, 5, '#e8e0c0'); R(16, 4, 3, 5, '#e8e0c0'); R(4, 3, 2, 2, '#fff'); R(18, 3, 2, 2, '#fff');   // corna
    R(6, 7, 12, 10, O); R(7, 8, 10, 8, b); R(7, 8, 10, 2, lt);                                            // testa
    R(8, 10, 3, 3, '#ffe040'); R(13, 10, 3, 3, '#ffe040'); R(9, 11, 1, 2, O); R(14, 11, 1, 2, O);          // occhi
    R(9, 14, 6, 2, O); R(10, 14, 1, 1, '#fff'); R(13, 14, 1, 1, '#fff');                                  // zanne
    R(3, 16, 18, 6, O); R(4, 16, 16, 5, dk); R(5, 16, 14, 2, b);                                           // corpo
    R(up ? 0 : 1, up ? 9 : 14, 4, up ? 8 : 7, O); R(up ? 1 : 2, up ? 10 : 15, 2, up ? 6 : 5, b);          // braccia
    R(up ? 20 : 19, up ? 9 : 14, 4, up ? 8 : 7, O); R(up ? 21 : 20, up ? 10 : 15, 2, up ? 6 : 5, b);
    R(5, 21, 4, 3, O); R(15, 21, 4, 3, O);
    return (bossCache[key] = c);
  }

  window.__pixelKit = { clamp, hexRGB, rgb, shade, hash, PAL, ARCH, heroSprite, flameSprite, bossSprite };
  window.Scene3D = function (canvas, overlay, classes) {
    const ctx = canvas.getContext('2d'); if (!ctx) return null;
    const octx = overlay.getContext('2d'), CN = {};
    if (classes) for (const k in classes) CN[k] = classes[k].name || k;
    canvas.style.imageRendering = 'pixelated';
    const st = { names: true, fx: [], floats: [], parts: [], lunge: {}, flash: {}, heroes: {}, spk: {}, bossFlash: 0, bossCast: 0, bossAnim: null, cam: { x: 0, z: 0 }, pan: { x: 0, z: 0 }, zoom: 1, shk: null, th: '' };
    let clock = 0;
    const PS = 3;   // pixel dello schermo per pixel interno

    // zoom (rotella / pinch) e trascinamento per spostare la visuale
    const ptrs = new Map();
    canvas.addEventListener('pointerdown', (e) => { try { canvas.setPointerCapture(e.pointerId); } catch (x) {} ptrs.set(e.pointerId, [e.clientX, e.clientY]); });
    canvas.addEventListener('pointerup', (e) => ptrs.delete(e.pointerId)); canvas.addEventListener('pointercancel', (e) => ptrs.delete(e.pointerId));
    canvas.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      if (ptrs.size === 2) { const o = [...ptrs.entries()].find(([k]) => k !== e.pointerId)[1], d0 = Math.hypot(p[0] - o[0], p[1] - o[1]); ptrs.set(e.pointerId, [e.clientX, e.clientY]); const d1 = Math.hypot(e.clientX - o[0], e.clientY - o[1]); if (d0 > 0) st.zoom = clamp(st.zoom * d1 / d0, .5, 2.5); return; }
      const T = st.T || 12; st.pan.x -= (e.clientX - p[0]) / (PS * T); st.pan.z -= (e.clientY - p[1]) / (PS * T); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); st.zoom = clamp(st.zoom * (1 - Math.sign(e.deltaY) * .08), .5, 2.5); }, { passive: false });
    canvas.addEventListener('dblclick', () => { st.pan.x = 0; st.pan.z = 0; st.zoom = 1; });

    const burst = (x, z, n, col) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, sp = 1 + Math.random() * 2.5; st.parts.push({ x, z, h: .8, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * .6, vy: 2 + Math.random() * 3, t0: clock, life: .5, c: col }); } };

    const S = {
      renderer: null,
      showNames(v) { st.names = !!v; }, autoRotate() {}, get opts() { return { names: st.names, auto: false }; },
      shake(a, d) { st.shk = { a: a || 1, d: d || .28, t: d || .28 }; },
      themeFx() {}, setEnv() {},
      event(e) {
        if (e.t === 'bossWind') { st.bossCast = clock; st.bossAnim = { t0: clock, dur: e.claw ? .3 : .9 }; }
        else if (e.kind === 'bossSlash' || e.kind === 'bossAoE' || e.kind === 'bossGroup') st.bossAnim = { t0: clock, dur: e.kind === 'bossAoE' ? .7 : .4 };
        if ((e.kind === 'special_trigger' || e.kind === 'spike_trigger' || e.kind === 'trap_trigger') && e.pos) {
          const c = e.color || '#fb923c'; st.fx.push({ k: 'boom', t0: clock, life: .5, at: e.pos, c }); st.fx.push({ k: 'wave', t0: clock, life: .7, at: e.pos, c, W: e.radius || 3 }); burst(e.pos.x, e.pos.z, 10, c); S.shake(e.kind === 'special_trigger' ? 4 : 2, .3); return;
        }
        if (!e.from || !e.to) return;
        const c = e.c || (e.t === 'heal' ? '#86efac' : '#fff'), A = { x: e.from.x, z: e.from.z }, B = { x: e.to.x, z: e.to.z }, kd = e.kind || '', add = (o) => st.fx.push(Object.assign({ t0: clock, a: A, b: B, c }, o));
        if (/slash|taunt|companionAttack|heal_beam|regen/.test(kd)) add({ k: 'beam', life: .24 });
        else if (/projectile|petAttack/.test(kd)) add({ k: 'ball', life: .3 });
        else if (kd === 'explosion') { add({ k: 'boom', life: .5, at: B }); burst(B.x, B.z, 10, c); }
        else if (/ring|aura|aoe|group|frost/.test(kd) || kd === 'bossAoE') add({ k: 'wave', life: .65, at: /frost/.test(kd) ? B : A, W: /heal_ring|bossGroup/.test(kd) ? 4 : 2.6 });
        else if (kd === 'lightning') add({ k: 'bolt', life: .35 });
        else if (kd === 'rain') add({ k: 'rain', life: .9, at: B });
        else if (kd === 'bubble') add({ k: 'dome', life: .9, at: B });
        else if (kd === 'curse') add({ k: 'rise', life: .9, at: B });
        else add({ k: 'ball', life: .3 });
        if (e.who && e.who !== 'boss') st.lunge[e.who] = clock;
        if (e.who === 'boss') { st.bossCast = clock; if (e.t === 'dmg' && e.target) st.flash[e.target] = clock; }
        else if (e.t === 'dmg') st.bossFlash = clock;
        if (e.t === 'dmg' || e.t === 'heal') burst(B.x, B.z, 6, e.t === 'heal' ? '#86efac' : c);
        if (e.val) st.floats.push({ x: B.x, z: B.z, v: e.val, t0: clock, heal: e.t === 'heal' });
      },
      frame(eng, dt) {
        clock += dt; st.th = (eng.boss && eng.boss.theme) || '';
        const cw = canvas.clientWidth, ch = canvas.clientHeight; if (!cw || !ch) return;
        const W = Math.ceil(cw / PS), H = Math.ceil(ch / PS); if (canvas.width !== W) canvas.width = W; if (canvas.height !== H) canvas.height = H;
        const dpr = Math.min(window.devicePixelRatio || 1, 2), OW = Math.round(cw * dpr), OH = Math.round(ch * dpr); if (overlay.width !== OW) overlay.width = OW; if (overlay.height !== OH) overlay.height = OH;
        const T = Math.max(8, Math.round(Math.min(W, H) / 11 * st.zoom)), k = T / 12; st.T = T;
        const boss = eng.boss, R = eng.arenaRadius || 16, V = eng.arenaVerts, circ = !V || eng.arenaShape === 'circle';
        const pal = PAL[st.th] || PAL.def;
        // camera: punto medio tra boss ed eroi vivi (morbida)
        const al = eng.heroes.filter((h) => h.alive && h.pos); let tx = 0, tz = 0;
        if (al.length) { let hx = 0, hz = 0; al.forEach((h) => { hx += h.pos.x; hz += h.pos.z; }); hx /= al.length; hz /= al.length; if (boss && boss.pos) { tx = (hx + boss.pos.x) / 2; tz = (hz + boss.pos.z) / 2; } else { tx = hx; tz = hz; } }
        const kk = Math.min(1, dt * 2.5); st.cam.x += (tx + st.pan.x - st.cam.x) * kk; st.cam.z += (tz + st.pan.z - st.cam.z) * kk;
        let sx = 0, sy = 0; if (st.shk && st.shk.t > 0) { st.shk.t -= dt; const a = st.shk.a * Math.max(0, st.shk.t / st.shk.d); sx = (Math.random() - .5) * a; sy = (Math.random() - .5) * a; }
        const P = (x, z) => [Math.round((x - st.cam.x) * T + W / 2 + sx), Math.round((z - st.cam.z) * T + H / 2 + sy)];
        const inside = (x, z) => { if (circ) return x * x + z * z <= R * R; let c = false; for (let i = 0, j = V.length - 1; i < V.length; j = i++) { const a = V[i], b = V[j]; if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) c = !c; } return c; };
        ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1; ctx.fillStyle = '#0a0907'; ctx.fillRect(0, 0, W, H);

        // ---- pavimento e muri a tile ----
        const x0 = Math.floor(st.cam.x - W / 2 / T) - 1, x1 = Math.ceil(st.cam.x + W / 2 / T) + 1, z0 = Math.floor(st.cam.z - H / 2 / T) - 1, z1 = Math.ceil(st.cam.z + H / 2 / T) + 1;
        const spec = (px, py, tx_, tz_, col, n) => { ctx.fillStyle = col; for (let i = 0; i < n; i++) { const hx = hash(tx_ * 7 + i, tz_ * 13 + i * 3), hy = hash(tx_ * 3 + i * 5, tz_ * 11 + i); ctx.fillRect(px + Math.floor(hx * (T - 1)), py + Math.floor(hy * (T - 1)), Math.max(1, k | 0), Math.max(1, k | 0)); } };
        for (let tz_ = z0; tz_ <= z1; tz_++) for (let tx_ = x0; tx_ <= x1; tx_++) {
          const cx = tx_ + .5, cz = tz_ + .5, [px, py] = P(tx_, tz_);
          if (inside(cx, cz)) {
            ctx.fillStyle = hash(tx_, tz_) > .5 ? pal[0] : pal[1]; ctx.fillRect(px, py, T, T);
            ctx.fillStyle = pal[2]; ctx.fillRect(px, py + T - 1, T, 1); ctx.fillRect(px + T - 1, py, 1, T);
            if (hash(tx_ + 91, tz_ + 17) > .62) spec(px, py, tx_, tz_, pal[4], 2);
          } else if (inside(cx + 1, cz) || inside(cx - 1, cz) || inside(cx, cz + 1) || inside(cx, cz - 1) || inside(cx + 1, cz + 1) || inside(cx - 1, cz - 1) || inside(cx + 1, cz - 1) || inside(cx - 1, cz + 1)) {
            ctx.fillStyle = pal[3]; ctx.fillRect(px, py, T, T); spec(px, py, tx_, tz_, pal[4], 7);
            ctx.fillStyle = pal[2]; ctx.fillRect(px, py + T - Math.max(2, k * 2 | 0), T, Math.max(2, k * 2 | 0));
          }
        }
        // torce sul bordo
        const NT = Math.max(6, Math.round(R * 2 / 3)), glow = [];
        for (let i = 0; i < NT; i++) {
          const a = i / NT * 6.2832 + .3; let rx = Math.cos(a), rz = Math.sin(a), d = R; if (!circ) { d = 0; for (let s = R * 1.6; s > 0; s -= .5) if (inside(rx * s, rz * s)) { d = s; break; } }
          const [px, py] = P(rx * (d + .5), rz * (d + .5)); if (px < -T || py < -T * 2 || px > W + T || py > H + T) continue;
          ctx.fillStyle = '#3a2a16'; ctx.fillRect(px - k, py, Math.max(2, 2 * k | 0), 5 * k | 0); const f = flameSprite('#ffb030', ((clock * 6 + i) | 0) & 1);
          ctx.drawImage(f, px - 3 * k, py - 6 * k, 6 * k, 6 * k); glow.push([px, py - 3 * k, 7 * T]);
        }
        // ---- trappole, aree, spuntoni, muri ----
        const gcol = pal[5];
        const ca = eng.coverageArea; if (ca && ca.pos) { const [px, py] = P(ca.pos.x, ca.pos.z); ctx.globalAlpha = .28; ctx.fillStyle = ca.color || '#fa0'; ctx.beginPath(); ctx.arc(px, py, ca.radius * T, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; }
        for (const tr of eng.traps || []) { if (!tr.pos) continue; const [px, py] = P(tr.pos.x, tr.pos.z); ctx.globalAlpha = .3; ctx.fillStyle = tr.color || '#fa0'; ctx.beginPath(); ctx.arc(px, py, (tr.radius || 1) * T, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = '#d8d8e0'; for (let i = 0; i < 3; i++) ctx.fillRect(px + (i - 1) * 3 * k - k / 2, py - 2 * k, Math.max(1, k | 0), 4 * k | 0); }
        const live = new Set();
        for (const sp of eng.spikes || []) {
          if (!sp.pos) continue; live.add(sp.id); const [px, py] = P(sp.pos.x, sp.pos.z), rad = (sp.radius || 1) * T;
          if (!sp.active) { ctx.globalAlpha = .3; ctx.fillStyle = gcol; ctx.beginPath(); ctx.arc(px, py, rad, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; continue; }
          const t0 = st.spk[sp.id] === undefined ? (st.spk[sp.id] = clock) : st.spk[sp.id], gr = Math.min(1, .05 + (clock - t0) / .25), n = 5;
          ctx.globalAlpha = .25; ctx.fillStyle = gcol; ctx.beginPath(); ctx.arc(px, py, rad, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
          for (let i = 0; i < n; i++) { const a = i / n * 6.283, bx = px + Math.cos(a) * rad * .55, by = py + Math.sin(a) * rad * .55, h = (4 + (i % 2) * 2) * k * gr; ctx.fillStyle = '#17120e'; ctx.fillRect(bx - 2 * k, by - h, 4 * k, h + k); ctx.fillStyle = '#c8ccd4'; ctx.fillRect(bx - k, by - h, 2 * k, h); }
        }
        for (const id in st.spk) if (!live.has(id)) delete st.spk[id];
        for (const w of eng.walls || []) {
          const L = w.length || 6, n = Math.max(3, Math.round(L)), cs = Math.cos(w.angle || 0), sn = Math.sin(w.angle || 0), wc = w.color || '#7aa7d6';
          for (let i = 0; i < n; i++) { const lx = -L / 2 + L * (i + .5) / n, [px, py] = P(w.x + cs * lx, w.z + sn * lx), s = T * .9; ctx.fillStyle = '#17120e'; ctx.fillRect(px - s / 2 - 1, py - s - 1, s + 2, s + 2); ctx.fillStyle = shade(wc, -.2); ctx.fillRect(px - s / 2, py - s, s, s); ctx.fillStyle = shade(wc, .3); ctx.fillRect(px - s / 2, py - s, s, 2 * k); }
        }
        // ---- telegrafi: tile di fiamme ----
        for (const t of eng.telegraphs || []) {
          if (!t.pos) continue; const rad = t.radius, col = t.color || '#ff9a1a', [cx0, cy0] = P(t.pos.x, t.pos.z);
          ctx.globalAlpha = .22 + .1 * Math.sin(clock * 8); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx0, cy0, rad * T, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
          const ix0 = Math.floor(t.pos.x - rad), ix1 = Math.ceil(t.pos.x + rad), iz0 = Math.floor(t.pos.z - rad), iz1 = Math.ceil(t.pos.z + rad);
          for (let tz_ = iz0; tz_ <= iz1; tz_++) for (let tx_ = ix0; tx_ <= ix1; tx_++) {
            const dx = tx_ + .5 - t.pos.x, dz = tz_ + .5 - t.pos.z; if (dx * dx + dz * dz > rad * rad) continue;
            const [px, py] = P(tx_, tz_); if (px < -T || py < -T || px > W || py > H) continue;
            ctx.drawImage(flameSprite(col, ((clock * 5 + tx_ * 3 + tz_) | 0) & 1), px + 1, py - T * .2, T - 2, T * .95);
          }
          glow.push([cx0, cy0, rad * T * 1.3]);
        }
        // bagliori additivi
        ctx.globalCompositeOperation = 'lighter';
        for (const [gx, gy, gr] of glow) { const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr); g.addColorStop(0, 'rgba(255,150,40,.20)'); g.addColorStop(1, 'rgba(255,150,40,0)'); ctx.fillStyle = g; ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2); }
        ctx.globalCompositeOperation = 'source-over';

        // ---- entità ordinate per profondità ----
        const ents = [];
        for (const h of eng.heroes) if (h.pos) ents.push({ z: h.pos.z, h });
        if (boss && boss.pos) ents.push({ z: boss.pos.z, boss });
        ents.sort((a, b) => a.z - b.z);
        const hbar = (px, py, w, f, col) => { ctx.fillStyle = '#000'; ctx.fillRect(px - w / 2 - 1, py - 1, w + 2, 3 * k + 2); ctx.fillStyle = '#3a1010'; ctx.fillRect(px - w / 2, py, w, 3 * k); ctx.fillStyle = col; ctx.fillRect(px - w / 2, py, Math.max(0, w * clamp(f, 0, 1)), 3 * k); };
        const labels = [];
        for (const en of ents) {
          if (en.h) {
            const h = en.h, s = st.heroes[h.id] = st.heroes[h.id] || { x: h.pos.x, z: h.pos.z, face: 1, step: 0 };
            const mx = h.pos.x - s.x; if (Math.abs(mx) > .002) s.face = mx > 0 ? 1 : -1; if (boss && boss.pos && Math.abs(boss.pos.x - h.pos.x) > .5 && Math.hypot(mx, h.pos.z - s.z) < .002) s.face = boss.pos.x > h.pos.x ? 1 : -1;
            s.step += Math.hypot(mx, h.pos.z - s.z) * 6; s.x = h.pos.x; s.z = h.pos.z;
            const ls = clock - (st.lunge[h.id] || -9), L = ls < .25 ? Math.sin(ls / .25 * Math.PI) : 0, [px, py0] = P(h.pos.x, h.pos.z), py = py0 + (Math.abs(Math.sin(s.step)) > .5 ? -k : 0);
            if (!h.alive) { ctx.fillStyle = '#c8c4b0'; ctx.fillRect(px - 3 * k, py - 2 * k, 6 * k, 2 * k); ctx.fillStyle = '#17120e'; ctx.fillRect(px - 2 * k, py - 3 * k, k, k); ctx.fillRect(px + k, py - 3 * k, k, k); continue; }
            ctx.globalAlpha = .4; ctx.fillStyle = '#000'; ctx.fillRect(px - 5 * k, py - k, 10 * k, 2 * k); ctx.globalAlpha = 1;
            const spr = heroSprite(h.color || ARCH[h.arch] || '#8a9a6a', h.accent || '#c83a2a', h.arch, Math.floor(s.step) & 1), fl = Math.max(0, 1 - (clock - (st.flash[h.id] || -9)) / .25), lx = L * (h.arch === 'tank' || h.arch === 'melee' ? 3 : 1) * s.face * k;
            ctx.save(); ctx.translate(px + lx, py); ctx.scale(s.face, 1); if (fl > 0 && ctx.filter !== undefined) ctx.filter = 'brightness(' + (1 + fl * 2) + ')';
            ctx.drawImage(spr, -8 * k, -15 * k, 16 * k, 16 * k); ctx.restore(); ctx.filter = 'none';
            hbar(px, py - 17 * k, 10 * k, h.hp / h.maxHp, '#e24a3a'); if (h.maxMana && h.mana !== undefined) { ctx.fillStyle = '#000'; ctx.fillRect(px - 5 * k - 1, py - 17 * k + 3 * k + 1, 10 * k + 2, 2 * k); ctx.fillStyle = '#3a78e8'; ctx.fillRect(px - 5 * k, py - 17 * k + 3 * k + 1, 10 * k * clamp(h.mana / h.maxMana, 0, 1), 1.5 * k); }
            if (st.names) labels.push({ x: px, y: py - 20 * k, t: CN[h.classKey] || h.name || '' });
          } else {
            const b = en.boss, [px, py] = P(b.pos.x, b.pos.z), size = clamp((b.radius || 1.5) * 2.2, 3, 6) * T, cast = clock - st.bossCast, an = st.bossAnim && clock - st.bossAnim.t0 < st.bossAnim.dur, up = an || cast < .3;
            const col = b.color || (PAL[st.th] ? PAL[st.th][3] : '#4a8a3a'), spr = bossSprite(shade(col, .05), up), bf = Math.max(0, 1 - (clock - st.bossFlash) / .15), bob = Math.sin(clock * 3) * k;
            ctx.globalAlpha = .4; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(px, py, size * .45, size * .14, 0, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
            const dead = b.alive === false || b.hp <= 0; if (dead) ctx.globalAlpha = .5;
            if (bf > 0 && ctx.filter !== undefined) ctx.filter = 'brightness(2.2)';
            ctx.drawImage(spr, px - size / 2, py - size + bob + (up ? -k * 2 : 0), size, size); ctx.filter = 'none'; ctx.globalAlpha = 1;
            labels.push({ x: px, y: py - size - 2 * k, t: (b.icon || '') + ' ' + (b.name || 'Boss'), boss: true, f: b.hp / b.maxHp });
          }
        }
        // ---- effetti ----
        const sq = (x, z, h, s, col, a) => { const [px, py] = P(x, z); ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillRect(px - s / 2, py - h * T * .5 - s / 2, s, s); ctx.globalAlpha = 1; };
        st.fx = st.fx.filter((f) => clock - f.t0 < f.life);
        for (const f of st.fx) {
          const p = (clock - f.t0) / f.life, a = 1 - p, s2 = Math.max(2, 2 * k | 0);
          if (f.k === 'beam' || f.k === 'bolt') { const n = Math.ceil(Math.hypot(f.b.x - f.a.x, f.b.z - f.a.z) * T / s2); for (let i = 0; i <= n; i++) { const u = i / n, j = f.k === 'bolt' ? (hash(i, (clock * 25) | 0) - .5) * 1.2 : 0; sq(f.a.x + (f.b.x - f.a.x) * u + j, f.a.z + (f.b.z - f.a.z) * u + j * .5, .9, s2, f.c, a); } }
          else if (f.k === 'wave' || f.k === 'dome') { const r = (f.W || 2) * (f.k === 'dome' ? .6 : p), n = Math.max(12, Math.round(r * 18)); for (let i = 0; i < n; i++) { const an = i / n * 6.283; sq(f.at.x + Math.cos(an) * r, f.at.z + Math.sin(an) * r * .9, .1, s2, f.c, a); } }
          else if (f.k === 'boom') { const r = p * 1.8; for (let i = 0; i < 14; i++) { const an = i / 14 * 6.283; sq(f.at.x + Math.cos(an) * r, f.at.z + Math.sin(an) * r, .6, s2 * 1.5, f.c, a); } sq(f.at.x, f.at.z, .5, (1 - p) * 6 * k, '#fff', a); }
          else if (f.k === 'rise') { for (let i = 0; i < 6; i++) sq(f.at.x + (hash(i, 3) - .5) * 1.2, f.at.z, p * 2.5 + hash(i, 9), s2, f.c, a); }
          else if (f.k === 'rain') { for (let i = 0; i < 14; i++) sq(f.at.x + (hash(i, 1) - .5) * 4, f.at.z + (hash(i, 2) - .5) * 3, 3 * (1 - ((p * 3 + hash(i, 5)) % 1)), s2, f.c, a); }
          else { const u = clamp(p * 1.4, 0, 1); sq(f.a.x + (f.b.x - f.a.x) * u, f.a.z + (f.b.z - f.a.z) * u, 1, s2 * 2, f.heal ? '#86efac' : f.c, 1); sq(f.a.x + (f.b.x - f.a.x) * Math.max(0, u - .12), f.a.z + (f.b.z - f.a.z) * Math.max(0, u - .12), 1, s2, f.c, .6); }
        }
        st.parts = st.parts.filter((q) => clock - q.t0 < q.life);
        for (const q of st.parts) { const u = clock - q.t0; sq(q.x + q.vx * u * .5, q.z + q.vz * u * .5, Math.max(0, .8 + q.vy * u - 6 * u * u) * .5, Math.max(1, 2 * k | 0), q.c, 1 - u / q.life); }
        // vignetta
        { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }

        // ---- overlay: testo e HUD in stile screenshot ----
        const o = octx, d = OW / W; o.clearRect(0, 0, OW, OH); o.textAlign = 'center'; o.lineJoin = 'round';
        const fnt = (px) => '900 ' + Math.round(px * dpr) + 'px "Arial Black", Impact, system-ui, sans-serif';
        const txt = (s, x, y, px, col, al) => { o.font = fnt(px); o.textAlign = al || 'center'; o.lineWidth = Math.max(2, px * dpr * .22); o.strokeStyle = '#000'; o.strokeText(s, x, y); o.fillStyle = col || '#fff'; o.fillText(s, x, y); };
        for (const l of labels) { const x = l.x * d, y = l.y * d; if (l.boss) { const bw = 150 * dpr; o.fillStyle = '#000'; o.fillRect(x - bw / 2 - 2, y - 2 * dpr - 12 * dpr, bw + 4, 9 * dpr); o.fillStyle = '#e03030'; o.fillRect(x - bw / 2, y - 12 * dpr, bw * clamp(l.f, 0, 1), 5 * dpr); txt(l.t, x, y - 16 * dpr, 12, '#fff'); } else txt(l.t, x, y, 8.5, '#e8e8e8'); }
        st.floats = st.floats.filter((f) => clock - f.t0 < .9);
        for (const f of st.floats) { const [px, py] = P(f.x, f.z), u = (clock - f.t0) / .9; o.globalAlpha = 1 - u * u; txt(String(Math.round(f.v)), px * d, (py - 14 * k - u * 22 * k) * d, 14, f.heal ? '#86efac' : '#ffe27a'); o.globalAlpha = 1; }
        // HUD alto
        const m = 10 * dpr, top = 8 * dpr, hp = eng.heroes.reduce((a, h) => a + (h.alive ? Math.max(0, h.hp) : 0), 0), mhp = eng.heroes.reduce((a, h) => a + (h.maxHp || 0), 0), nal = eng.heroes.filter((h) => h.alive).length, ntot = eng.heroes.length;
        let floor = 1; try { floor = +document.getElementById('bi').value + 1 || 1; } catch (e) {}
        txt('FLOOR ' + floor, m, top + 20 * dpr, 20, '#fff', 'left');
        const lx0 = m + 112 * dpr, lx1 = OW - m - 80 * dpr, ly = top + 13 * dpr, fr = ntot ? nal / ntot : 1;
        o.fillStyle = 'rgba(255,255,255,.25)'; o.fillRect(lx0, ly, lx1 - lx0, 2 * dpr); o.fillStyle = '#fff'; o.fillRect(lx0, ly, (lx1 - lx0) * fr, 2 * dpr); txt(nal + '/' + ntot, OW - m, top + 20 * dpr, 20, '#fff', 'right');
        const by = top + 32 * dpr, bh = 24 * dpr, bw = (OW - m * 2 - 14 * dpr) / 2;
        const bar = (x, f, c1, c2, label) => { o.fillStyle = '#0a0a0c'; o.fillRect(x, by, bw, bh); const g = o.createLinearGradient(x, 0, x + bw * f, 0); g.addColorStop(0, c1); g.addColorStop(1, c2); o.fillStyle = g; o.fillRect(x, by, bw * clamp(f, 0, 1), bh); o.fillStyle = 'rgba(255,255,255,.18)'; o.fillRect(x, by, bw * clamp(f, 0, 1), bh * .35); txt(label, x + bw / 2, by + bh * .75, 14, '#fff'); };
        bar(m, mhp ? hp / mhp : 0, '#c8262e', '#f0644a', Math.round(hp) + '/' + Math.round(mhp));
        bar(m + bw + 14 * dpr, boss && boss.maxHp ? boss.hp / boss.maxHp : 0, '#2a50d0', '#4a78f0', Math.max(0, Math.round(boss ? boss.hp : 0)) + '/' + Math.round(boss ? boss.maxHp : 0));
        const chip = (x, w, s, col, al) => { o.fillStyle = 'rgba(14,12,10,.88)'; o.strokeStyle = 'rgba(255,255,255,.08)'; o.lineWidth = 2; const y = by + bh + 8 * dpr, hh = 28 * dpr; o.beginPath(); o.roundRect ? o.roundRect(x, y, w, hh, 8 * dpr) : o.rect(x, y, w, hh); o.fill(); o.stroke(); txt(s, al === 'right' ? x + w - 10 * dpr : x + 10 * dpr, y + hh * .72, 14, col, al === 'right' ? 'right' : 'left'); };
        let sp = '1'; try { sp = document.getElementById('sp').value; } catch (e) {}
        chip(m, 150 * dpr, (boss && boss.name ? boss.name : 'BOSS').toUpperCase().slice(0, 12), '#e8b84a', 'left'); chip(OW - m - 56 * dpr, 56 * dpr, sp + '×', '#d8d8d8', 'left');
      }
    };
    return S;
  };
})();
