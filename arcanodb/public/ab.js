// ArcanoBuilder per l'APK: stesso motore dell'addon di WoW (database incorporato, fonti, filtri livello/classe/fazione,
// ruoli, slot mai vuoti, storico, pagina Database con evidenziazione). Dati oggetto dalle API Blizzard (con cache).
const ABX = (() => {
  const T = {
    it: { title: 'ArcanoBuilder', class: 'Classe', role: 'Ruolo', level: 'Livello', faction: 'Fazione', both: 'Entrambe', alli: 'Alleanza', horde: 'Orda',
      go: 'Genera', hist: 'Storico', db: 'Database', histEmpty: '(storico vuoto)', histClear: 'Svuota storico', loading: 'Carico dati oggetti… %d', cached: 'dati in cache',
      src: 'Fonte', alt: 'Alternativa senza reputazione', rep: 'Reputazione', empty: '(nessun oggetto adatto a questo livello)', two: '(occupata dall\'arma a due mani)',
      unknown: 'Origine sconosciuta', dungeon: 'Dungeon/Raid', trash: 'mob comuni', quest: 'Missione', craft: 'Professione', pvp: 'PvP', coll: 'Collezioni',
      quests: 'Missioni', factionCat: 'Reputazione', page: 'Pagina', filter: 'Filtra…', back: 'Torna al builder', needCreds: 'Per usare il Builder inserisci Client ID e Secret in ⚙ Impostazioni.',
      tank: 'Tank', dps: 'DPS', heal: 'Cura', caster: 'Caster', melee: 'Mischia', ranged: 'A distanza', feral: 'Selvatico', resto: 'Restauro', ele: 'Elementale', enh: 'Potenziamento',
      ret: 'Retribuzione', prot: 'Protezione', holy: 'Sacro', shadow: 'Ombra', balance: 'Equilibrio', arms: 'Armi/Furia', combat: 'Combattimento', score: 'punti', openItem: 'Scheda', wh: 'Wowhead',
      wait: 'La prima volta serve un paio di minuti (decine di migliaia di dati); poi restano in cache sul telefono e diventa istantaneo.', preLoad: 'Precarico dati oggetti in background: %d/%d', preReady: 'Dati oggetti pronti (%d): Genera sarà immediato.', increp: 'Reputazione', incpvp: 'PvP', inccraft: 'Professioni', incworld: 'World drop', world: 'World drop', incevent: 'Eventi mondiali', event: 'Evento mondiale', dark: 'Sfondo scuro opaco', noteSkipped: 'Oggetti non letti dall\'API: %d', saved: 'Salvato nello storico', share: 'Condividi', imp: 'Importa', impPh: 'Incolla un codice AB1|…', badCode: 'Codice non valido.', toGet: 'Da ottenere per fonte', owned: 'Già posseduto', gotoSrc: 'Apri nel Database', sources: 'Dati: AtlasLoot Forever (GPLv2) + Dungeon Master (GPLv3)' },
    en: { title: 'ArcanoBuilder', class: 'Class', role: 'Role', level: 'Level', faction: 'Faction', both: 'Both', alli: 'Alliance', horde: 'Horde',
      go: 'Generate', hist: 'History', db: 'Database', histEmpty: '(history empty)', histClear: 'Clear history', loading: 'Loading item data… %d', cached: 'cached data',
      src: 'Source', alt: 'Alternative without reputation', rep: 'Reputation', empty: '(no suitable item at this level)', two: '(occupied by the two-hand weapon)',
      unknown: 'Unknown source', dungeon: 'Dungeon/Raid', trash: 'trash mobs', quest: 'Quest', craft: 'Profession', pvp: 'PvP', coll: 'Collections',
      quests: 'Quests', factionCat: 'Reputation', page: 'Page', filter: 'Filter…', back: 'Back to builder', needCreds: 'To use the Builder enter Client ID and Secret in ⚙ Settings.',
      tank: 'Tank', dps: 'DPS', heal: 'Healer', caster: 'Caster', melee: 'Melee', ranged: 'Ranged', feral: 'Feral', resto: 'Restoration', ele: 'Elemental', enh: 'Enhancement',
      ret: 'Retribution', prot: 'Protection', holy: 'Holy', shadow: 'Shadow', balance: 'Balance', arms: 'Arms/Fury', combat: 'Combat', score: 'pts', openItem: 'Item', wh: 'Wowhead',
      wait: 'The first time takes a couple of minutes (thousands of items); afterwards the data stays cached on the phone and it is instant.', preLoad: 'Preloading item data in background: %d/%d', preReady: 'Item data ready (%d): Generate will be instant.', increp: 'Reputation', incpvp: 'PvP', inccraft: 'Professions', incworld: 'World drops', world: 'World drop', incevent: 'World events', event: 'World event', dark: 'Dark opaque background', noteSkipped: 'Items not read from the API: %d', saved: 'Saved to history', share: 'Share', imp: 'Import', impPh: 'Paste an AB1|… code', badCode: 'Invalid code.', toGet: 'To get, by source', owned: 'Already owned', gotoSrc: 'Open in Database', sources: 'Data: AtlasLoot Forever (GPLv2) + Dungeon Master (GPLv3)' }
  };
  const L = k => (T[LANG] || T.en)[k] || k;
  const SLOTS = [[1, 'Testa', 'Head'], [2, 'Collo', 'Neck'], [3, 'Spalle', 'Shoulders'], [15, 'Schiena', 'Back'], [5, 'Petto', 'Chest'], [9, 'Polsi', 'Wrists'],
    [10, 'Mani', 'Hands'], [6, 'Cintura', 'Waist'], [7, 'Gambe', 'Legs'], [8, 'Piedi', 'Feet'], [11, 'Anello 1', 'Ring 1'], [12, 'Anello 2', 'Ring 2'],
    [13, 'Monile 1', 'Trinket 1'], [14, 'Monile 2', 'Trinket 2'], [16, 'Mano principale', 'Main hand'], [17, 'Mano secondaria', 'Off hand'], [18, 'Distanza/Reliquia', 'Ranged/Relic']];
  const slotName = n => { const s = SLOTS.find(x => x[0] === n); return s ? (LANG === 'it' ? s[1] : s[2]) : '' + n; };
  const EQUIP = { HEAD: [1], NECK: [2], SHOULDER: [3], CLOAK: [15], CHEST: [5], ROBE: [5], WRIST: [9], HAND: [10], WAIST: [6], LEGS: [7], FEET: [8], FINGER: [11, 12],
    TRINKET: [13, 14], WEAPON: [16, 17], TWOHWEAPON: [16], WEAPONMAINHAND: [16], WEAPONOFFHAND: [17], SHIELD: [17], HOLDABLE: [17], RANGED: [18], RANGEDRIGHT: [18], THROWN: [18], RELIC: [18] };
  const ARMOR_SLOTS = new Set([1, 3, 5, 6, 7, 8, 9, 10]);
  const set = (...a) => new Set(a);
  const CLASSES = {
    WARRIOR: { en: 'Warrior', it: 'Guerriero', armor: 3, armor40: 4, shield: true, dual: true, weapons: set(0,1,2,3,4,5,6,7,8,10,13,15,16,18), roles: [
      ['dps', 'arms', { STRENGTH: 1, AGILITY: .6, STAMINA: .3, ATTACK_POWER: .45, CRIT_RATING: 1.2, HIT_RATING: 1.5, dpsM: 4, dpsR: .3 }],
      ['tank', 'prot', { STAMINA: 1, ARMOR: .03, DEFENSE_SKILL_RATING: 2, DODGE_RATING: 1.5, PARRY_RATING: 1.5, BLOCK_RATING: .8, STRENGTH: .4, AGILITY: .4, dpsM: 1 }]] },
    PALADIN: { en: 'Paladin', it: 'Paladino', armor: 3, armor40: 4, shield: true, relic: 7, weapons: set(0,1,4,5,6,7,8), roles: [
      ['dps', 'ret', { STRENGTH: 1, AGILITY: .4, STAMINA: .3, INTELLECT: .1, ATTACK_POWER: .45, CRIT_RATING: 1, HIT_RATING: 1.2, dpsM: 4 }],
      ['heal', 'holy', { INTELLECT: 1, HEALING_POWER: 1, SPELL_POWER: .6, MANA_REGENERATION: 2, STAMINA: .2, SPIRIT: .2, CRIT_RATING: .6 }],
      ['tank', 'prot', { STAMINA: 1, ARMOR: .03, DEFENSE_SKILL_RATING: 2, BLOCK_RATING: 1, STRENGTH: .4, AGILITY: .3, INTELLECT: .1, dpsM: 1 }]] },
    HUNTER: { en: 'Hunter', it: 'Cacciatore', armor: 2, armor40: 3, dual: true, weapons: set(0,1,2,3,6,7,8,10,13,15,18), roles: [
      ['dps', 'ranged', { AGILITY: 1, STRENGTH: .3, INTELLECT: .3, STAMINA: .3, ATTACK_POWER: .5, CRIT_RATING: 1.2, HIT_RATING: 1.2, dpsM: .6, dpsR: 5 }]] },
    ROGUE: { en: 'Rogue', it: 'Ladro', armor: 2, armor40: 2, dual: true, weapons: set(0,4,7,13,15,2,3,16,18), roles: [
      ['dps', 'melee', { AGILITY: 1, STRENGTH: .5, STAMINA: .3, ATTACK_POWER: .5, CRIT_RATING: 1.2, HIT_RATING: 1.5, dpsM: 4, dpsR: .4 }]] },
    PRIEST: { en: 'Priest', it: 'Sacerdote', armor: 1, armor40: 1, weapons: set(4,10,15,19), roles: [
      ['heal', 'holy', { INTELLECT: 1, SPIRIT: .8, HEALING_POWER: 1, SPELL_POWER: .6, MANA_REGENERATION: 2, STAMINA: .3, dpsR: .5 }],
      ['dps', 'shadow', { SPELL_POWER: 1, INTELLECT: .5, SPIRIT: .1, STAMINA: .3, CRIT_RATING: .8, HIT_RATING: 1.2, dpsR: .8 }]] },
    SHAMAN: { en: 'Shaman', it: 'Sciamano', armor: 2, armor40: 3, shield: true, relic: 9, weapons: set(0,1,4,5,10,13,15), roles: [
      ['caster', 'ele', { SPELL_POWER: 1, INTELLECT: .5, STAMINA: .3, CRIT_RATING: .8, HIT_RATING: 1.2, MANA_REGENERATION: .5 }],
      ['heal', 'resto', { INTELLECT: 1, HEALING_POWER: 1, SPELL_POWER: .6, MANA_REGENERATION: 2, STAMINA: .3, SPIRIT: .2 }],
      ['dps', 'enh', { STRENGTH: 1, AGILITY: .6, STAMINA: .3, INTELLECT: .15, ATTACK_POWER: .45, CRIT_RATING: 1, HIT_RATING: 1.2, dpsM: 4 }]] },
    MAGE: { en: 'Mage', it: 'Mago', armor: 1, armor40: 1, weapons: set(7,10,15,19), roles: [
      ['caster', 'caster', { SPELL_POWER: 1, INTELLECT: .6, STAMINA: .3, CRIT_RATING: .8, HIT_RATING: 1.2, SPIRIT: .2, MANA_REGENERATION: .5, dpsR: .8 }]] },
    WARLOCK: { en: 'Warlock', it: 'Stregone', armor: 1, armor40: 1, weapons: set(7,10,15,19), roles: [
      ['caster', 'caster', { SPELL_POWER: 1, STAMINA: .6, INTELLECT: .4, CRIT_RATING: .8, HIT_RATING: 1.2, SPIRIT: .1, dpsR: .8 }]] },
    DRUID: { en: 'Druid', it: 'Druido', armor: 2, armor40: 2, relic: 8, weapons: set(4,5,6,10,13,15), roles: [
      ['caster', 'balance', { SPELL_POWER: 1, INTELLECT: .6, SPIRIT: .2, STAMINA: .3, CRIT_RATING: .8, HIT_RATING: 1.2, MANA_REGENERATION: .5 }],
      ['heal', 'resto', { INTELLECT: 1, HEALING_POWER: 1, SPELL_POWER: .6, SPIRIT: .6, MANA_REGENERATION: 2, STAMINA: .3 }],
      ['dps', 'feral', { STRENGTH: 1, AGILITY: 1, STAMINA: .8, ATTACK_POWER: .4, ARMOR: .02, CRIT_RATING: 1, HIT_RATING: 1, dpsM: 2 }]] }
  };
  const CLASS_ORDER = ['WARRIOR', 'PALADIN', 'HUNTER', 'ROGUE', 'PRIEST', 'SHAMAN', 'MAGE', 'WARLOCK', 'DRUID'];
  const cname = k => CLASSES[k][LANG === 'it' ? 'it' : 'en'];

  // ------------------------------------------------------------ indice delle fonti (da AB_PAGES)
  const PRIO = { dmboss: 0, dmquest: 0, dmtrash: 0, dungeon: 1, faction: 2, pvp: 3, coll: 4, world: 4, event: 4, craft: 5 };
const EVENTS = new Set(["Childrens Week", "Darkmoon", "Elemental Invasions", "Stranglethorn Fishing Extravaganza", "Hallow's End", "Harvest Festival", "Lunar Festival", "Midsummer Festival", "Noblegarden", "Scourge Invasion", "Love is in the Air", "Feast of Winter Veil", "AQ opening"]);
  const index = new Map(), DMD = {};
  const dkey = n => String(n).toLowerCase().replace(/^the /, '').replace(/ - .*$/, '').replace(/ (west|east|north)$/, '');
  let seq = 0;
  function addSource(id, src) {
    src.seq = ++seq;
    let l = index.get(id); if (!l) index.set(id, l = []);
    if (l.length < 6) { l.push(src); l.sort((a, b) => (PRIO[a.kind] ?? 9) - (PRIO[b.kind] ?? 9) || a.seq - b.seq); }
  }
  AB_PAGES.forEach((p, pi) => {
    const lo = p.l[1] || 0, hi = p.l[2] || 0;
    if (p.s === 'dm' && p.k === 'dungeon') DMD[dkey(p.n)] = [lo, hi];
    p.g.forEach((g, gi) => {
      let src;
      if (p.s === 'dm') {
        if (g.k === 'q') src = { kind: 'dmquest', area: p.k === 'quests' ? '' : p.n, boss: g.n, quest: g.q, npc: g.np || '', minLevel: g.m || 0, qlevel: g.ql || 0, faction: g.f || '', classes: g.c || '', dmin: p.k === 'quests' ? 0 : lo };
        else if (g.k === 't') src = { kind: 'dmtrash', area: p.n, dmin: lo, dmax: hi };
        else src = { kind: 'dmboss', area: p.n, boss: g.n, dmin: lo, dmax: hi };
      } else src = { kind: (p.s === 'al' && p.n === 'World Epics') ? 'world' : (p.s === 'al' && EVENTS.has(p.n)) ? 'event' : p.k, area: p.n, boss: g.n, standing: p.k === 'faction' ? g.n : undefined, dmin: p.k === 'dungeon' ? (p.l[1] || 0) : undefined };
      src.page = pi; src.grp = gi;
      for (const id of g.i) addSource(id, { ...src });
    });
  });
  const SLACK = 0;  // nessuna tolleranza sul livello minimo
  function sourceAvailable(s, level, token, faction) {
    if (!level) return true;
    if (s.kind === 'dungeon') { const d = DMD[dkey(s.area)]; const mn = d && d[0] > 0 ? d[0] : (s.dmin || 0); return !(mn > 0 && level < mn - SLACK); }
    if (!s.kind.startsWith('dm')) return true;
    if (s.kind === 'dmquest') {
      if (s.faction && faction && s.faction !== faction) return false;
      if (s.classes && token && !(',' + s.classes + ',').includes(',' + token + ',')) return false;
      if ((s.minLevel || 0) > level) return false;
    }
    return !(s.dmin > 0 && level < s.dmin - SLACK);
  }
  function pickSource(id, level, token, faction, ex) {
    const l = index.get(id); if (!l) return null;
    let hasDM = false;
    for (const s of l) if (s.kind.startsWith('dm')) { hasDM = true; if (sourceAvailable(s, level, token, faction)) return s; }
    if (hasDM) return null;
    const inst = l.some(s => s.kind === 'dungeon');   // oggetto di raid/dungeon: le liste "collezioni" (set ecc.) non lo rendono disponibile
    return l.find(s => !(inst && (s.kind === 'coll' || s.kind === 'world' || s.kind === 'event')) && !(ex && ex[s.kind]) && sourceAvailable(s, level, token, faction)) || null;
  }
  function isFactionSource(id) {
    const l = index.get(id) || [];
    return l.some(s => s.kind === 'faction') && l.every(s => s.kind === 'faction');
  }
  function sourceText(s) {
    if (!s) return L('unknown');
    if (s.kind === 'dmquest') return `${L('quest')}: ${s.boss} (${s.area || '?'}${s.npc ? ' - ' + s.npc : ''})`;
    if (s.kind === 'dmboss') return `${L('dungeon')}: ${s.area} - ${s.boss}`;
    if (s.kind === 'dmtrash') return `${L('dungeon')}: ${s.area} - ${L('trash')}`;
    if (s.kind === 'faction') return `${L('rep')}: ${s.area} - ${s.standing}`;
    if (s.kind === 'craft') return `${L('craft')}: ${s.area}${s.boss ? ' (' + s.boss + ')' : ''}`;
    return `${L(s.kind)}: ${s.area}` + (s.boss && s.boss !== s.area ? ' - ' + s.boss : '');
  }

  // ------------------------------------------------------------ dati oggetto (API Blizzard, con cache persistente)
  const infoMem = new Map();
  const CACHE_V = 'abi3:';
  function parseSpells(pv, st) {
    for (const sp of pv.spells || []) {
      const d = String(sp.description || sp.spell?.name || '');
      let m;
      if ((m = d.match(/critical strike (?:rating )?by (\d+)/i))) st.CRIT_RATING = (st.CRIT_RATING || 0) + +m[1];
      if ((m = d.match(/(?:to hit|hit rating)[^\d]*(\d+)/i)) && /hit/i.test(d) && !/critical/i.test(d)) st.HIT_RATING = (st.HIT_RATING || 0) + +m[1];
      if ((m = d.match(/Increases? attack power by (\d+)/i))) st.ATTACK_POWER = (st.ATTACK_POWER || 0) + +m[1];
      if ((m = d.match(/Increases damage and healing done by magical spells and effects by up to (\d+)/i))) st.SPELL_POWER = (st.SPELL_POWER || 0) + +m[1];
      if ((m = d.match(/Increases healing done by spells and effects by up to (\d+)/i))) st.HEALING_POWER = (st.HEALING_POWER || 0) + +m[1];
      if ((m = d.match(/Restores (\d+) mana per 5 sec/i))) st.MANA_REGENERATION = (st.MANA_REGENERATION || 0) + +m[1];
      if ((m = d.match(/defense (?:skill )?(?:rating )?by (\d+)/i))) st.DEFENSE_SKILL_RATING = (st.DEFENSE_SKILL_RATING || 0) + +m[1];
      if ((m = d.match(/dodge (?:rating )?by (\d+)/i))) st.DODGE_RATING = (st.DODGE_RATING || 0) + +m[1];
      if ((m = d.match(/parry (?:rating )?by (\d+)/i))) st.PARRY_RATING = (st.PARRY_RATING || 0) + +m[1];
      if ((m = d.match(/block (?:rating |value )?by (\d+)/i))) st.BLOCK_RATING = (st.BLOCK_RATING || 0) + +m[1];
    }
  }
  function norm(d) {
    const pv = d.preview_item || {}, st = {};
    for (const s of pv.stats || []) { const k = s.type?.type; if (k) st[k] = (st[k] || 0) + (s.value || 0); }
    parseSpells(pv, st);
    st.ARMOR = pv.armor?.value || 0;
    st.DPS = pv.weapon?.dps?.value || 0;
    let cl = pv.requirements?.playable_classes?.links?.map(x => String(x.name).toLowerCase()) || null;
    if (!cl) { const m = JSON.stringify(pv.requirements || {}).match(/Classes:\s*([^"]+)/i); if (m) cl = m[1].toLowerCase().split(/,\s*/); }
    const txt = JSON.stringify(pv.requirements?.faction || '');
    const fac = /alliance|alleanza/i.test(txt) ? 'Alliance' : /horde|orda/i.test(txt) ? 'Horde' : '';
    return { n: d.name, q: d.quality?.type || 'COMMON', l: d.required_level || 0, i: d.level || 0, loc: d.inventory_type?.type || '',
      cls: d.item_class?.id, sub: d.item_subclass?.id, st, rep: makeBuilder.repRequirement(d) || '', cl, fac };
  }
  const inflight = new Map();
  function getInfo(id) {
    if (infoMem.has(id)) return Promise.resolve(infoMem.get(id));
    let p = inflight.get(id);
    if (!p) { p = loadInfo(id).finally(() => inflight.delete(id)); inflight.set(id, p); }
    return p;
  }
  async function loadInfo(id) {
    const key = CACHE_V + id;
    const hit = await cache.get(key);
    if (hit && hit.d !== undefined) { infoMem.set(id, hit.d); return hit.d; }
    let info = null;
    for (let attempt = 0; ; attempt++) {   // errori temporanei (limite richieste, rete): si riprova invece di scartare l'oggetto
      try { info = norm(await blizz(`/data/wow/item/${id}`, {}, { cache: false })); await cache.set(key, { t: Date.now(), d: info }); break; }
      catch (e) {
        if (e.message === t('err.notFound')) { await cache.set(key, { t: Date.now(), d: null }); break; }
        if (attempt >= 5) throw e;
        await new Promise(r => setTimeout(r, 400 * (attempt + 1) + Math.random() * 300));
      }
    }
    infoMem.set(id, info);
    return info;
  }
  async function pool(list, n, fn) {
    let i = 0; const out = [];
    await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k], k).catch(() => undefined); } }));
    return out;
  }

  // ------------------------------------------------------------ selezione
  function score(info, w, slot) {
    let s = 0;
    for (const [k, v] of Object.entries(info.st)) { const x = w[k]; if (x && typeof v === 'number' && k !== 'DPS') s += x * v; }
    const dps = info.st.DPS || 0;
    if (dps > 0) s += dps * (slot === 18 ? (w.dpsR || 0) : (w.dpsM || 0));
    return s;
  }
  function typeCheck(info, cdef, level) {
    let slots = EQUIP[info.loc]; if (!slots) return null;
    let mult = 1;
    if (info.cls === 4) {
      if (info.loc === 'SHIELD') { if (!cdef.shield) return null; }
      else if (info.loc === 'RELIC') { if (info.sub !== cdef.relic) return null; }
      else if (info.loc === 'HOLDABLE') { /* ok per tutti */ }
      else if (ARMOR_SLOTS.has(slots[0])) {
        const tgt = level >= 40 ? cdef.armor40 : cdef.armor;
        if (info.sub === 0 || info.sub > tgt) return null;
        if (info.sub < tgt) mult = 0.6;
      }
    } else if (info.cls === 2) {
      if (!cdef.weapons.has(info.sub)) return null;
      if (info.loc === 'WEAPON' && !cdef.dual) slots = [16];
      if (info.loc === 'WEAPONOFFHAND' && !cdef.dual) return null;
      if (info.loc === 'THROWN' && !cdef.weapons.has(16)) return null;
    } else return null;
    return { slots, mult };
  }
  function eligible(id, info, cdef, token, level, faction, ex) {
    if (info.l > level) return null;
    if (ex && ex.faction && info.rep) return null;   // opzione: escludi oggetti a reputazione
    if (info.cl && !info.cl.includes(CLASSES[token].en.toLowerCase())) return null;
    if (faction && info.fac && info.fac !== faction) return null;
    const r = typeCheck(info, cdef, level); if (!r) return null;
    return { ...r, low: info.q === 'POOR' || info.q === 'COMMON' };
  }
  const mkPick = (c, level, token, faction, ex) => ({
    id: c.id, name: c.info.n, q: c.info.q, twoHand: c.info.loc === 'TWOHWEAPON', ilvl: c.info.i, score: Math.round(c.score * 10) / 10, rep: !!c.info.rep || isFactionSource(c.id),
    src: pickSource(c.id, level, token, faction, ex) || (index.get(c.id) || [])[0] || null
  });
  function finish(token, roleIdx, level, faction, cands, lows, ex) {
    const cdef = CLASSES[token];
    for (const [sl, l] of lows) if (!cands.get(sl) || !cands.get(sl).length) cands.set(sl, l);
    for (const l of cands.values()) l.sort((a, b) => b.score - a.score);
    const used = new Set(), result = {};
    const take = sl => { const l = cands.get(sl) || []; return l.find(c => !used.has(c.id) && c.score > 0) || l.find(c => !used.has(c.id)); };
    const altFor = (sl, p) => { if (!p || !(p.info.rep || isFactionSource(p.id))) return null;
      return (cands.get(sl) || []).find(c => c.id !== p.id && !used.has(c.id) && !(c.info.rep || isFactionSource(c.id)) && c.score > 0) || null; };
    const put = (sl, c) => { used.add(c.id); const a = altFor(sl, c); result[sl] = { pick: mkPick(c, level, token, faction, ex), alt: a ? mkPick(a, level, token, faction, ex) : null }; };
    for (const sl of [1, 2, 3, 15, 5, 9, 10, 6, 7, 8, 11, 12, 13, 14, 18]) { const p = take(sl); if (p) put(sl, p); }
    const mh = cands.get(16) || [], oh = cands.get(17) || [];
    let bestMH, bestTwo;
    for (const c of mh) { if (c.info.loc === 'TWOHWEAPON') bestTwo = bestTwo || c; else bestMH = bestMH || c; if (bestMH && bestTwo) break; }
    const bestOH = oh.find(c => !bestMH || c.id !== bestMH.id);
    const one = (bestMH ? bestMH.score : 0) + (bestOH ? bestOH.score : 0), two = bestTwo ? bestTwo.score : 0;
    if (bestTwo && (two * (cdef.dual ? 0.6 : 1) >= one || !bestMH)) put(16, bestTwo);
    else { if (bestMH) put(16, bestMH); if (bestOH) put(17, bestOH); }
    return result;
  }
  // ------------------------------------------------------------ precaricamento in background (parte all'avvio dell'app)
  const preload = { state: 'idle', loaded: 0, total: 0, boost: false, queue: [], qpos: 0, active: 0, retry: [], tries: new Map(), onProgress: null };
  const pre = preload;
  function preSpawn() {
    const target = pre.boost ? 10 : 3;
    while (pre.active < target && pre.qpos < pre.queue.length) {
      pre.active++;
      (async () => {
        while (pre.qpos < pre.queue.length && pre.active <= (pre.boost ? 10 : 3)) {
          const id = pre.queue[pre.qpos++];
          try { await getInfo(id); pre.loaded++; }
          catch (_) { const n = (pre.tries.get(id) || 0) + 1; pre.tries.set(id, n); if (n < 3) pre.retry.push(id); else pre.loaded++; }
          if (pre.onProgress && pre.loaded % 20 === 0) pre.onProgress(pre);
        }
        pre.active--;
        if (!pre.active && pre.qpos >= pre.queue.length) {
          if (pre.retry.length) { pre.queue = pre.retry; pre.retry = []; pre.qpos = 0; setTimeout(preSpawn, 3000); }
          else { pre.state = 'done'; pre.onProgress && pre.onProgress(pre); }
        }
      })();
    }
  }
  preload.start = function (last) {
    if (pre.state !== 'idle') return;
    pre.state = 'loading';
    const ids = [...index.keys()], first = new Set();
    // prima gli oggetti utili all'ultima build usata, poi tutto il resto
    if (last && CLASSES[last.cls]) for (const id of ids) if (pickSource(id, last.level || 60, last.cls, last.faction || '')) first.add(id);
    pre.queue = [...first, ...ids.filter(id => !first.has(id))];
    pre.total = pre.queue.length; pre.qpos = 0;
    preSpawn();
  };
  preload.setBoost = on => { pre.boost = !!on; if (on) { if (pre.state === 'idle') pre.start(); else preSpawn(); } };

  // la generazione e' un "job" globale: cambiando scheda non si ferma e non riparte da zero
  const jobs = { current: null };
  function startBuild(token, roleIdx, level, faction, opts) {
    const key = [token, roleIdx, level, faction, optKey(opts)].join('|');
    const cur = jobs.current;
    if (cur && cur.key === key && !cur.finished) return cur;
    const job = { key, token, roleIdx, level, faction, opts, finished: false, done: 0, total: 0, onProgress: null, result: null, error: null };
    job.promise = build(token, roleIdx, level, faction, (d, n) => { job.done = d; job.total = n; job.onProgress && job.onProgress(job); }, opts)
      .then(r => { job.result = r; job.entry = { cls: token, role: roleIdx, level, faction, opts, slots: r.slots, skipped: r.skipped }; saveHist(job.entry); return r; }, e => { job.error = e; throw e; })
      .finally(() => { job.finished = true; pre.boost = false; });
    job.promise.catch(() => {});
    jobs.current = job;
    return job;
  }
  const exOf = o => o ? { faction: o.rep === false, pvp: o.pvp === false, craft: o.craft === false, world: o.world === false, event: o.event === false } : null;
  const optKey = o => o ? [o.rep !== false ? 1 : 0, o.pvp !== false ? 1 : 0, o.craft !== false ? 1 : 0, o.world !== false ? 1 : 0, o.event !== false ? 1 : 0].join('') : '11111';
  let gen = 0;
  async function build(token, roleIdx, level, faction, onStatus, opts) {
    const ex = exOf(opts);
    const my = ++gen;
    preload.setBoost(true);
    const cdef = CLASSES[token], w = cdef.roles[roleIdx][2];
    const ids = [];
    for (const id of index.keys()) if (pickSource(id, level, token, faction, ex)) ids.push(id);
    let done = 0, skipped = 0;
    const cands = new Map(), lows = new Map();
    await pool(ids, 10, async id => {
      if (gen !== my) return;
      let info;
      try { info = await getInfo(id); } catch (e) { skipped++; return; }
      if (++done % 25 === 0) onStatus && onStatus(done, ids.length);
      if (!info) return;
      const el = eligible(id, info, cdef, token, level, faction, ex); if (!el) return;
      const target = el.low ? lows : cands;
      for (const sl of el.slots) { if (!target.has(sl)) target.set(sl, []); target.get(sl).push({ id, info, score: score(info, w, sl) * el.mult }); }
    });
    if (gen !== my) throw new Error('cancelled');
    return { slots: finish(token, roleIdx, level, faction, cands, lows, ex), skipped, total: ids.length };
  }

  // ------------------------------------------------------------ storico
  const H_KEY = 'abHist';
  const hist = () => { try { return JSON.parse(localStorage.getItem(H_KEY) || '[]'); } catch (_) { return []; } };
  const shareCode = e => 'AB1|' + e.cls + '|' + (e.role + 1) + '|' + e.level + '|' +
    SLOTS.map(s => s[0]).filter(sl => e.slots[sl] && e.slots[sl].pick).map(sl => sl + ':' + e.slots[sl].pick.id).join(',');
  async function importCode(code) {
    const m = String(code || '').match(/AB1\|([A-Z]+)\|(\d+)\|(\d+)\|([\d:,]*)/);
    if (!m || !CLASSES[m[1]]) return null;
    const cls = m[1], role = +m[2] - 1, level = +m[3];
    const slots = {};
    for (const [, sl, id] of m[4].matchAll(/(\d+):(\d+)/g)) {
      let info; try { info = await getInfo(+id); } catch (_) { info = null; }
      if (!info) continue;
      slots[+sl] = { pick: { id: +id, name: info.n, q: info.q, twoHand: info.loc === 'TWOHWEAPON', ilvl: info.i, score: 0, rep: !!info.rep,
        src: pickSource(+id, level, cls, '', {}) || (index.get(+id) || [])[0] || null } };
    }
    return { cls, role, level, faction: '', opts: {}, slots, skipped: 0 };
  }
  function saveHist(entry) {
    const key = [entry.cls, entry.role, entry.level, entry.faction, optKey(entry.opts)].join('|');
    const l = hist().filter(e => e.key !== key);
    l.unshift({ ...entry, key, ts: Date.now() });
    try { localStorage.setItem(H_KEY, JSON.stringify(l.slice(0, 40))); } catch (_) {}
  }

  return { shareCode, importCode, optKey, L, T, CLASSES, CLASS_ORDER, cname, slotName, SLOTS, index, build, startBuild, jobs, preload, hist, saveHist, sourceText, getInfo, pickSource, sourceAvailable, pool, dkey, H_KEY };
})();
