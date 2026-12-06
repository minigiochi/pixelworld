const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const routes = {
  '': home, item: itemPage, spell: spellPage, quest: questPage, npc: npcPage, compare: comparePage, builder: builderPage, settings: settingsPage
};
async function route() {
  const [, kind = '', id] = location.hash.split('/');
  app.innerHTML = '<p class="mut">Caricamento…</p>';
  try { await (routes[kind] || home)(id); }
  catch (e) { app.innerHTML = `<div class="card err">${esc(e.message)}</div>`; }
}
addEventListener('hashchange', route); route();

// ---------- Home / ricerca ----------
function home() {
  app.innerHTML = `
  <div class="card"><h1>Cerca nel database</h1>
    <form class="row" id="f"><select id="t"><option value="item">Oggetti</option><option value="spell">Incantesimi</option></select>
    <input id="q" placeholder="Es. Frostmourne, Palla di fuoco…" autofocus><button>Cerca</button></form></div>
  <div class="card"><h3>Vai direttamente per ID</h3>
    <form class="row" id="g"><select id="gt"><option value="item">Oggetto</option><option value="spell">Incantesimo</option><option value="quest">Missione</option><option value="npc">PNG</option></select>
    <input id="gid" type="number" placeholder="ID (es. 19019)"><button>Apri</button></form></div>
  <div id="out"></div>`;
  document.getElementById('g').onsubmit = e => { e.preventDefault(); location.hash = `#/${gt.value}/${gid.value}`; };
  document.getElementById('f').onsubmit = async e => {
    e.preventDefault();
    const out = document.getElementById('out'); out.innerHTML = '<p class="mut">Ricerca…</p>';
    try {
      const { results } = await api(`search/${t.value}?q=${encodeURIComponent(q.value)}`);
      out.innerHTML = `<div class="card res">${results.map(r =>
        `<a data-wh="${t.value}:${r.id}" href="#/${t.value}/${r.id}"><span class="q-${r.quality}">${esc(r.name)}</span><small>${r.level ? 'liv. ' + r.level : ''} ${esc(r.type || '')}</small></a>`
      ).join('') || '<p class="mut">Nessun risultato.</p>'}</div>`;
    } catch (err) { out.innerHTML = `<div class="card err">${esc(err.message)}</div>`; }
  };
}

// ---------- Pagine dettaglio ----------
async function itemPage(id) {
  const d = await api('item/' + id);
  app.innerHTML = `<div class="card"><div class="head">${d.icon ? `<img src="${d.icon}">` : ''}
    <div><h1 class="q-${d.quality?.type}">${esc(d.name)}</h1>
    <span class="mut">ID ${d.id} · ${esc(d.item_class?.name)} › ${esc(d.item_subclass?.name)} · Livello oggetto ${d.level} · Richiede liv. ${d.required_level}</span></div></div></div>
    <div class="card">${Tip.html('item', d)}</div>
    <div class="card"><b>Prezzo di vendita:</b> ${fmtMoney(d.sell_price)} · <a href="#/compare?a=${d.id}">Confronta</a></div>`;
}
async function spellPage(id) {
  const d = await api('spell/' + id);
  app.innerHTML = `<div class="card"><div class="head">${d.icon ? `<img src="${d.icon}">` : ''}<h1 class="gold">${esc(d.name)}</h1></div><p>${esc(d.description)}</p></div>`;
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
    <div class="row"><input id="a" type="number" placeholder="ID oggetto A" value="${pre.get('a') || ''}"><input id="b" type="number" placeholder="ID oggetto B"></div>
    <h3>Pesi statistiche (opzionale)</h3>
    <p class="mut">Assegna un valore a ogni statistica per ottenere un punteggio. Predefinito: 1 per tutte.</p>
    <div class="row">${['STRENGTH', 'AGILITY', 'INTELLECT', 'STAMINA', 'CRIT_RATING', 'HASTE_RATING', 'MASTERY_RATING', 'VERSATILITY'].map(s =>
      `<label class="mut">${s}<br><input class="w" data-s="${s}" type="number" step="0.1" value="1" style="width:100px"></label>`).join('')}</div>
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
      out.innerHTML = `<div class="card"><table><tr><th></th><th><a data-wh="item:${A.id}" class="q-${A.quality.type}" href="#/item/${A.id}">${esc(A.name)}</a></th>
        <th><a data-wh="item:${B.id}" class="q-${B.quality.type}" href="#/item/${B.id}">${esc(B.name)}</a></th><th>Diff (B−A)</th></tr>
        <tr><td>Livello oggetto</td><td>${A.level}</td><td>${B.level}</td><td class="${B.level >= A.level ? 'up' : 'down'}">${B.level - A.level}</td></tr>
        ${keys.map(k => { const x = sa[k] || 0, y = sb[k] || 0, d = y - x;
          return `<tr><td>${k}</td><td>${x}</td><td>${y}</td><td class="${d >= 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}</td></tr>`; }).join('')}
        <tr><td><b>Punteggio</b></td><td><b>${score(sa).toFixed(1)}</b></td><td><b>${score(sb).toFixed(1)}</b></td>
        <td class="${score(sb) >= score(sa) ? 'up' : 'down'}"><b>${(score(sb) - score(sa)).toFixed(1)}</b></td></tr></table></div>`;
    } catch (e) { out.innerHTML = `<div class="card err">${esc(e.message)}</div>`; }
  };
}

// ---------- Builder: classe + livello -> oggetti consigliati per slot ----------
const STAT_IT = { STRENGTH: 'Forza', AGILITY: 'Agilità', INTELLECT: 'Intelletto', STAMINA: 'Tempra', CRIT_RATING: 'Critico',
  HASTE_RATING: 'Celerità', MASTERY_RATING: 'Maestria', VERSATILITY: 'Versatilità' };
async function builderPage() {
  const classes = await api('classes');
  app.innerHTML = `<div class="card"><h1>Builder</h1>
    <p class="mut">Scegli classe e livello: ti consiglio l'oggetto migliore per ogni slot.</p>
    <div class="row"><select id="bc">${classes.map(c => `<option value="${c.key}">${esc(c.name)}</option>`).join('')}</select>
    <input id="bl" type="number" min="1" max="100" value="${localStorage.getItem('bl') || 80}" style="max-width:110px" placeholder="Livello">
    <select id="bp"></select><button id="bgo">Consiglia</button></div></div><div id="bout"></div>`;
  const fillPrimary = () => {
    const c = classes.find(x => x.key === bc.value);
    bp.innerHTML = c.primary.map(p => `<option value="${p}">Stat primaria: ${STAT_IT[p]}</option>`).join('');
  };
  bc.onchange = fillPrimary; fillPrimary();
  bc.value = localStorage.getItem('bc') || classes[0].key; fillPrimary();
  bgo.onclick = async () => {
    localStorage.setItem('bc', bc.value); localStorage.setItem('bl', bl.value);
    const out = document.getElementById('bout');
    out.innerHTML = '<p class="mut">Calcolo… la prima volta può richiedere qualche decina di secondi (poi è in cache).</p>';
    try {
      const r = await api(`builder?class=${bc.value}&level=${bl.value}&primary=${bp.value}`);
      out.innerHTML = `<div class="card"><h3>${esc(r.class)} · livello ${r.level} · ${STAT_IT[r.primary]}</h3><table>
        ${r.slots.map(s => `<tr><td class="mut" style="width:120px">${esc(s.label)}</td><td>${s.items.length ? s.items.map(i =>
          `<div><a data-wh="item:${i.id}" class="q-${i.quality}" href="#/item/${i.id}">${esc(i.name)}</a>
           <small class="mut"> ilvl ${i.level} · punteggio ${i.score}</small></div>`).join('') : '<span class="mut">Nessun oggetto trovato</span>'}</td></tr>`).join('')}
        </table></div>`;
    } catch (e) { out.innerHTML = `<div class="card err">${esc(e.message)}</div>`; }
  };
}

// ---------- Impostazioni ----------
function settingsPage() {
  const v = k => esc(localStorage.getItem(k) || '');
  app.innerHTML = `<div class="card"><h1>Impostazioni</h1>
    <h3>Modalità standalone (senza PC)</h3>
    <p class="mut">Crea gratis un client su <b>develop.battle.net/access/clients</b> e incolla qui Client ID e Secret.
    Restano salvati solo su questo dispositivo.</p>
    <div class="row"><input id="sid" placeholder="Client ID" value="${v('bid')}"></div>
    <div class="row" style="margin-top:8px"><input id="ssec" type="password" placeholder="Client Secret" value="${v('bsecret')}"></div>
    <div class="row" style="margin-top:8px"><select id="sreg">${['eu', 'us', 'kr', 'tw'].map(r => `<option ${REGION === r ? 'selected' : ''}>${r}</option>`).join('')}</select>
    <input id="sloc" placeholder="Lingua (it_IT)" value="${esc(LOCALE)}"></div>
    <h3>Oppure usa un server ArcanoDB (opzionale)</h3>
    <div class="row"><input id="sb" value="${esc(API_BASE)}" placeholder="http://IP-DEL-PC:3000 (lascia vuoto per standalone)"></div>
    <p><button id="ss">Salva</button></p></div>`;
  ss.onclick = () => {
    const set = (k, val) => val ? localStorage.setItem(k, val.trim()) : localStorage.removeItem(k);
    set('bid', sid.value); set('bsecret', ssec.value); set('region', sreg.value); set('locale', sloc.value); set('apiBase', sb.value);
    location.hash = '#/'; location.reload();
  };
}
