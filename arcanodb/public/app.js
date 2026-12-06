const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const routes = {
  '': home, item: itemPage, spell: spellPage, quest: questPage, npc: npcPage, compare: comparePage, builder: builderPage, settings: settingsPage
};
async function route() {
  const [, kind = '', id] = location.hash.split('/');
  app.innerHTML = '<div class="spin"></div>';
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.dataset.nav === (kind === 'item' || kind === 'spell' || kind === 'quest' || kind === 'npc' ? '' : kind)));
  scrollTo(0, 0);
  try { await (routes[kind] || home)(id); }
  catch (e) { app.innerHTML = `<div class="card err">${esc(e.message)}</div>`; }
}
addEventListener('hashchange', route); route();

// ---------- Home / ricerca ----------
function home() {
  app.innerHTML = `
  <div class="card hero"><h1>Arcano<span>DB</span></h1>
    <p class="sub">Il tuo database personale di World of Warcraft</p>
    <form class="row" id="f" style="justify-content:center"><select id="t"><option value="item">Oggetti</option><option value="spell">Incantesimi</option></select>
    <input id="q" placeholder="Cerca per nome…" enterkeyhint="search"><button>Cerca</button></form></div>
  <div class="tiles">
    <a class="tile" href="#/builder"><i>⚔️</i><b>Builder</b><small>Oggetti consigliati per classe e livello</small></a>
    <a class="tile" href="#/compare"><i>⚖️</i><b>Confronta</b><small>Due oggetti a confronto</small></a>
  </div>
  <div id="out"></div>
  <div class="card"><h3 style="margin-top:0">Apri per ID</h3>
    <form class="row" id="g"><select id="gt"><option value="item">Oggetto</option><option value="spell">Incantesimo</option><option value="quest">Missione</option><option value="npc">PNG</option></select>
    <input id="gid" type="number" inputmode="numeric" placeholder="ID, es. 19019"><button>Apri</button></form></div>`;
  document.getElementById('g').onsubmit = e => { e.preventDefault(); if (gid.value) location.hash = `#/${gt.value}/${gid.value}`; };
  document.getElementById('f').onsubmit = async e => {
    e.preventDefault();
    const out = document.getElementById('out'); out.innerHTML = '<div class="spin"></div>';
    try {
      const { results } = await api(`search/${t.value}?q=${encodeURIComponent(q.value)}`);
      out.innerHTML = results.length ? `<div class="card res">${results.map(r =>
        `<a data-wh="${t.value}:${r.id}" href="#/${t.value}/${r.id}"><span class="q-${r.quality}">${esc(r.name)}</span><small>${r.level ? 'liv. ' + r.level + ' ' : ''}${esc(r.type || '')}</small></a>`
      ).join('')}</div>` : '<div class="card empty">Nessun risultato.</div>';
    } catch (err) { out.innerHTML = `<div class="card err">${esc(err.message)}</div>`; }
  };
}

// ---------- Pagine dettaglio ----------
async function itemPage(id) {
  const d = await api('item/' + id);
  app.innerHTML = `<div class="card"><div class="head">${d.icon ? `<img src="${d.icon}" alt="">` : ''}
    <div><h1 class="q-${d.quality?.type}">${esc(d.name)}</h1>
    <div class="badges"><span class="badge">ID ${d.id}</span><span class="badge">${esc(d.item_class?.name)} › ${esc(d.item_subclass?.name)}</span>
    <span class="badge">Livello oggetto ${d.level}</span><span class="badge">Richiede liv. ${d.required_level}</span></div></div></div></div>
    <div class="card">${Tip.html('item', d)}</div>
    <div class="card"><b>Prezzo di vendita:</b> ${fmtMoney(d.sell_price)}
    <div class="row"><a href="#/compare?a=${d.id}"><button type="button">Confronta con un altro</button></a></div></div>`;
}
async function spellPage(id) {
  const d = await api('spell/' + id);
  app.innerHTML = `<div class="card"><div class="head">${d.icon ? `<img src="${d.icon}" alt="">` : ''}<h1 class="gold">${esc(d.name)}</h1></div><p>${esc(d.description)}</p></div>`;
}
async function questPage(id) {
  if (!id) { app.innerHTML = '<div class="card"><p>Apri una missione dall\'ID: <code>#/quest/ID</code> (l\'API Blizzard non permette la ricerca per nome).</p></div>'; return; }
  const d = await api('quest/' + id);
  const rw = d.rewards || {};
  app.innerHTML = `<div class="card"><h1 class="gold">${esc(d.title)}</h1>
    <p class="mut">ID ${d.id} · Livello ${d.requirements?.min_character_level ?? '?'}${d.area ? ' · ' + esc(d.area.name) : ''}</p>
    <p>${esc(d.description)}</p></div>
    <div class="card"><h3>Ricompense</h3>
    ${(rw.items || []).map(i => `<div><a data-wh="item:${i.item.id}" href="#/item/${i.item.id}">${esc(i.item.name)}</a></div>`).join('')}
    ${rw.money ? `<div>Denaro: ${fmtMoney(rw.money)}</div>` : ''}${rw.experience ? `<div>Esperienza: ${rw.experience}</div>` : ''}</div>`;
}
async function npcPage(id) {
  const d = await api('npc/' + id);
  app.innerHTML = `<div class="card"><h1>${esc(d.name)}</h1><p class="mut">ID ${d.id} · ${esc(d.type?.name)} · ${esc(d.family?.name || '')}</p></div>`;
}
function fmtMoney(c = 0) { return `${Math.floor(c / 1e4)}<span class="gold">o</span> ${Math.floor(c / 100) % 100}<span class="mut">a</span> ${c % 100}<span style="color:#c87d4a">r</span>`; }

// ---------- Confronto oggetti con pesi delle statistiche ----------
async function comparePage() {
  const pre = new URLSearchParams(location.hash.split('?')[1] || '');
  app.innerHTML = `<div class="card"><h1>Confronta oggetti</h1>
    <div class="row"><input id="a" type="number" inputmode="numeric" placeholder="ID oggetto A" value="${pre.get('a') || ''}"><input id="b" type="number" inputmode="numeric" placeholder="ID oggetto B"></div>
    <h3>Pesi statistiche (opzionale)</h3>
    <p class="sub">Assegna un peso a ogni statistica per ottenere un punteggio (predefinito 1).</p>
    <div class="weights">${['STRENGTH', 'AGILITY', 'INTELLECT', 'STAMINA', 'CRIT_RATING', 'HASTE_RATING', 'MASTERY_RATING', 'VERSATILITY'].map(s =>
      `<label>${STAT_IT[s] || s}<input class="w" data-s="${s}" type="number" inputmode="decimal" step="0.1" value="1"></label>`).join('')}</div>
    <p><button id="go">Confronta</button></p></div><div id="cmp"></div>`;
  document.getElementById('go').onclick = async () => {
    const out = document.getElementById('cmp');
    try {
      const [A, B] = await Promise.all([api('item/' + a.value), api('item/' + b.value)]);
      const w = {}; document.querySelectorAll('.w').forEach(i => w[i.dataset.s] = +i.value);
      const stats = it => Object.fromEntries((it.preview_item?.stats || []).map(s => [s.type.type, s.value]));
      const sa = stats(A), sb = stats(B);
      const keys = [...new Set([...Object.keys(sa), ...Object.keys(sb)])];
      const score = s => Object.entries(s).reduce((t, [k, v]) => t + v * (w[k] ?? 1), 0);
      out.innerHTML = `<div class="card scroll"><table><tr><th></th><th><a data-wh="item:${A.id}" class="q-${A.quality.type}" href="#/item/${A.id}">${esc(A.name)}</a></th>
        <th><a data-wh="item:${B.id}" class="q-${B.quality.type}" href="#/item/${B.id}">${esc(B.name)}</a></th><th>Diff (B−A)</th></tr>
        <tr><td>Livello oggetto</td><td>${A.level}</td><td>${B.level}</td><td class="${B.level >= A.level ? 'up' : 'down'}">${B.level - A.level}</td></tr>
        ${keys.map(k => { const x = sa[k] || 0, y = sb[k] || 0, d = y - x;
          return `<tr><td>${STAT_IT[k] || k}</td><td>${x}</td><td>${y}</td><td class="${d >= 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}</td></tr>`; }).join('')}
        <tr><td><b>Punteggio</b></td><td><b>${score(sa).toFixed(1)}</b></td><td><b>${score(sb).toFixed(1)}</b></td>
        <td class="${score(sb) >= score(sa) ? 'up' : 'down'}"><b>${(score(sb) - score(sa)).toFixed(1)}</b></td></tr></table></div>`;
    } catch (e) { out.innerHTML = `<div class="card err">${esc(e.message)}</div>`; }
  };
}

// ---------- Builder: classe + livello -> oggetti consigliati per slot ----------
const STAT_IT = { STRENGTH: 'Forza', AGILITY: 'Agilità', INTELLECT: 'Intelletto', STAMINA: 'Tempra', CRIT_RATING: 'Critico',
  HASTE_RATING: 'Celerità', MASTERY_RATING: 'Maestria', VERSATILITY: 'Versatilità',
  SPIRIT: 'Spirito', ATTACK_POWER: 'Potenza d\'attacco', SPELL_POWER: 'Potere magico', HEALING_POWER: 'Potere curativo', MANA_REGENERATION: 'Rigenerazione mana' };
const RACES = { '': { label: 'Nessuna razza (tutti gli oggetti)' },
  SKY_H: { label: 'Skyborne Orda · Windshaper (Sciamano)', cls: 'SHAMAN', faction: 'HORDE' },
  SKY_A: { label: 'Skyborne Alleanza · High-Order Skyborne (Mago)', cls: 'MAGE', faction: 'ALLIANCE' } };
async function builderPage() {
  const classes = await api('classes');
  const maxLv = makeBuilder.maxLevel(PROFILE);
  const forever = GAME === 'forever';
  app.innerHTML = `<div class="card"><h1>Builder</h1>
    <p class="sub">${forever ? 'World of Warcraft: Forever · livello massimo 60. ' : ''}Scegli classe e livello: ti consiglio l'oggetto migliore per ogni slot.</p>
    ${forever ? `<div class="row"><select id="br" style="flex:1 1 100%">${Object.entries(RACES).map(([k, r]) => `<option value="${k}">${r.label}</option>`).join('')}</select></div>` : ''}
    <div class="row"><select id="bc">${classes.map(c => `<option value="${c.key}">${esc(c.name)}</option>`).join('')}</select>
    <input id="bl" type="number" inputmode="numeric" min="1" max="${maxLv}" value="${Math.min(maxLv, +localStorage.getItem('bl') || maxLv)}" style="flex:0 0 110px" placeholder="Livello">
    <select id="bp"></select><button id="bgo">Consiglia</button></div></div><div id="bout"></div>`;
  const fillPrimary = () => {
    const c = classes.find(x => x.key === bc.value);
    bp.innerHTML = c.primary.map(p => `<option value="${p}">Stat primaria: ${STAT_IT[p]}</option>`).join('');
  };
  bc.onchange = fillPrimary;
  bc.value = classes.some(c => c.key === localStorage.getItem('bc')) ? localStorage.getItem('bc') : classes[0].key; fillPrimary();
  if (window.br) br.onchange = () => { const r = RACES[br.value]; if (r.cls) { bc.value = r.cls; fillPrimary(); } bc.disabled = !!r.cls; };
  bgo.onclick = async () => {
    localStorage.setItem('bc', bc.value); localStorage.setItem('bl', bl.value);
    const faction = window.br ? (RACES[br.value].faction || '') : '';
    const out = document.getElementById('bout');
    out.innerHTML = '<div class="spin"></div><p class="empty">Cerco gli oggetti migliori… la prima volta può richiedere qualche decina di secondi.</p>';
    try {
      const r = await api(`builder?class=${bc.value}&level=${Math.min(maxLv, bl.value)}&primary=${bp.value}&faction=${faction}`);
      const found = r.slots.some(s => s.items.length);
      out.innerHTML = `<div class="card"><h3 style="margin-top:0">${esc(r.class)} · livello ${r.level}</h3><p class="sub">Stat primaria: ${STAT_IT[r.primary]}${r.faction ? ' · ' + (r.faction === 'HORDE' ? 'Orda' : 'Alleanza') : ''}</p>
        ${found ? '' : '<p class="empty">Nessun oggetto trovato. Controlla in ⚙ Impostazioni che la versione del gioco sia raggiungibile (pulsante "Prova connessione").</p>'}
        ${r.slots.map(s => `<div class="slot"><div class="lab">${esc(s.label)}</div><div class="its">${s.items.length ? s.items.map(i =>
          `<div class="it"><a data-wh="item:${i.id}" class="q-${i.quality}" href="#/item/${i.id}">${esc(i.name)}</a><small>ilvl ${i.level} · ${i.score}</small></div>`).join('') : '<span class="mut">Nessun oggetto trovato</span>'}</div></div>`).join('')}
        </div>`;
    } catch (e) { out.innerHTML = `<div class="card err">${esc(e.message)}</div>`; }
  };
}

// ---------- Impostazioni ----------
function settingsPage() {
  const v = k => esc(localStorage.getItem(k) || '');
  app.innerHTML = `<div class="card"><h1>Impostazioni</h1>
    <h3>Versione del gioco</h3>
    <div class="row"><select id="sgame" style="flex:1 1 100%">
      <option value="forever" ${GAME === 'forever' ? 'selected' : ''}>World of Warcraft: Forever</option>
      <option value="era" ${GAME === 'era' ? 'selected' : ''}>Classic Era</option>
      <option value="retail" ${GAME === 'retail' ? 'selected' : ''}>Retail (versione attuale)</option></select></div>
    <label class="f">Prefisso namespace API (avanzato)<input id="sns" autocomplete="off" autocapitalize="off" placeholder="${esc(NS_DEFAULT[GAME])}" value="${v('ns')}"></label>
    <p class="sub" style="margin-top:6px">Per Forever il namespace non è documentato: usa "Prova connessione" per vedere quali rispondono.</p>
    <h3>Credenziali Blizzard (senza PC)</h3>
    <p class="sub">Crea gratis un client su <b>develop.battle.net/access/clients</b>. Restano salvati solo su questo dispositivo.</p>
    <label class="f">Client ID<input id="sid" autocomplete="off" autocapitalize="off" value="${v('bid')}"></label>
    <label class="f">Client Secret<input id="ssec" type="password" autocomplete="off" autocapitalize="off" value="${v('bsecret')}"></label>
    <div class="row"><select id="sreg">${['eu', 'us', 'kr', 'tw'].map(r => `<option ${REGION === r ? 'selected' : ''}>${r}</option>`).join('')}</select>
    <input id="sloc" placeholder="Lingua (it_IT)" value="${esc(LOCALE)}"></div>
    <h3>Server ArcanoDB (opzionale)</h3>
    <div class="row"><input id="sb" value="${esc(API_BASE)}" placeholder="http://IP-DEL-PC:3000 (vuoto = standalone)"></div>
    <div class="row"><button id="ss">Salva</button><button id="st" type="button" style="background:var(--card2);color:var(--txt);border:1px solid var(--line)">Prova connessione</button></div>
    <div id="tout"></div></div>`;
  ss.onclick = () => {
    const set = (k, val) => val ? localStorage.setItem(k, val.trim()) : localStorage.removeItem(k);
    set('bid', sid.value); set('bsecret', ssec.value); set('region', sreg.value); set('locale', sloc.value); set('apiBase', sb.value);
    set('game', sgame.value); set('ns', sns.value);
    location.hash = '#/'; location.reload();
  };
  st.onclick = async () => {
    // usa le credenziali scritte nel form senza doverle salvare prima
    localStorage.setItem('bid', sid.value.trim()); localStorage.setItem('bsecret', ssec.value.trim());
    localStorage.setItem('region', sreg.value);
    tout.innerHTML = '<div class="spin"></div>';
    try {
      const res = await testNamespaces();
      tout.innerHTML = `<h3>Risultato</h3><div class="scroll"><table><tr><th>Namespace</th><th>Esito</th></tr>${res.map(r =>
        `<tr><td><code>${r.prefix}</code></td><td class="${r.ok ? 'up' : 'down'}">${r.ok ? '✓ risponde — ' + esc(r.name) : '✗ ' + r.status}</td></tr>`).join('')}</table></div>
        <p class="sub">Scrivi sopra, in "Prefisso namespace", quello con ✓ che corrisponde al gioco che vuoi, poi premi Salva.</p>`;
    } catch (e) { tout.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  };
}
