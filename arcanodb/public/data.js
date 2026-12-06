// Livello dati. Tre modalità:
//  1) Standalone (APK / browser): chiama direttamente le API Blizzard con le credenziali salvate sul dispositivo
//  2) Server: se in Impostazioni è indicato l'indirizzo di un server ArcanoDB
//  3) Same-origin: se la pagina è servita da `npm start`
const LS = k => { try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } };
const API_BASE = LS('apiBase').replace(/\/$/, '');
const REGION = LS('region') || 'eu';
const LOCALE = 'en_US'; // i nomi degli oggetti restano sempre in inglese (originali)
// Versione del gioco: 'forever' | 'era' | 'retail'. Il prefisso namespace è modificabile (Impostazioni).
const GAME = LS('game') || 'forever';
const NS_DEFAULT = { forever: 'static-forever', era: 'static-classic1x', retail: 'static' };
const NS_PREFIX = LS('ns') || NS_DEFAULT[GAME] || 'static';
const PROFILE = GAME === 'retail' ? 'retail' : 'classic';
const STANDALONE = !API_BASE && !!(LS('bid') && LS('bsecret'));

// ---- cache persistente (IndexedDB, con ripiego in memoria) ----
const cache = (() => {
  const mem = new Map();
  if (typeof indexedDB === 'undefined') return { get: async k => mem.get(k), set: async (k, v) => { mem.set(k, v); } };
  const db = new Promise((ok, ko) => {
    const r = indexedDB.open('arcanodb', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('c');
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
  });
  return {
    get: async k => { try { const d = await db; return await new Promise(res => { const q = d.transaction('c').objectStore('c').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); }); } catch (_) { return undefined; } },
    set: async (k, v) => { try { const d = await db; d.transaction('c', 'readwrite').objectStore('c').put(v, k); } catch (_) {} }
  };
})();

// ---- accesso diretto alle API Blizzard ----
let _tok = null, _tokExp = 0;
async function getToken() {
  if (_tok && Date.now() < _tokExp) return _tok;
  const r = await fetch('https://oauth.battle.net/token', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + btoa(LS('bid') + ':' + LS('bsecret')), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials'
  });
  if (!r.ok) throw new Error(t('err.badCreds'));
  const j = await r.json();
  _tok = j.access_token; _tokExp = Date.now() + (j.expires_in - 300) * 1000;
  return _tok;
}
async function blizz(endpoint, params = {}, { cache: useCache = true } = {}) {
  const qs = new URLSearchParams({ namespace: `${NS_PREFIX}-${REGION}`, locale: LOCALE, ...params });
  const url = `https://${REGION}.api.blizzard.com${endpoint}?${qs}`;
  if (useCache) { const hit = await cache.get(url); if (hit && Date.now() - hit.t < 30 * 864e5) return hit.d; }
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + (await getToken()) } });
  if (!r.ok) throw new Error(r.status === 404 ? t('err.notFound') : t('err.api') + ' (' + r.status + ')');
  const d = await r.json();
  if (useCache) await cache.set(url, { t: Date.now(), d });
  return d;
}
const mediaIcon = m => m?.assets?.find(a => a.key === 'icon')?.value || null;
const _build = (typeof makeBuilder !== 'undefined') ? makeBuilder(blizz, LOCALE, PROFILE) : null;

async function localApi(path) {
  const [p, qstr = ''] = path.split('?'); const q = new URLSearchParams(qstr);
  const [kind, id] = p.split('/');
  if (kind === 'item' || kind === 'spell') {
    const [d, m] = await Promise.all([blizz(`/data/wow/${kind}/${+id}`), blizz(`/data/wow/media/${kind}/${+id}`).catch(() => null)]);
    return { ...d, icon: mediaIcon(m) };
  }
  if (kind === 'instance') return blizz(`/data/wow/journal-instance/${+id}`);
  if (kind === 'encounter') return blizz(`/data/wow/journal-encounter/${+id}`);
  if (kind === 'quest') return blizz(`/data/wow/quest/${+id}`);
  if (kind === 'npc') return blizz(`/data/wow/creature/${+id}`);
  if (kind === 'classes') return makeBuilder.classesFor(PROFILE);
  if (kind === 'builder') return _build({ cls: q.get('class'), level: q.get('level'), primary: q.get('primary'), faction: q.get('faction') || '' });
  if (kind === 'search') {
    const name = (q.get('q') || '').trim(); if (!name) return { results: [] };
    const data = await blizz(`/data/wow/search/${id}`, { [`name.${LOCALE}`]: name, orderby: 'id', _pageSize: 40 }, { cache: false });
    return { results: data.results.map(r => ({ id: r.data.id, name: r.data.name[LOCALE] || Object.values(r.data.name)[0],
      level: r.data.level, quality: r.data.quality?.type, type: r.data.item_class?.name?.[LOCALE] })) };
  }
  throw new Error(t('err.req'));
}

// ---- entrata unica usata da tutta l'interfaccia ----
async function api(path) {
  if (STANDALONE) return localApi(path);
  const isNative = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  if (!API_BASE && isNative) throw new Error(t('err.creds'));
  const r = await fetch(API_BASE + '/api/' + path); const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j;
}

// Prova quali namespace rispondono per un oggetto noto (Thunderfury, ID 19019). Serve a trovare quello di Forever.
async function testNamespaces() {
  const out = [];
  for (const p of ['static-forever', 'static-classic1x', 'static-classic', 'static']) {
    const url = `https://${REGION}.api.blizzard.com/data/wow/item/19019?namespace=${p}-${REGION}&locale=${LOCALE}`;
    try {
      const r = await fetch(url, { headers: { Authorization: 'Bearer ' + (await getToken()) } });
      const j = r.ok ? await r.json() : null;
      out.push({ prefix: p, ok: r.ok, status: r.status, name: j?.name || '' });
    } catch (e) { out.push({ prefix: p, ok: false, status: 'errore', name: e.message }); }
  }
  return out;
}

// ---- Collegamenti a Wowhead (sempre in inglese, come i nomi degli oggetti) ----
const whBase = () => `https://www.wowhead.com/${GAME === 'forever' ? 'forever/' : GAME === 'era' ? 'classic/' : ''}`;
const whUrl = (kind, id) => `${whBase()}${kind}=${id}`;
const whSearch = q => `${whBase()}search?q=${encodeURIComponent(q)}`;
// Su Android apre una scheda interna (il tasto indietro riporta all'app); nel browser una nuova scheda.
function openExternal(url) {
  try { const B = window.Capacitor && Capacitor.registerPlugin && Capacitor.registerPlugin('Browser'); if (B && Capacitor.isNativePlatform()) return B.open({ url }); } catch (_) {}
  window.open(url, '_blank', 'noopener');
}

// ---- Origine degli oggetti (best effort, a strati) ----
// 1) dungeon/raid + boss: indice dal Journal (solo Retail); 2) missione che la dà: indice dalle ricompense delle missioni;
// 3) professione: il nome della ricetta coincide col nome dell'oggetto; 4) indicazione generica dal tipo di vincolo.
const _srcKey = k => `${k}-${NS_PREFIX}-${REGION}`;
async function _loadMap(k) { const h = await cache.get(_srcKey(k)); return h && Date.now() - h.t < 30 * 864e5 ? h.d : null; }
let _profP = null, _journal, _quests;
function professionMap() {
  return _profP || (_profP = (async () => {
    let m = await _loadMap('profmap');
    if (m) return m;
    m = {};
    try {
      const idx = await blizz('/data/wow/profession/index');
      for (const pr of idx.professions || []) {
        const p = await blizz(`/data/wow/profession/${pr.id}`).catch(() => null);
        await pool(p?.skill_tiers || [], 6, async tier => {
          const st = await blizz(`/data/wow/profession/${pr.id}/skill-tier/${tier.id}`).catch(() => null);
          for (const c of st?.categories || []) for (const r of c.recipes || []) m[String(r.name).toLowerCase()] = pr.name;
        });
      }
    } catch (_) {}
    if (Object.keys(m).length) await cache.set(_srcKey('profmap'), { t: Date.now(), d: m });
    return m;
  })());
}
// journal: m[itemId] = [instanceId, instanceName, encounterId, encounterName]
async function buildJournalIndex(onProgress) {
  const idx = await blizz('/data/wow/journal-instance/index', {}, { cache: false });
  const inst = idx.instances || [], m = {}; let done = 0, total = inst.length;
  await pool(inst, 6, async i => {
    const d = await blizz(`/data/wow/journal-instance/${i.id}`, {}, { cache: false }).catch(() => null);
    const encs = d?.encounters || []; total += encs.length;
    await pool(encs, 4, async e => {
      const en = await blizz(`/data/wow/journal-encounter/${e.id}`, {}, { cache: false }).catch(() => null);
      for (const it of en?.items || []) { const id = it.item?.id; if (id && !m[id]) m[id] = [i.id, i.name, e.id, e.name]; }
      onProgress && onProgress(++done, total);
    });
    onProgress && onProgress(++done, total);
  });
  await cache.set(_srcKey('journal'), { t: Date.now(), d: m }); _journal = m;
  return Object.keys(m).length;
}
// missioni: m[itemId] = [questId, questName]
async function buildQuestIndex(onProgress) {
  const idx = await blizz('/data/wow/quest/index', {}, { cache: false });
  const qs = idx.quests || [], m = {}; let done = 0;
  await pool(qs, 8, async q => {
    const d = await blizz(`/data/wow/quest/${q.id}`, {}, { cache: false }).catch(() => null);
    const r = d?.rewards || {};
    for (const it of [...(r.items || []), ...(r.choice_items || []), ...(r.choices || [])]) {
      const id = it.item?.id; if (id && !m[id]) m[id] = [q.id, d.title || q.name];
    }
    onProgress && onProgress(++done, qs.length);
  });
  await cache.set(_srcKey('quests'), { t: Date.now(), d: m }); _quests = m;
  return Object.keys(m).length;
}
const bindingHint = b => ({ ON_ACQUIRE: t('src.bop'), ON_EQUIP: t('src.boe'), QUEST: t('src.quest'), ON_USE: t('src.bou') })[b] || '';
// Restituisce HTML (con link alle pagine interne) oppure testo semplice già escapato
async function sourceFor(it) {   // it: { id, name, binding }
  const e = x => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  if (!STANDALONE) return e(bindingHint(it.binding));
  if (_journal === undefined) _journal = (await _loadMap('journal')) || null;
  if (_quests === undefined) _quests = (await _loadMap('quests')) || null;
  const j = _journal && _journal[it.id];
  if (j) return t('src.dungeonL', `<a href="#/instance/${j[0]}">${e(j[1])}</a> – <a href="#/encounter/${j[2]}">${e(j[3])}</a>`);
  const q = _quests && _quests[it.id];
  if (q) return t('src.questL', `<a href="#/quest/${q[0]}">${e(q[1])}</a>`);
  const pr = (await professionMap())[String(it.name || '').toLowerCase()];
  return e(pr ? t('src.craft', pr) : bindingHint(it.binding));
}
// Riempie in sequenza le righe [data-src] già presenti nella pagina
async function fillSources(root) {
  for (const el of root.querySelectorAll('[data-src]')) {
    try { const s = await sourceFor(JSON.parse(el.dataset.src)); if (s && el.isConnected) el.innerHTML = s; } catch (_) {}
  }
}
