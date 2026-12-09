const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const statName = k => { const x = t('stat.' + k); return x === 'stat.' + k ? k : x; };

// Barra di navigazione e pulsante lingua
document.querySelectorAll('[data-i18n]').forEach(e => { e.textContent = t(e.dataset.i18n); });
const langBtn = document.getElementById('lang');
langBtn.textContent = '🌐 ' + LANG.toUpperCase();
langBtn.onclick = () => { localStorage.setItem('lang', LANG === 'it' ? 'en' : 'it'); location.reload(); };

const routes = { search: home, item: itemPage, spell: spellPage, quest: questPage, npc: npcPage, instance: instancePage, encounter: encounterPage, compare: comparePage, builder: abBuilderPage, db: abDbPage, settings: settingsPage };
async function route() {
  const [, kindRaw = '', id] = location.hash.split('/');
  const kind = kindRaw.split('?')[0] || 'builder';   // la pagina iniziale è il Builder
  app.innerHTML = '<div class="spin"></div>';
  if (!['item', 'spell', 'quest', 'npc', 'instance', 'encounter', 'builder', 'db'].includes(kind)) sessionStorage.removeItem('from');
  const navKey = ['builder', 'search', 'compare', 'settings'].includes(kind) ? kind : kind === 'db' ? 'builder' : (sessionStorage.getItem('from') === 'builder' ? 'builder' : 'search');
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.dataset.nav === navKey));
  scrollTo(0, 0);
  try { await (routes[kind] || abBuilderPage)(id); }
  catch (e) { app.innerHTML = `<div class="card err">${esc(e.message)}</div>`; }
}
// Un clic su un oggetto del builder ricorda da dove arrivi (e la posizione di scorrimento)
document.addEventListener('click', e => {
  const ext = e.target.closest('a[data-ext]');
  if (ext) { e.preventDefault(); openExternal(ext.href); return; }
  if (e.target.closest('.its a')) { sessionStorage.setItem('from', 'builder'); sessionStorage.setItem('bScroll', String(scrollY)); }
});
addEventListener('hashchange', route); route();

// Barra "indietro" (cronologia) + ritorno al builder generato
function backBar() {
  const fromB = sessionStorage.getItem('from') === 'builder' && (localStorage.getItem('abHist') || '[]') !== '[]';
  return `<div class="bar"><a class="backlink" href="javascript:history.back()">← ${t('back')}</a>${fromB ? `<a class="backlink" href="#/builder">↩ ${t('back.builder')}</a>` : ''}</div>`;
}
const whLink = (kind, id, label) => `<a class="wh" data-ext href="${whUrl(kind, id)}">${label || t('wh.open')}</a>`;

// ---------- Home / ricerca ----------
function home() {
  app.innerHTML = `
  <div class="card hero"><h1>Arcano<span>DB</span></h1>
    <p class="sub">${t('home.tagline')}</p>
    <form class="row" id="f" style="justify-content:center"><select id="t"><option value="item">${t('kind.items')}</option><option value="spell">${t('kind.spells')}</option></select>
    <input id="q" placeholder="${t('home.ph')}" enterkeyhint="search"><button>${t('home.search')}</button></form></div>
  <div class="tiles" style="grid-template-columns:1fr">
    <a class="tile" href="#/compare"><i>⚖️</i><b>${t('nav.compare')}</b><small>${t('home.tileC')}</small></a>
  </div>
  <div id="out"></div>
  <div class="card"><h3 style="margin-top:0">${t('home.byId')}</h3>
    <form class="row" id="g"><select id="gt"><option value="item">${t('kind.item')}</option><option value="spell">${t('kind.spell')}</option><option value="quest">${t('kind.quest')}</option><option value="npc">${t('kind.npc')}</option></select>
    <input id="gid" type="number" inputmode="numeric" placeholder="${t('home.idPh')}"><button>${t('home.open')}</button></form></div>`;
  document.getElementById('g').onsubmit = e => { e.preventDefault(); if (gid.value) location.hash = `#/${gt.value}/${gid.value}`; };
  document.getElementById('f').onsubmit = async e => {
    e.preventDefault();
    const out = document.getElementById('out'); out.innerHTML = '<div class="spin"></div>';
    try {
      const { results } = await api(`search/${document.getElementById('t').value}?q=${encodeURIComponent(q.value)}`);
      const kind = document.getElementById('t').value;
      out.innerHTML = results.length ? `<div class="card res">${results.map(r =>
        `<a data-wh="${kind}:${r.id}" href="#/${kind}/${r.id}"><span class="q-${r.quality}">${esc(r.name)}</span><small>${r.level ? t('lvl') + ' ' + r.level + ' ' : ''}${esc(r.type || '')}</small></a>`
      ).join('')}</div>` : `<div class="card empty">${t('home.none')}</div>`;
    } catch (err) { out.innerHTML = `<div class="card err">${esc(err.message)}</div>`; }
  };
}

// ---------- Pagine dettaglio ----------
async function itemPage(id) {
  const d = await api('item/' + id);
  const srcData = esc(JSON.stringify({ id: d.id, name: d.name, binding: d.preview_item?.binding?.type || '' }));
  app.innerHTML = `${backBar()}
    <div class="card"><div class="head">${d.icon ? `<img src="${d.icon}" alt="">` : ''}
    <div><h1 class="q-${d.quality?.type}">${esc(d.name)}</h1>
    <div class="badges"><span class="badge">ID ${d.id}</span><span class="badge">${esc(d.item_class?.name)} › ${esc(d.item_subclass?.name)}</span>
    <span class="badge">${t('item.ilvl')} ${d.level}</span><span class="badge">${t('item.req')} ${d.required_level}</span>${makeBuilder.repRequirement(d) ? `<span class="badge" style="color:var(--gold)">🔒 ${esc(makeBuilder.repRequirement(d))}</span>` : ''}</div>
    <div class="src" data-src="${srcData}" style="margin-top:8px">${esc(bindingHint(d.preview_item?.binding?.type))}</div></div></div></div>
    <div class="card">${Tip.html('item', d)}</div>
    <div class="card"><b>${t('item.sell')}:</b> ${fmtMoney(d.sell_price)}
    <div class="row"><a href="#/compare?a=${d.id}"><button type="button">${t('item.cmp')}</button></a>
    <a data-ext href="${whUrl('item', d.id)}"><button type="button" style="background:var(--card2);color:var(--txt);border:1px solid var(--line)">${t('wh.open')}</button></a></div></div>`;
  fillSources(app);
}
async function spellPage(id) {
  const d = await api('spell/' + id);
  app.innerHTML = `${backBar()}<div class="card"><div class="head">${d.icon ? `<img src="${d.icon}" alt="">` : ''}<h1 class="gold">${esc(d.name)}</h1></div><p>${esc(d.description)}</p>${whLink('spell', d.id)}</div>`;
}
async function questPage(id) {
  if (!id) { app.innerHTML = `<div class="card"><p>${t('quest.idOnly')}</p></div>`; return; }
  const d = await api('quest/' + id);
  const rw = d.rewards || {};
  app.innerHTML = `${backBar()}<div class="card"><h1 class="gold">${esc(d.title)}</h1>
    <p class="mut">ID ${d.id} · ${t('quest.level')} ${d.requirements?.min_character_level ?? '?'}${d.area ? ' · ' + esc(d.area.name) : ''}</p>
    <p>${esc(d.description)}</p>${whLink('quest', d.id)}</div>
    <div class="card"><h3 style="margin-top:0">${t('quest.rewards')}</h3>
    ${(rw.items || []).map(i => `<div><a data-wh="item:${i.item.id}" href="#/item/${i.item.id}">${esc(i.item.name)}</a></div>`).join('')}
    ${rw.money ? `<div>${t('quest.money')}: ${fmtMoney(rw.money)}</div>` : ''}${rw.experience ? `<div>${t('quest.xp')}: ${rw.experience}</div>` : ''}</div>`;
}
async function npcPage(id) {
  const d = await api('npc/' + id);
  app.innerHTML = `${backBar()}<div class="card"><h1>${esc(d.name)}</h1><p class="mut">ID ${d.id} · ${esc(d.type?.name)} · ${esc(d.family?.name || '')}</p>${whLink('npc', d.id)}</div>`;
}
// Dungeon / Raid (Journal, solo Retail)
async function instancePage(id) {
  const d = await api('instance/' + id);
  app.innerHTML = `${backBar()}<div class="card"><h1 class="gold">${esc(d.name)}</h1>
    ${d.description ? `<p>${esc(d.description)}</p>` : ''}<p><a class="wh" data-ext href="${whSearch(d.name)}">${t('wh.search')}</a></p></div>
    <div class="card"><h3 style="margin-top:0">${t('inst.enc')}</h3>${(d.encounters || []).length ?
      `<ul class="plain">${d.encounters.map(e => `<li><a href="#/encounter/${e.id}">${esc(e.name)}</a></li>`).join('')}</ul>` : `<p class="mut">${t('inst.none')}</p>`}</div>`;
}
// Boss / incontro: NPC coinvolti e bottino
async function encounterPage(id) {
  const d = await api('encounter/' + id);
  app.innerHTML = `${backBar()}<div class="card"><h1 class="gold">${esc(d.name)}</h1>
    ${d.instance ? `<p class="mut">${t('enc.in')} <a href="#/instance/${d.instance.id}">${esc(d.instance.name)}</a></p>` : ''}
    ${d.description ? `<p>${esc(d.description)}</p>` : ''}<p><a class="wh" data-ext href="${whSearch(d.name)}">${t('wh.search')}</a></p></div>
    ${(d.creatures || []).length ? `<div class="card"><h3 style="margin-top:0">${t('enc.creatures')}</h3><ul class="plain">${d.creatures.map(c => `<li class="src2"><a href="#/npc/${c.id}">${esc(c.name)}</a><a class="wh" data-ext href="${whSearch(c.name)}">${t('wh.open')}</a></li>`).join('')}</ul></div>` : ''}
    ${(d.items || []).length ? `<div class="card"><h3 style="margin-top:0">${t('enc.loot')}</h3><ul class="plain">${d.items.map(i => `<li><a data-wh="item:${i.item.id}" href="#/item/${i.item.id}">${esc(i.item.name)}</a></li>`).join('')}</ul></div>` : ''}`;
}
function fmtMoney(c = 0) { return `${Math.floor(c / 1e4)}<span class="gold">${t('money.g')}</span> ${Math.floor(c / 100) % 100}<span class="mut">${t('money.s')}</span> ${c % 100}<span style="color:#c87d4a">${t('money.c')}</span>`; }

// ---------- Confronto oggetti con pesi delle statistiche ----------
async function comparePage() {
  const pre = new URLSearchParams(location.hash.split('?')[1] || '');
  const stats = PROFILE === 'classic'
    ? ['STRENGTH', 'AGILITY', 'INTELLECT', 'STAMINA', 'SPIRIT', 'ATTACK_POWER', 'SPELL_POWER']
    : ['STRENGTH', 'AGILITY', 'INTELLECT', 'STAMINA', 'CRIT_RATING', 'HASTE_RATING', 'MASTERY_RATING', 'VERSATILITY'];
  app.innerHTML = `<div class="card"><h1>${t('cmp.title')}</h1>
    <div class="row"><input id="a" type="number" inputmode="numeric" placeholder="${t('cmp.a')}" value="${esc(pre.get('a') || '')}"><input id="b" type="number" inputmode="numeric" placeholder="${t('cmp.b')}"></div>
    <h3>${t('cmp.weights')}</h3><p class="sub">${t('cmp.sub')}</p>
    <div class="weights">${stats.map(s => `<label>${statName(s)}<input class="w" data-s="${s}" type="number" inputmode="decimal" step="0.1" value="1"></label>`).join('')}</div>
    <p><button id="go">${t('cmp.go')}</button></p></div><div id="cmp"></div>`;
  document.getElementById('go').onclick = async () => {
    const out = document.getElementById('cmp'); out.innerHTML = '<div class="spin"></div>';
    try {
      const [A, B] = await Promise.all([api('item/' + a.value), api('item/' + b.value)]);
      const w = {}; document.querySelectorAll('.w').forEach(i => w[i.dataset.s] = +i.value);
      const statsOf = it => Object.fromEntries((it.preview_item?.stats || []).map(s => [s.type.type, s.value]));
      const sa = statsOf(A), sb = statsOf(B);
      const keys = [...new Set([...Object.keys(sa), ...Object.keys(sb)])];
      const score = s => Object.entries(s).reduce((tot, [k, v]) => tot + v * (w[k] ?? 1), 0);
      const link = it => `<a data-wh="item:${it.id}" class="q-${it.quality.type}" href="#/item/${it.id}">${esc(it.name)}</a>`;
      out.innerHTML = `<div class="card scroll"><table><tr><th></th><th>${link(A)}</th><th>${link(B)}</th><th>${t('cmp.diff')}</th></tr>
        <tr><td>${t('item.ilvl')}</td><td>${A.level}</td><td>${B.level}</td><td class="${B.level >= A.level ? 'up' : 'down'}">${B.level - A.level}</td></tr>
        ${keys.map(k => { const x = sa[k] || 0, y = sb[k] || 0, d = y - x;
          return `<tr><td>${statName(k)}</td><td>${x}</td><td>${y}</td><td class="${d >= 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}</td></tr>`; }).join('')}
        <tr><td><b>${t('cmp.score')}</b></td><td><b>${score(sa).toFixed(1)}</b></td><td><b>${score(sb).toFixed(1)}</b></td>
        <td class="${score(sb) >= score(sa) ? 'up' : 'down'}"><b>${(score(sb) - score(sa)).toFixed(1)}</b></td></tr></table></div>`;
    } catch (e) { out.innerHTML = `<div class="card err">${esc(e.message)}</div>`; }
  };
}

// ---------- Builder: classe + livello -> oggetti consigliati per slot ----------
const RACES = { '': { label: 'race.none' }, SKY_H: { label: 'race.skyH', cls: 'SHAMAN', faction: 'HORDE' }, SKY_A: { label: 'race.skyA', cls: 'MAGE', faction: 'ALLIANCE' } };
function itemRow(i) {
  const row = (x, extra = '') => `<div class="it"><a data-wh="item:${x.id}" class="q-${x.quality}" href="#/item/${x.id}">${esc(x.name)}</a><small>${x.approx ? '≈ ' : ''}ilvl ${x.level} · ${x.score}</small></div>
       <div class="src2"><div class="src" data-src="${esc(JSON.stringify({ id: x.id, name: x.name, binding: x.binding }))}">${esc(bindingHint(x.binding))}</div>
       <a class="wh" data-ext href="${whUrl('item', x.id)}">${t('wh.open')}</a></div>${extra}`;
  const alt = i.rep ? `<div class="rep"><div class="repl">🔒 ${t('rep.req')}: <b>${esc(i.rep)}</b></div>${i.alt
    ? `<div class="altl">↳ ${t('rep.alt')}</div>${row(i.alt)}` : `<div class="src">${t('rep.none')}</div>`}</div>` : '';
  return `<div class="itw">${row(i, alt)}</div>`;
}
function renderBuild(r) {
  const out = document.getElementById('bout');
  const found = r.slots.some(s => s.items.length), anyApprox = r.slots.some(s => s.items.some(i => i.approx));
  out.innerHTML = `<div class="card"><h3 style="margin-top:0">${t('class.' + r.class)} · ${t('b.lv')} ${r.level}</h3>
    <p class="sub">${t('b.primary')}: ${statName(r.primary)}${r.faction ? ' · ' + (r.faction === 'HORDE' ? t('b.horde') : t('b.alliance')) : ''}</p>
    ${found ? '' : `<p class="empty">${t('b.noItems')}</p>`}
    ${r.warning ? `<p class="sub">${t('b.warn')}: ${esc(r.warning)}</p>` : ''}
    ${r.slots.map(s => `<div class="slot"><div class="lab">${t('slot.' + s.key)}</div><div class="its">${s.items.length ? s.items.map(i => itemRow(i)).join('') : '<span class="mut">—</span>'}</div></div>`).join('')}
    ${anyApprox ? `<p class="sub" style="margin-bottom:0">${t('b.approx')}</p>` : ''}</div>`;
  fillSources(out);
}
async function builderPage() {
  const classes = await api('classes');
  const maxLv = makeBuilder.maxLevel(PROFILE);
  const forever = GAME === 'forever';
  let saved = null; try { saved = JSON.parse((localStorage.getItem('abHist') || '[]') !== '[]' || 'null'); } catch (_) {}
  if (saved && (saved.game !== GAME || !classes.some(c => c.key === saved.result?.class))) saved = null;
  app.innerHTML = `<div class="card"><h1>${t('b.title')}</h1>
    <p class="sub">${forever ? t('b.forever') : ''}${t('b.sub')}</p>
    ${forever ? `<div class="row"><select id="br" style="flex:1 1 100%">${Object.entries(RACES).map(([k, r]) => `<option value="${k}">${t(r.label)}</option>`).join('')}</select></div>` : ''}
    <div class="row"><select id="bc">${classes.map(c => `<option value="${c.key}">${t('class.' + c.key)}</option>`).join('')}</select>
    <input id="bl" type="number" inputmode="numeric" min="1" max="${maxLv}" value="${Math.min(maxLv, +localStorage.getItem('bl') || maxLv)}" style="flex:0 0 110px" placeholder="${t('b.level')}">
    <select id="bp"></select><button id="bgo">${t('b.go')}</button></div></div><div id="bout"></div>`;
  const fillPrimary = () => {
    const c = classes.find(x => x.key === bc.value);
    bp.innerHTML = c.primary.map(p => `<option value="${p}">${t('b.primary')}: ${statName(p)}</option>`).join('');
  };
  const applyRace = () => { const r = RACES[br.value]; if (r.cls) { bc.value = r.cls; fillPrimary(); } bc.disabled = !!r.cls; };
  bc.onchange = fillPrimary;
  bc.value = classes.some(c => c.key === localStorage.getItem('bc')) ? localStorage.getItem('bc') : classes[0].key; fillPrimary();
  if (window.br) br.onchange = applyRace;
  // ripristina l'ultimo builder generato (anche quando si torna da una scheda oggetto)
  if (saved) {
    if (window.br && RACES[saved.race]) { br.value = saved.race; applyRace(); } else bc.value = saved.result.class;
    fillPrimary(); bp.value = saved.result.primary; bl.value = saved.result.level;
    renderBuild(saved.result);
    const y = +sessionStorage.getItem('bScroll') || 0; sessionStorage.removeItem('bScroll');
    if (y) requestAnimationFrame(() => scrollTo(0, y));
  }
  bgo.onclick = async () => {
    localStorage.setItem('bc', bc.value); localStorage.setItem('bl', bl.value);
    const faction = window.br ? (RACES[br.value].faction || '') : '';
    const out = document.getElementById('bout');
    out.innerHTML = `<div class="spin"></div><p class="empty">${t('b.wait')}</p>`;
    try {
      const r = await api(`builder?class=${bc.value}&level=${Math.min(maxLv, bl.value)}&primary=${bp.value}&faction=${faction}`);
      try { localStorage.setItem('lastBuild', JSON.stringify({ game: GAME, race: window.br ? br.value : '', result: r })); } catch (_) {}
      renderBuild(r);
    } catch (e) { out.innerHTML = `<div class="card err">${esc(e.message)}</div>`; }
  };
}

// ---------- Impostazioni ----------
function settingsPage() {
  const v = k => esc(localStorage.getItem(k) || '');
  app.innerHTML = `<div class="card"><h1>${t('s.title')}</h1>
    <h3>${t('s.lang')}</h3>
    <div class="row"><select id="slang" style="flex:1 1 100%"><option value="it" ${LANG === 'it' ? 'selected' : ''}>Italiano</option><option value="en" ${LANG === 'en' ? 'selected' : ''}>English</option></select></div>
    <p class="sub" style="margin-top:6px">${t('s.langNote')}</p>
    <h3>${t('s.game')}</h3>
    <div class="row"><select id="sgame" style="flex:1 1 100%">
      <option value="forever" ${GAME === 'forever' ? 'selected' : ''}>World of Warcraft: Forever</option>
      <option value="era" ${GAME === 'era' ? 'selected' : ''}>Classic Era</option>
      <option value="retail" ${GAME === 'retail' ? 'selected' : ''}>${t('s.retail')}</option></select></div>
    <label class="f">${t('s.ns')}<input id="sns" autocomplete="off" autocapitalize="off" placeholder="${esc(NS_DEFAULT[GAME])}" value="${v('ns')}"></label>
    <p class="sub" style="margin-top:6px">${t('s.nsNote')}</p>
    <h3>${t('s.creds')}</h3>
    <p class="sub">${t('s.credsNote')}</p>
    <label class="f">Client ID<input id="sid" autocomplete="off" autocapitalize="off" value="${v('bid')}"></label>
    <label class="f">Client Secret<input id="ssec" type="password" autocomplete="off" autocapitalize="off" value="${v('bsecret')}"></label>
    <div class="row"><select id="sreg">${['eu', 'us', 'kr', 'tw'].map(r => `<option ${REGION === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
    <h3>${t('s.src')}</h3>
    <p class="sub">${t('s.srcNote')}</p>
    <div class="row"><button id="sj" type="button" ${PROFILE !== 'retail' || !STANDALONE ? 'disabled style="opacity:.5"' : ''}>${t('s.srcBuild')}</button></div>
    <div class="row"><button id="sq" type="button" ${!STANDALONE ? 'disabled style="opacity:.5"' : ''}>${t('s.questBuild')}</button></div>
    <p class="sub" id="qout"></p>
    <p class="sub" id="jout">${PROFILE !== 'retail' ? t('s.srcRetailOnly') : ''}</p>
    <h3>${t('s.server')}</h3>
    <div class="row"><input id="sb" value="${esc(API_BASE)}" placeholder="${t('s.serverPh')}"></div>
    <div class="row"><button id="ss">${t('s.save')}</button><button id="st" type="button" style="background:var(--card2);color:var(--txt);border:1px solid var(--line)">${t('s.test')}</button></div>
    <div id="tout"></div></div>`;
  ss.onclick = () => {
    const set = (k, val) => val ? localStorage.setItem(k, val.trim()) : localStorage.removeItem(k);
    set('bid', sid.value); set('bsecret', ssec.value); set('region', sreg.value); set('apiBase', sb.value);
    set('game', sgame.value); set('ns', sns.value); localStorage.setItem('lang', slang.value);
    location.hash = '#/'; location.reload();
  };
  sj.onclick = async () => {
    sj.disabled = true;
    try {
      const n = await buildJournalIndex((d, tot) => { jout.textContent = t('s.srcProg', d, tot); });
      jout.textContent = t('s.srcDone', n);
    } catch (e) { jout.textContent = e.message; sj.disabled = false; }
  };
  sq.onclick = async () => {
    sq.disabled = true;
    try {
      const n = await buildQuestIndex((d, tot) => { qout.textContent = t('s.srcProg', d, tot); });
      qout.textContent = t('s.srcDone', n);
    } catch (e) { qout.textContent = e.message; sq.disabled = false; }
  };
  st.onclick = async () => {
    localStorage.setItem('bid', sid.value.trim()); localStorage.setItem('bsecret', ssec.value.trim()); localStorage.setItem('region', sreg.value);
    tout.innerHTML = '<div class="spin"></div>';
    try {
      const res = await testNamespaces();
      tout.innerHTML = `<h3>${t('s.result')}</h3><div class="scroll"><table><tr><th>${t('s.ns2')}</th><th>${t('s.outcome')}</th></tr>${res.map(r =>
        `<tr><td><code>${r.prefix}</code></td><td class="${r.ok ? 'up' : 'down'}">${r.ok ? '✓ ' + t('s.responds') + ' — ' + esc(r.name) : '✗ ' + r.status}</td></tr>`).join('')}</table></div>
        <p class="sub">${t('s.pick')}</p>`;
    } catch (e) { tout.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  };
}
