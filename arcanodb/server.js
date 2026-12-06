// ArcanoDB - server locale: fa da proxy + cache verso le API ufficiali Blizzard.
const express = require('express');
const fs = require('fs');
const path = require('path');

// Caricamento minimale del file .env (senza dipendenze extra)
try {
  fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split('\n').forEach(l => {
    const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !l.trim().startsWith('#')) process.env[m[1]] = m[2];
  });
} catch (_) {}

const { BLIZZARD_CLIENT_ID: ID, BLIZZARD_CLIENT_SECRET: SECRET } = process.env;
const REGION = process.env.REGION || 'eu';
const LOCALE = process.env.LOCALE || 'en_US';
const PORT = process.env.PORT || 3000;
const GAME = process.env.GAME || 'forever'; // forever | era | retail
const NS_PREFIX = process.env.NAMESPACE_PREFIX || { forever: 'static-forever', era: 'static-classic1x', retail: 'static' }[GAME] || 'static';
const PROFILE = GAME === 'retail' ? 'retail' : 'classic';
const CACHE_DIR = path.join(__dirname, 'cache');
fs.mkdirSync(CACHE_DIR, { recursive: true });

let token = null, tokenExp = 0;
async function getToken() {
  if (token && Date.now() < tokenExp) return token;
  const r = await fetch('https://oauth.battle.net/token', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${ID}:${SECRET}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  });
  if (!r.ok) throw new Error('Autenticazione Blizzard fallita (controlla .env)');
  const j = await r.json();
  token = j.access_token;
  tokenExp = Date.now() + (j.expires_in - 300) * 1000;
  return token;
}

// GET verso Blizzard con cache su disco (30 giorni)
async function blizz(endpoint, params = {}, { cache = true } = {}) {
  const qs = new URLSearchParams({ namespace: `${NS_PREFIX}-${REGION}`, locale: LOCALE, ...params });
  const url = `https://${REGION}.api.blizzard.com${endpoint}?${qs}`;
  const file = path.join(CACHE_DIR, Buffer.from(url).toString('base64url').slice(0, 180) + '.json');
  if (cache && fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < 30 * 864e5) {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  }
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + (await getToken()) } });
  if (!r.ok) { const e = new Error('Non trovato'); e.status = r.status; throw e; }
  const data = await r.json();
  if (cache) fs.writeFileSync(file, JSON.stringify(data));
  return data;
}

const makeBuilder = require('./public/builder.js');
const build = makeBuilder(blizz, LOCALE, PROFILE);

const app = express();
// CORS: permette all'app Android (APK) di chiamare questo server
app.use((req, res, next) => {
  res.set('Access-Control-Allow-Origin', '*');
  next();
});
app.use(express.static(path.join(__dirname, 'public')));
const wrap = fn => async (req, res) => {
  try { res.json(await fn(req)); }
  catch (e) { res.status(e.status || 500).json({ error: e.message }); }
};

app.get('/api/item/:id', wrap(async req => {
  const [item, media] = await Promise.all([
    blizz(`/data/wow/item/${+req.params.id}`),
    blizz(`/data/wow/media/item/${+req.params.id}`).catch(() => null)
  ]);
  item.icon = media?.assets?.find(a => a.key === 'icon')?.value || null;
  return item;
}));

app.get('/api/spell/:id', wrap(async req => {
  const [spell, media] = await Promise.all([
    blizz(`/data/wow/spell/${+req.params.id}`),
    blizz(`/data/wow/media/spell/${+req.params.id}`).catch(() => null)
  ]);
  spell.icon = media?.assets?.find(a => a.key === 'icon')?.value || null;
  return spell;
}));

app.get('/api/instance/:id', wrap(req => blizz(`/data/wow/journal-instance/${+req.params.id}`)));
app.get('/api/encounter/:id', wrap(req => blizz(`/data/wow/journal-encounter/${+req.params.id}`)));
app.get('/api/quest/:id', wrap(req => blizz(`/data/wow/quest/${+req.params.id}`)));
app.get('/api/npc/:id', wrap(req => blizz(`/data/wow/creature/${+req.params.id}`)));

// Ricerca per nome (item o spell)
app.get('/api/search/:type(item|spell)', wrap(async req => {
  const q = String(req.query.q || '').trim();
  if (!q) return { results: [] };
  const data = await blizz(`/data/wow/search/${req.params.type}`, {
    [`name.${LOCALE}`]: q, orderby: 'id', _pageSize: 40
  }, { cache: false });
  return {
    results: data.results.map(r => ({
      id: r.data.id,
      name: r.data.name[LOCALE] || Object.values(r.data.name)[0],
      level: r.data.level,
      quality: r.data.quality?.type,
      type: r.data.item_class?.name?.[LOCALE]
    }))
  };
}));

app.get('/api/classes', (req, res) => res.json(makeBuilder.classesFor(PROFILE)));
app.get('/api/builder', wrap(req => build({
  cls: String(req.query.class || ''), level: req.query.level, primary: String(req.query.primary || ''), faction: String(req.query.faction || '')
})));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`ArcanoDB attivo su http://localhost:${PORT}`);
  for (const list of Object.values(require('os').networkInterfaces()))
    for (const n of list) if (n.family === 'IPv4' && !n.internal) console.log(`  Dal telefono (stessa rete Wi-Fi): http://${n.address}:${PORT}`);
  if (!ID || !SECRET) console.warn('ATTENZIONE: configura BLIZZARD_CLIENT_ID e BLIZZARD_CLIENT_SECRET nel file .env');
});
