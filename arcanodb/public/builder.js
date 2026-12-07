// Builder: dato classe, livello e stat primaria, consiglia un oggetto per ogni slot.
// Due profili: 'retail' (13 classi, liv. fino a 100) e 'classic' (World of Warcraft: Forever / Classic Era: 9 classi, liv. 60).
const CLASSES_RETAIL = {
  WARRIOR:  { name: 'Guerriero',        armor: 4, primary: ['STRENGTH'],            weapons: [0,1,4,5,6,7,8,13,15,10], offhand: 'SHIELD' },
  PALADIN:  { name: 'Paladino',         armor: 4, primary: ['STRENGTH','INTELLECT'], weapons: [0,1,4,5,6,7,8],         offhand: 'SHIELD' },
  DEATHKNIGHT:{ name: 'Cavaliere della Morte', armor: 4, primary: ['STRENGTH'],      weapons: [0,1,4,5,6,7,8],         offhand: null },
  HUNTER:   { name: 'Cacciatore',       armor: 3, primary: ['AGILITY'],             weapons: [2,3,18,6,10,1,8],       offhand: null },
  SHAMAN:   { name: 'Sciamano',         armor: 3, primary: ['AGILITY','INTELLECT'], weapons: [0,1,4,5,10,13,15],      offhand: 'SHIELD' },
  EVOKER:   { name: 'Evocatore',        armor: 3, primary: ['INTELLECT'],           weapons: [0,4,7,10,13,15],        offhand: 'HOLDABLE' },
  ROGUE:    { name: 'Ladro',            armor: 2, primary: ['AGILITY'],             weapons: [0,4,7,13,15],           offhand: null },
  MONK:     { name: 'Monaco',           armor: 2, primary: ['AGILITY','INTELLECT'], weapons: [0,4,7,13,6,10],         offhand: null },
  DRUID:    { name: 'Druido',           armor: 2, primary: ['AGILITY','INTELLECT'], weapons: [4,5,6,10,13,15],        offhand: 'HOLDABLE' },
  DEMONHUNTER:{ name: 'Cacciatore di Demoni', armor: 2, primary: ['AGILITY'],       weapons: [0,7,9,13],              offhand: null },
  PRIEST:   { name: 'Sacerdote',        armor: 1, primary: ['INTELLECT'],           weapons: [4,10,15,19],            offhand: 'HOLDABLE' },
  MAGE:     { name: 'Mago',             armor: 1, primary: ['INTELLECT'],           weapons: [7,10,15,19],            offhand: 'HOLDABLE' },
  WARLOCK:  { name: 'Stregone',         armor: 1, primary: ['INTELLECT'],           weapons: [7,10,15,19],            offhand: 'HOLDABLE' }
};
// Classic / Forever: classi originali. armor = tipi indossabili (si passa al tipo superiore a livello 40).
const CLASSES_CLASSIC = {
  WARRIOR: { name: 'Guerriero',  armor: [3, 4], primary: ['STRENGTH'],             weapons: [0,1,4,5,6,7,8,10,13,15], ranged: [2,3,18,16], offhand: 'SHIELD' },
  PALADIN: { name: 'Paladino',   armor: [3, 4], primary: ['STRENGTH','INTELLECT'], weapons: [0,1,4,5,6,7,8],         ranged: [],          offhand: 'SHIELD' },
  HUNTER:  { name: 'Cacciatore', armor: [2, 3], primary: ['AGILITY'],              weapons: [0,1,6,7,8,10,13,15],    ranged: [2,3,18],    offhand: null },
  ROGUE:   { name: 'Ladro',      armor: [2, 2], primary: ['AGILITY'],              weapons: [4,7,13,15],             ranged: [2,3,18,16], offhand: null },
  PRIEST:  { name: 'Sacerdote',  armor: [1, 1], primary: ['INTELLECT'],            weapons: [4,10,15],               ranged: [19],        offhand: 'HOLDABLE' },
  SHAMAN:  { name: 'Sciamano',   armor: [2, 3], primary: ['INTELLECT','STRENGTH'], weapons: [0,1,4,5,10,13,15],      ranged: [],          offhand: 'SHIELD' },
  MAGE:    { name: 'Mago',       armor: [1, 1], primary: ['INTELLECT'],            weapons: [7,10,15],               ranged: [19],        offhand: 'HOLDABLE' },
  WARLOCK: { name: 'Stregone',   armor: [1, 1], primary: ['INTELLECT'],            weapons: [7,10,15],               ranged: [19],        offhand: 'HOLDABLE' },
  DRUID:   { name: 'Druido',     armor: [2, 2], primary: ['STRENGTH','INTELLECT'], weapons: [4,5,6,10,13,15],        ranged: [],          offhand: 'HOLDABLE' }
};

const SLOTS = [
  { key: 'HEAD',     label: 'Testa',      inv: 'HEAD',        armorPiece: true },
  { key: 'NECK',     label: 'Collo',      inv: 'NECK',        sub: 0 },
  { key: 'SHOULDER', label: 'Spalle',     inv: 'SHOULDER',    armorPiece: true },
  { key: 'CLOAK',    label: 'Mantello',   inv: 'CLOAK',       sub: 1 },
  { key: 'CHEST',    label: 'Petto',      inv: 'CHEST||ROBE', armorPiece: true },
  { key: 'WRIST',    label: 'Polsi',      inv: 'WRIST',       armorPiece: true },
  { key: 'HAND',     label: 'Mani',       inv: 'HAND',        armorPiece: true },
  { key: 'WAIST',    label: 'Cintura',    inv: 'WAIST',       armorPiece: true },
  { key: 'LEGS',     label: 'Gambe',      inv: 'LEGS',        armorPiece: true },
  { key: 'FEET',     label: 'Piedi',      inv: 'FEET',        armorPiece: true },
  { key: 'FINGER',   label: 'Anelli',     inv: 'FINGER',      sub: 0, count: 2 },
  { key: 'TRINKET',  label: 'Monili',     inv: 'TRINKET',     sub: 0, count: 2 },
  { key: 'WEAPON',   label: 'Arma',       inv: 'WEAPON||TWOHWEAPON||WEAPONMAINHAND||RANGED||RANGEDRIGHT', weapon: true },
  { key: 'RANGED',   label: 'A distanza', inv: 'RANGED||RANGEDRIGHT||THROWN', ranged: true },
  { key: 'OFFHAND',  label: 'Mano secondaria', inv: null }
];

const PRIMARY = ['STRENGTH', 'AGILITY', 'INTELLECT'];
const SECONDARY = ['CRIT_RATING', 'HASTE_RATING', 'MASTERY_RATING', 'VERSATILITY'];

function statsOf(item) {
  const out = {};
  for (const s of item.preview_item?.stats || []) out[s.type.type] = s.value;
  return out;
}

// Retail: stat primaria + 0.7 per ogni secondaria + 0.3 tempra. Scarta gli oggetti con un'altra stat primaria.
function scoreRetail(item, primary) {
  const st = statsOf(item);
  const otherPrimary = PRIMARY.some(p => p !== primary && st[p]);
  if (otherPrimary && !st[primary]) return null;
  let s = (st[primary] || 0) + 0.3 * (st.STAMINA || 0);
  for (const k of SECONDARY) s += 0.7 * (st[k] || 0);
  return s + item.level * 0.01;
}

// Classic/Forever: pesi per ruolo; le statistiche sconosciute contano poco (0.3) per non scartare dati nuovi.
const W_PHYS_STR = { STRENGTH: 1, AGILITY: 0.5, STAMINA: 0.4, ATTACK_POWER: 0.5, RANGED_ATTACK_POWER: 0.3 };
const W_PHYS_AGI = { AGILITY: 1, STRENGTH: 0.5, STAMINA: 0.4, ATTACK_POWER: 0.5, RANGED_ATTACK_POWER: 0.5 };
const W_CASTER   = { INTELLECT: 1, SPIRIT: 0.5, STAMINA: 0.4, SPELL_POWER: 1.2, HEALING_POWER: 1, MANA_REGENERATION: 0.5, SPELL_DAMAGE: 1.2 };
function scoreClassic(item, primary) {
  const w = primary === 'INTELLECT' ? W_CASTER : primary === 'AGILITY' ? W_PHYS_AGI : W_PHYS_STR;
  const st = statsOf(item);
  let s = 0;
  for (const [k, v] of Object.entries(st)) s += (w[k] ?? 0.3) * v;
  s += 0.02 * (item.preview_item?.armor?.value || 0);
  return s + item.level * 0.01;
}

async function pool(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch(() => null); }
  }));
  return out;
}

function wrongFaction(item, faction) {
  if (!faction) return false;
  const t = JSON.stringify(item.preview_item?.requirements?.faction || '');
  const horde = /horde|orda/i.test(t), alli = /alliance|alleanza/i.test(t);
  return faction === 'HORDE' ? alli : horde;
}

// Requisito di reputazione di un oggetto (stringa) oppure ''. Cerca prima il campo dedicato, poi il testo "Requires ... Honored/Revered/Exalted".
function repRequirement(item) {
  const req = item?.preview_item?.requirements || {};
  const r = req.reputation || req.reputation_level;
  if (r) return r.display_string || ('Requires reputation' + (r.faction?.name ? ': ' + r.faction.name : ''));
  const txt = JSON.stringify({ ...req, faction: undefined, level: undefined, skill: undefined, ability: undefined });
  const m = txt.match(/Requires[^"]{0,80}?(Friendly|Honored|Revered|Exalted)[^"]{0,40}/i);
  return m ? m[0] : '';
}

function makeBuilder(blizz, LOCALE, profile = 'retail') {
  const classic = profile === 'classic';
  const CLASSES = classic ? CLASSES_CLASSIC : CLASSES_RETAIL;
  const maxLevel = classic ? 60 : 100;
  const score = classic ? scoreClassic : scoreRetail;

  const warnings = [];
  async function search(params, level) {
    try {
      const d = await blizz('/data/wow/search/item', { ...params, orderby: 'level:desc', _pageSize: '12' });
      return d.results.map(r => r.data).filter(x => !(x.required_level > level));
    } catch (e) { if (!warnings.includes(e.message)) warnings.push(e.message); return []; }
  }
  const armorFor = (cls, level) => classic
    ? (level >= 40 ? [cls.armor[1]] : [...new Set([cls.armor[0], cls.armor[0] - 1].filter(x => x >= 1))]).join('||')
    : String(cls.armor);

  function baseFor(slot, cls, level) {
    const base = { 'inventory_type.type': slot.inv || (cls.offhand === 'SHIELD' ? 'SHIELD' : 'HOLDABLE') };
    if (slot.weapon) {
      base['item_class.id'] = '2';
      base['item_subclass.id'] = cls.weapons.join('||');
      if (classic) base['inventory_type.type'] = 'WEAPON||TWOHWEAPON||WEAPONMAINHAND';
    }
    else if (slot.ranged) { base['item_class.id'] = '2'; base['item_subclass.id'] = cls.ranged.join('||'); }
    else if (slot.armorPiece) { base['item_class.id'] = '4'; base['item_subclass.id'] = armorFor(cls, level); }
    else if (slot.key === 'OFFHAND') { base['item_class.id'] = '4'; base['item_subclass.id'] = cls.offhand === 'SHIELD' ? '6' : '0'; }
    else { base['item_class.id'] = '4'; base['item_subclass.id'] = String(slot.sub); }
    return base;
  }

  // Altri candidati (per le alternative senza reputazione): filtri più larghi, esclusi quelli già visti.
  async function extraCandidates(slot, cls, level, have) {
    const base = baseFor(slot, cls, level);
    for (const rng of [`[${Math.max(1, level - 40)},${level}]`, `[1,${level}]`]) {
      const r = (await search({ ...base, required_level: rng }, level)).filter(x => !have.has(x.id));
      if (r.length) return r;
    }
    return [];
  }

  // Cerca candidati allargando via via i filtri, così ogni slot riceve sempre qualcosa.
  async function candidatesFor(slot, cls, level) {
    const base = baseFor(slot, cls, level);
    const variants = [{ ...base }];
    const loose = { ...base }; delete loose['item_subclass.id']; variants.push(loose);   // ultimo ripiego: qualsiasi sottotipo
    const ranges = [5, 15].map(d => `[${Math.max(1, level - d)},${level}]`).concat(`[1,${level}]`);
    const quals = ['UNCOMMON||RARE||EPIC', 'POOR||COMMON||UNCOMMON||RARE||EPIC', null];
    for (let vi = 0; vi < variants.length; vi++)
      for (const q of quals) for (const rng of ranges) {
        const params = { ...variants[vi], required_level: rng };
        if (q) params['quality.type'] = q;
        const r = await search(params, level);
        if (r.length) return { found: r, approx: vi > 0 };
      }
    return { found: [], approx: false };
  }

  return async function build({ cls: clsKey, level, primary, faction }) {
    const cls = CLASSES[clsKey];
    if (!cls) throw Object.assign(new Error('Invalid class'), { status: 400 });
    level = Math.min(maxLevel, Math.max(1, Math.round(+level) || 1));
    if (!cls.primary.includes(primary)) primary = cls.primary[0];
    const active = SLOTS.filter(s => (s.key !== 'OFFHAND' || cls.offhand) && (s.key !== 'RANGED' || (classic && cls.ranged?.length))
      && !(classic === false && s.key === 'RANGED'));
    const lists = await pool(active, 4, async slot => {
      const { found, approx } = await candidatesFor(slot, cls, level);
      const fetchAll = async arr => (await pool(arr.slice(0, 10), 5, c => blizz(`/data/wow/item/${c.id}`))).filter(Boolean);
      let full = await fetchAll(found);
      const rank = list => {
        const strict = list.filter(it => !wrongFaction(it, faction)).map(it => ({ it, sc: score(it, primary) })).filter(x => x.sc !== null);
        // se i filtri di stat/fazione scartano tutto, si ripiega sul livello: lo slot non resta mai vuoto
        return { rows: (strict.length ? strict : list.map(it => ({ it, sc: it.level * 0.01 }))).sort((a, b) => b.sc - a.sc), strict: strict.length > 0 };
      };
      const toOut = ({ it, sc }, ap) => ({
        id: it.id, name: it.name, level: it.level, requiredLevel: it.required_level,
        quality: it.quality?.type, binding: it.preview_item?.binding?.type || '', score: Math.round(sc * 10) / 10, approx: ap,
        stats: Object.entries(statsOf(it)).map(([k, v]) => `${k}:${v}`)
      });
      let { rows, strict } = rank(full);
      const picked = rows.slice(0, slot.count || 1);
      const out = picked.map(r => toOut(r, approx || !strict));
      // alternative senza reputazione per gli oggetti scelti che la richiedono
      const needs = picked.filter(r => repRequirement(r.it));
      if (needs.length) {
        const used = new Set(picked.map(r => r.it.id));
        let pool2 = rows.filter(r => !repRequirement(r.it) && !used.has(r.it.id));
        if (pool2.length < needs.length) {
          const more = await fetchAll(await extraCandidates(slot, cls, level, new Set(full.map(x => x.id))));
          pool2 = rank([...full, ...more]).rows.filter(r => !repRequirement(r.it) && !used.has(r.it.id));
        }
        needs.forEach(r => {
          const o = out[picked.indexOf(r)];
          o.rep = repRequirement(r.it);
          const alt = pool2.shift();
          o.alt = alt ? toOut(alt, true) : null;
        });
      }
      return out;
    });
    return { class: clsKey, level, primary, faction: faction || '', warning: warnings[0] || '',
      slots: active.map((s, i) => ({ key: s.key, label: s.label, items: lists[i] || [] })) };
  };
}
makeBuilder.repRequirement = repRequirement;
makeBuilder.classesFor = profile => Object.entries(profile === 'classic' ? CLASSES_CLASSIC : CLASSES_RETAIL)
  .map(([key, c]) => ({ key, name: c.name, primary: c.primary }));
makeBuilder.maxLevel = profile => profile === 'classic' ? 60 : 100;
makeBuilder.CLASSES = CLASSES_RETAIL;
if (typeof module !== 'undefined') module.exports = makeBuilder;
