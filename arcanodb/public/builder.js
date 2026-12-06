// Builder: dato classe, livello e stat primaria, consiglia un oggetto per ogni slot.
const CLASSES = {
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
  { key: 'OFFHAND',  label: 'Mano secondaria', inv: null }
];

const PRIMARY = ['STRENGTH', 'AGILITY', 'INTELLECT'];
const SECONDARY = ['CRIT_RATING', 'HASTE_RATING', 'MASTERY_RATING', 'VERSATILITY'];

function statsOf(item) {
  const out = {};
  for (const s of item.preview_item?.stats || []) out[s.type.type] = s.value;
  return out;
}

// Punteggio: stat primaria scelta + 0.7 per ogni secondaria + 0.3 stamina.
// Scarta (null) gli oggetti con un'altra stat primaria.
function score(item, primary) {
  const st = statsOf(item);
  const otherPrimary = PRIMARY.some(p => p !== primary && st[p]);
  if (otherPrimary && !st[primary]) return null;
  let s = (st[primary] || 0) + 0.3 * (st.STAMINA || 0);
  for (const k of SECONDARY) s += 0.7 * (st[k] || 0);
  return s + item.level * 0.01;
}

async function pool(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch(() => null); }
  }));
  return out;
}

function makeBuilder(blizz, LOCALE) {
  async function search(params) {
    const d = await blizz('/data/wow/search/item', { ...params, orderby: 'level:desc', _pageSize: '12' });
    return d.results.map(r => r.data);
  }

  async function candidatesFor(slot, cls, level) {
    const base = { 'inventory_type.type': slot.inv || (cls.offhand === 'SHIELD' ? 'SHIELD' : 'HOLDABLE') };
    if (slot.weapon) { base['item_class.id'] = '2'; base['item_subclass.id'] = cls.weapons.join('||'); }
    else if (slot.armorPiece) { base['item_class.id'] = '4'; base['item_subclass.id'] = String(cls.armor); }
    else if (slot.key === 'OFFHAND') { base['item_class.id'] = '4'; base['item_subclass.id'] = cls.offhand === 'SHIELD' ? '6' : '0'; }
    else { base['item_class.id'] = '4'; base['item_subclass.id'] = String(slot.sub); }
    // prova prima con qualità decente e livelli vicini, poi allarga
    const tries = [
      { required_level: `[${Math.max(1, level - 5)},${level}]`, 'quality.type': 'UNCOMMON||RARE||EPIC' },
      { required_level: `[${Math.max(1, level - 15)},${level}]`, 'quality.type': 'COMMON||UNCOMMON||RARE||EPIC' }
    ];
    for (const t of tries) {
      const r = await search({ ...base, ...t });
      if (r.length) return r;
    }
    return [];
  }

  return async function build({ cls: clsKey, level, primary }) {
    const cls = CLASSES[clsKey];
    if (!cls) throw Object.assign(new Error('Classe non valida'), { status: 400 });
    level = Math.min(100, Math.max(1, Math.round(+level) || 1));
    if (!cls.primary.includes(primary)) primary = cls.primary[0];
    const slots = [];
    const active = SLOTS.filter(s => s.key !== 'OFFHAND' || cls.offhand);
    const lists = await pool(active, 4, async slot => {
      const found = await candidatesFor(slot, cls, level);
      const full = await pool(found.slice(0, 10), 5, c => blizz(`/data/wow/item/${c.id}`));
      return full.filter(Boolean)
        .map(it => ({ it, sc: score(it, primary) }))
        .filter(x => x.sc !== null)
        .sort((a, b) => b.sc - a.sc)
        .slice(0, slot.count || 1)
        .map(({ it, sc }) => ({
          id: it.id, name: it.name, level: it.level, requiredLevel: it.required_level,
          quality: it.quality?.type, score: Math.round(sc * 10) / 10,
          stats: Object.entries(statsOf(it)).map(([k, v]) => `${k}:${v}`)
        }));
    });
    active.forEach((s, i) => slots.push({ key: s.key, label: s.label, items: lists[i] || [] }));
    return { class: cls.name, level, primary, slots };
  };
}
makeBuilder.CLASSES = CLASSES;
if (typeof module !== 'undefined') module.exports = makeBuilder;
