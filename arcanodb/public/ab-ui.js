// ArcanoBuilder per l'APK: pagine Builder e Database (stesso comportamento dell'addon)
(() => {
  const L = ABX.L;
  const q = id => document.getElementById(id);
  const qcls = x => 'q-' + (x || 'COMMON');
  const lsGet = (k, d) => { try { return localStorage.getItem(k) || d; } catch (_) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  const dbHref = (s, id) => s && s.page != null ? `#/db/${s.page}.${s.grp}.${id}` : '#/db';

  function rowHtml(p, alt) {
    const icon = `<img class="abi" data-ico="${p.id}" alt="" width="36" height="36">`;
    return `<div class="abrow${alt ? ' alt' : ''}">${icon}<div class="abtxt">
      <a class="${qcls(p.q)}" data-wh="item:${p.id}" href="${dbHref(p.src, p.id)}">${esc(p.name)}</a><small> ilvl ${p.ilvl} · ${p.score} ${L('score')}</small>
      <div class="src"><a href="${dbHref(p.src, p.id)}">${esc(ABX.sourceText(p.src))}</a></div>
      <div class="abbtn"><a href="#/item/${p.id}">${L('openItem')}</a> <a data-ext href="${whUrl('item', p.id)}">WH</a></div></div></div>`;
  }
  function renderResult(entry) {
    const out = q('bout');
    const slots = entry.slots;
    const order = ABX.SLOTS.map(s => s[0]);
    let html = `<div class="card"><h3 style="margin-top:0">${ABX.cname(entry.cls)} · ${L('level')} ${entry.level}</h3>
      <p class="sub">${esc(L(ABX.CLASSES[entry.cls].roles[entry.role][1]))} (${esc(L(ABX.CLASSES[entry.cls].roles[entry.role][0]))})${entry.faction ? ' · ' + (entry.faction === 'Horde' ? L('horde') : L('alli')) : ''}</p>`;
    for (const sl of order) {
      const r = slots[sl];
      let body;
      if (r && r.pick) {
        body = rowHtml(r.pick) + (r.pick.rep ? `<div class="rep"><div class="repl">🔒 ${L('rep')}</div>${r.alt ? `<div class="altl">↳ ${L('alt')}</div>${rowHtml(r.alt, true)}` : ''}</div>` : '');
      } else if (sl === 17 && slots[16] && slots[16].pick && slots[16].pick.twoHand) body = `<span class="mut">${L('two')}</span>`;
      else body = `<span class="mut">${L('empty')}</span>`;
      html += `<div class="slot"><div class="lab">${esc(ABX.slotName(sl))}</div><div class="its">${body}</div></div>`;
    }
    // "Da ottenere": oggetti raggruppati per fonte, con spunta "già posseduto" (salvata sul telefono)
    let have = {}; try { have = JSON.parse(lsGet('abHave', '{}')); } catch (_) {}
    const groups = new Map();
    for (const sl of order) {
      const r = slots[sl];
      if (!r || !r.pick) continue;
      const lab = ABX.sourceText(r.pick.src);
      if (!groups.has(lab)) groups.set(lab, []);
      groups.get(lab).push(r.pick);
    }
    const gl = [...groups.entries()].sort((x, y) => y[1].length - x[1].length);
    html += `<details class="abtoget"><summary>${L('toGet')} (${[...groups.values()].reduce((n, g) => n + g.length, 0)})</summary>` +
      gl.map(([lab, its]) => `<div class="abgrp"><b>${esc(lab)}</b> <small>(${its.length})</small>` +
        its.map(p => `<label class="abown"><input type="checkbox" data-own="${p.id}"${have[p.id] ? ' checked' : ''}> <a class="${qcls(p.q)}" data-wh="item:${p.id}" href="${dbHref(p.src, p.id)}">${esc(p.name)}</a></label>`).join('') + '</div>').join('') + '</details>';
    html += `<details class="abtoget"><summary>${L('share')}</summary><textarea class="abcode" readonly rows="3" onclick="this.select()">${esc(ABX.shareCode(entry))}</textarea></details>`;
    if (entry.skipped) html += `<p class="sub">${L('noteSkipped').replace('%d', entry.skipped)}</p>`;
    html += `<p class="sub" style="margin-bottom:0">${L('sources')}</p></div>`;
    out.innerHTML = html;
    out.querySelectorAll('input[data-own]').forEach(cb => cb.onchange = () => {
      let h = {}; try { h = JSON.parse(lsGet('abHave', '{}')); } catch (_) {}
      if (cb.checked) h[cb.dataset.own] = 1; else delete h[cb.dataset.own];
      lsSet('abHave', JSON.stringify(h));
      cb.parentNode.classList.toggle('done', cb.checked);
    });
    out.querySelectorAll('input[data-own]:checked').forEach(cb => cb.parentNode.classList.add('done'));
    fillIcons(out);
  }
  async function fillIcons(root) {
    const imgs = [...root.querySelectorAll('img[data-ico]')];
    await ABX.pool(imgs, 4, async img => {
      const id = +img.dataset.ico;
      const m = await blizz(`/data/wow/media/item/${id}`).catch(() => null);
      const u = mediaIcon(m); if (u) img.src = u;
    });
  }

  function histMenu(btn) {
    const l = ABX.hist();
    const box = q('abhist');
    if (box.innerHTML) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="card">' + (l.length ? l.map((e, i) => `<a class="hrow" data-h="${i}">${esc(ABX.cname(e.cls))} · ${esc(L(ABX.CLASSES[e.cls].roles[e.role][1]))} · ${L('level')} ${e.level}${e.faction ? ' · ' + (e.faction === 'Horde' ? L('horde') : L('alli')) : ''} <small>${new Date(e.ts).toLocaleDateString()}</small></a>`).join('')
      + `<a class="hrow clr" data-h="clr">${L('histClear')}</a>` : `<span class="mut">${L('histEmpty')}</span>`) + '</div>';
    box.querySelectorAll('[data-h]').forEach(a => a.onclick = () => {
      if (a.dataset.h === 'clr') { lsSet(ABX.H_KEY, '[]'); box.innerHTML = ''; return; }
      const e = l[+a.dataset.h]; box.innerHTML = ''; applyEntry(e); renderResult(e);
    });
  }
  let controls;
  function applyEntry(e) {
    if (e.opts) { q('abo-rep').checked = e.opts.rep !== false; q('abo-pvp').checked = e.opts.pvp !== false; q('abo-craft').checked = e.opts.craft !== false; q('abo-world').checked = e.opts.world !== false; q('abo-event').checked = e.opts.event !== false; lsSet('abOpts', JSON.stringify(e.opts)); }
    controls.cls.value = e.cls; fillRoles(); controls.role.value = e.role; controls.level.value = e.level; controls.fac.value = e.faction || '';
    lsSet('abLast', JSON.stringify({ cls: e.cls, role: e.role, level: e.level, faction: e.faction || '' }));
  }
  function fillRoles() {
    const c = ABX.CLASSES[controls.cls.value];
    controls.role.innerHTML = c.roles.map((r, i) => `<option value="${i}">${esc(L(r[1]))} (${esc(L(r[0]))})</option>`).join('');
  }

  window.abBuilderPage = async function () {
    if (!STANDALONE) { app.innerHTML = `<div class="card"><h1>${L('title')}</h1><p class="empty">${L('needCreds')}</p></div>`; return; }
    app.innerHTML = `<div class="card"><h1>${L('title')}</h1>
      <div class="row"><select id="abc">${ABX.CLASS_ORDER.map(k => `<option value="${k}">${esc(ABX.cname(k))}</option>`).join('')}</select>
      <select id="abr"></select></div>
      <div class="row"><input id="abl" type="number" inputmode="numeric" min="1" max="60" style="flex:0 0 110px" placeholder="${L('level')}">
      <select id="abf"><option value="">${L('faction')}: ${L('both')}</option><option value="Alliance">${L('alli')}</option><option value="Horde">${L('horde')}</option></select>
      <button id="abgo">${L('go')}</button></div>
      <div class="opts"><label><input type="checkbox" id="abo-rep"> ${L('increp')}</label><label><input type="checkbox" id="abo-pvp"> ${L('incpvp')}</label><label><input type="checkbox" id="abo-craft"> ${L('inccraft')}</label><label><input type="checkbox" id="abo-world"> ${L('incworld')}</label><label><input type="checkbox" id="abo-event"> ${L('incevent')}</label>
      <label><input type="checkbox" id="abo-dark"> ${L('dark')}</label></div>
      <div class="row"><button id="abhi" class="sec">${L('hist')}</button><a class="btnlink" href="#/db">${L('db')}</a></div>
      <div class="row"><input id="abimp" type="text" placeholder="${L('impPh')}"><button id="abimpgo" class="sec">${L('imp')}</button></div>
      <div id="abhist"></div><p class="sub" id="abpre" style="margin:8px 0 0"></p></div><div id="bout"></div>`;
    controls = { cls: q('abc'), role: q('abr'), level: q('abl'), fac: q('abf') };
    const optsNow = () => ({ rep: q('abo-rep').checked, pvp: q('abo-pvp').checked, craft: q('abo-craft').checked, world: q('abo-world').checked, event: q('abo-event').checked });
    let o0 = {}; try { o0 = JSON.parse(lsGet('abOpts', '{}')); } catch (_) {}
    q('abo-rep').checked = o0.rep !== false; q('abo-pvp').checked = o0.pvp !== false; q('abo-craft').checked = o0.craft !== false; q('abo-world').checked = o0.world !== false; q('abo-event').checked = o0.event !== false;
    for (const k of ['rep', 'pvp', 'craft', 'world', 'event']) q('abo-' + k).onchange = () => lsSet('abOpts', JSON.stringify(optsNow()));
    q('abo-dark').checked = lsGet('abDark', '') === '1';
    q('abo-dark').onchange = e => { lsSet('abDark', e.target.checked ? '1' : '0'); document.body.classList.toggle('opaque', e.target.checked); };
    let last = {}; try { last = JSON.parse(lsGet('abLast', '{}')); } catch (_) {}
    controls.cls.value = ABX.CLASSES[last.cls] ? last.cls : 'WARRIOR'; fillRoles();
    controls.role.value = last.role != null && ABX.CLASSES[controls.cls.value].roles[last.role] ? last.role : 0;
    controls.level.value = last.level || 60; controls.fac.value = last.faction || '';
    controls.cls.onchange = fillRoles;
    q('abhi').onclick = () => histMenu();
    q('abimpgo').onclick = async () => {
      const e = await ABX.importCode(q('abimp').value);
      if (!e) { alert(L('badCode')); return; }
      applyEntry(e); renderResult(e); q('abimp').value = '';
    };
    // ripristino istantaneo dell'ultima build salvata
    const h = ABX.hist(); const key = [controls.cls.value, controls.role.value, +controls.level.value, controls.fac.value, ABX.optKey(optsNow())].join('|');
    const e0 = h.find(e => e.key === key) || h[0];
    if (e0) { if (!h.find(e => e.key === key)) applyEntry(e0); renderResult(e0); }
    const y = +sessionStorage.getItem('bScroll') || 0; sessionStorage.removeItem('bScroll');
    if (y) requestAnimationFrame(() => scrollTo(0, y));
    const spinner = () => `<div class="spin"></div><p class="empty" id="abst">${L('loading').replace('%d', '…')}</p><p class="sub" style="text-align:center">${L('wait')}</p>`;
    const cur = ABX.jobs.current;
    if (cur && !cur.finished) { applyJob(cur); attach2(cur); }
    q('abgo').onclick = () => {
      const cls = controls.cls.value, role = +controls.role.value, level = Math.min(60, Math.max(1, +controls.level.value || 60)), faction = controls.fac.value;
      lsSet('abLast', JSON.stringify({ cls, role, level, faction }));
      attach2(ABX.startBuild(cls, role, level, faction, optsNow()));
    };
    function applyJob(j) { if (j.opts) { q('abo-rep').checked = j.opts.rep !== false; q('abo-pvp').checked = j.opts.pvp !== false; q('abo-craft').checked = j.opts.craft !== false; q('abo-world').checked = j.opts.world !== false; q('abo-event').checked = j.opts.event !== false; } controls.cls.value = j.token; fillRoles(); controls.role.value = j.roleIdx; controls.level.value = j.level; controls.fac.value = j.faction || ''; }
    function attach2(job) {
      const out = q('bout'); out.innerHTML = spinner();
      const upd = j => { const s = q('abst'); if (s && j.total) s.textContent = L('loading').replace('%d', Math.max(0, j.total - j.done)); };
      job.onProgress = upd; upd(job);
      job.promise.then(() => {
        if (q('bout') === out) { job.onProgress = null; renderResult(job.entry); }
      }, e => { if (q('bout') === out && e.message !== 'cancelled') out.innerHTML = `<div class="card err">${esc(e.message)}</div>`; });
    }
    // stato del precaricamento in background
    const pre = ABX.preload;
    const showPre = p => { const el = q('abpre'); if (!el) { if (pre.onProgress === showPre) pre.onProgress = null; return; }
      el.textContent = p.state === 'done' ? L('preReady').replace('%d', p.total) : L('preLoad').replace('%d', p.loaded).replace('%d', p.total); };
    pre.onProgress = showPre; showPre(pre);
  };

  // ------------------------------------------------------------ Database
  const CATS = [['dungeon', 'dungeon'], ['quests', 'quests'], ['faction', 'factionCat'], ['craft', 'craft'], ['pvp', 'pvp'], ['coll', 'coll']];
  const pageList = cat => AB_PAGES.map((p, i) => [p, i]).filter(([p]) => p.k === cat)
    .sort((a, b) => (cat === 'dungeon' && (a[0].l[1] || 0) !== (b[0].l[1] || 0)) ? (a[0].l[1] || 0) - (b[0].l[1] || 0) : a[0].n.localeCompare(b[0].n));
  window.abDbPage = async function (param) {
    let [pi, gi, item] = String(param || '').split('.').map(x => x === '' || x == null ? null : +x);
    if (pi == null || !AB_PAGES[pi]) { pi = AB_PAGES.findIndex(p => p.k === 'dungeon'); gi = null; item = null; }
    const p = AB_PAGES[pi];
    const lv = p.l[1] ? ` (lv ${p.l[1]}-${p.l[2] || p.l[1]})` : '';
    const tag = (p.k === 'dungeon' || p.k === 'quests') ? (p.s === 'dm' ? ' [DM]' : ' [AL]') : '';
    const hasTarget = gi != null;
    const gsel = gi != null ? gi : 0;
    app.innerHTML = `<div class="bar"><a class="backlink" href="javascript:history.back()">← ${L('back')}</a></div>
      <div id="dbtop"></div>
      <div class="card"><h1>${L('db')}</h1>
      <div class="chips">${CATS.map(([c, lab]) => `<a class="chip${c === p.k ? ' on' : ''}" href="#/db/${pageList(c)[0][1]}">${esc(L(lab))}</a>`).join('')}</div>
      <div class="row"><select id="dbp" style="flex:1 1 100%">${pageList(p.k).map(([x, i]) => `<option value="${i}"${i === pi ? ' selected' : ''}>${esc((x.l[1] ? x.l[1] + '-' + (x.l[2] || '?') + ' ' : '') + x.n + ((x.k === 'dungeon' || x.k === 'quests') ? (x.s === 'dm' ? ' [DM]' : ' [AL]') : ''))}</option>`).join('')}</select></div>
      <h3>${esc(p.n)}${lv}${tag}</h3>
      <input id="dbf" placeholder="${L('filter')}" style="width:100%;margin-bottom:8px">
      <div id="dbg" class="grps">${p.g.map((g, i) => {
        const lab = (g.k === 'q' && g.m ? `[${g.m}] ` : '') + g.n + (g.k === 'q' && g.f ? ` (${g.f[0]})` : '');
        return `<a class="grp${g.f === 'Horde' ? ' h' : g.f === 'Alliance' ? ' a' : ''}${i === gsel ? ' sel' : ''}" id="g${i}" data-i="${i}" href="#/db/${pi}.${i}">${esc(lab)}</a>`;
      }).join('')}</div></div>
      <div class="card" id="dbi"></div>`;
    q('dbp').onchange = e => { location.hash = '#/db/' + e.target.value; };
    q('dbf').oninput = e => { const v = e.target.value.toLowerCase(); document.querySelectorAll('#dbg .grp').forEach(a => { a.style.display = !v || a.textContent.toLowerCase().includes(v) || a.classList.contains('sel') ? '' : 'none'; }); };
    const g = p.g[gsel];
    if (g) {
      q('dbi').innerHTML = `<h3 style="margin-top:0">${esc(g.n)}</h3><div id="dbitems">${g.i.map(id => `<div class="it${id === item ? ' hit' : ''}"><img class="abi" data-ico="${id}" alt="" width="28" height="28"><a data-wh="item:${id}" href="#/item/${id}" id="it${id}">item ${id}</a></div>`).join('')}</div>`;
      fillIcons(q('dbitems'));
      ABX.pool(g.i, 6, async id => {
        const info = await ABX.getInfo(id).catch(() => null);
        const a = q('it' + id); if (a && info) { a.textContent = info.n; a.className = qcls(info.q); }
      });
    }
    if (item) {   // statistiche dell'oggetto cliccato: in testa alla pagina
      api('item/' + item).then(d => {
        const top = q('dbtop'); if (!top) return;
        top.innerHTML = `<div class="card"><div class="head">${d.icon ? `<img src="${d.icon}" alt="">` : ''}<div><h2 class="${qcls(d.quality?.type)}" style="margin:0">${esc(d.name)}</h2>
          <div class="badges"><span class="badge">ilvl ${d.level}</span><span class="badge">${d.required_level ? 'lv ' + d.required_level : ''}</span></div></div></div>${Tip.html('item', d)}
          <div class="row"><a href="#/item/${d.id}"><button type="button">${L('openItem')}</button></a><a data-ext href="${whUrl('item', d.id)}"><button type="button" class="sec">WH</button></a></div></div>`;
      }).catch(() => {});
    }
    if (hasTarget) {
      const row = q('g' + gsel);
      if (row) { row.scrollIntoView({ block: 'center' }); row.classList.add('blink'); setTimeout(() => row.classList.remove('blink'), 10000); }
    }
  };

  // Il precaricamento parte da solo all'avvio dell'app (e quando torna in primo piano), senza aspettare "Genera"
  const kick = () => { if (!STANDALONE) return; let last = null; try { last = JSON.parse(localStorage.getItem('abLast') || 'null'); } catch (_) {} ABX.preload.start(last); };
  setTimeout(kick, 1500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

  // sfondo scuro opaco (opzione)
  try { if (localStorage.getItem('abDark') === '1') document.body.classList.add('opaque'); } catch (_) {}
})();
