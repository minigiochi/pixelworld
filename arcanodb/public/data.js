// Livello dati. Tre modalità:
//  1) Standalone (APK / browser): chiama direttamente le API Blizzard con le credenziali salvate sul dispositivo
//  2) Server: se in Impostazioni è indicato l'indirizzo di un server ArcanoDB
//  3) Same-origin: se la pagina è servita da `npm start`
const LS = k => { try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } };
const API_BASE = LS('apiBase').replace(/\/$/, '');
const REGION = LS('region') || 'eu', LOCALE = LS('locale') || 'it_IT';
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
  if (!r.ok) throw new Error('Credenziali Blizzard non valide: controlla Client ID e Secret in ⚙ Impostazioni');
  const j = await r.json();
  _tok = j.access_token; _tokExp = Date.now() + (j.expires_in - 300) * 1000;
  return _tok;
}
async function blizz(endpoint, params = {}, { cache: useCache = true } = {}) {
  const qs = new URLSearchParams({ namespace: `${NS_PREFIX}-${REGION}`, locale: LOCALE, ...params });
  const url = `https://${REGION}.api.blizzard.com${endpoint}?${qs}`;
  if (useCache) { const hit = await cache.get(url); if (hit && Date.now() - hit.t < 30 * 864e5) return hit.d; }
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + (await getToken()) } });
  if (!r.ok) throw new Error(r.status === 404 ? 'Non trovato' : 'Errore API Blizzard (' + r.status + ')');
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
  throw new Error('Richiesta non valida');
}

// ---- entrata unica usata da tutta l'interfaccia ----
async function api(path) {
  if (STANDALONE) return localApi(path);
  const isNative = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  if (!API_BASE && isNative) throw new Error('Apri ⚙ Impostazioni e inserisci le tue credenziali Blizzard (Client ID e Secret).');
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
