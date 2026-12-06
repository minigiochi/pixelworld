// Interfaccia bilingue. I nomi degli oggetti NON si traducono: i dati arrivano sempre in inglese (en_US).
const LANG = (() => {
  let l = ''; try { l = localStorage.getItem('lang') || ''; } catch (_) {}
  return l === 'it' || l === 'en' ? l : ((navigator.language || 'en').toLowerCase().startsWith('it') ? 'it' : 'en');
})();
const _D = {
  'nav.search': ['Cerca', 'Search'], 'nav.builder': ['Builder', 'Builder'], 'nav.compare': ['Confronta', 'Compare'], 'nav.settings': ['Impostazioni', 'Settings'],
  'home.tagline': ['Il tuo database personale di World of Warcraft', 'Your personal World of Warcraft database'],
  'home.ph': ['Cerca per nome (in inglese)…', 'Search by name…'], 'home.search': ['Cerca', 'Search'],
  'kind.items': ['Oggetti', 'Items'], 'kind.spells': ['Incantesimi', 'Spells'],
  'kind.item': ['Oggetto', 'Item'], 'kind.spell': ['Incantesimo', 'Spell'], 'kind.quest': ['Missione', 'Quest'], 'kind.npc': ['PNG', 'NPC'],
  'home.byId': ['Apri per ID', 'Open by ID'], 'home.idPh': ['ID, es. 19019', 'ID, e.g. 19019'], 'home.open': ['Apri', 'Open'],
  'home.tileB': ['Oggetti consigliati per classe e livello', 'Recommended gear by class and level'],
  'home.tileC': ['Due oggetti a confronto', 'Two items side by side'], 'home.none': ['Nessun risultato.', 'No results.'],
  'lvl': ['liv.', 'lvl'], 'item.ilvl': ['Livello oggetto', 'Item level'], 'item.req': ['Richiede liv.', 'Requires level'],
  'item.sell': ['Prezzo di vendita', 'Sell price'], 'item.cmp': ['Confronta con un altro', 'Compare with another'],
  'money.g': ['o', 'g'], 'money.s': ['a', 's'], 'money.c': ['r', 'c'],
  'quest.idOnly': ['Apri una missione dall\'ID: <code>#/quest/ID</code> (l\'API Blizzard non permette la ricerca per nome).', 'Open a quest by ID: <code>#/quest/ID</code> (the Blizzard API cannot search quests by name).'],
  'quest.level': ['Livello', 'Level'], 'quest.rewards': ['Ricompense', 'Rewards'], 'quest.money': ['Denaro', 'Money'], 'quest.xp': ['Esperienza', 'Experience'],
  'cmp.title': ['Confronta oggetti', 'Compare items'], 'cmp.a': ['ID oggetto A', 'Item A ID'], 'cmp.b': ['ID oggetto B', 'Item B ID'],
  'cmp.weights': ['Pesi statistiche (opzionale)', 'Stat weights (optional)'], 'cmp.sub': ['Assegna un peso a ogni statistica per ottenere un punteggio (predefinito 1).', 'Give each stat a weight to get a score (default 1).'],
  'cmp.go': ['Confronta', 'Compare'], 'cmp.diff': ['Diff (B−A)', 'Diff (B−A)'], 'cmp.score': ['Punteggio', 'Score'],
  'b.title': ['Builder', 'Builder'], 'b.sub': ['Scegli classe e livello: ti consiglio l\'oggetto migliore per ogni slot.', 'Pick a class and level: I recommend the best item for each slot.'],
  'b.forever': ['World of Warcraft: Forever · livello massimo 60. ', 'World of Warcraft: Forever · level cap 60. '],
  'b.level': ['Livello', 'Level'], 'b.primary': ['Stat primaria', 'Primary stat'], 'b.go': ['Consiglia', 'Recommend'],
  'b.wait': ['Cerco gli oggetti migliori… la prima volta può richiedere qualche decina di secondi.', 'Finding the best items… the first time can take a few dozen seconds.'],
  'b.lv': ['livello', 'level'], 'b.approx': ['≈ = scelta approssimativa: per questo slot non c\'erano oggetti perfetti per la tua classe.', '≈ = approximate pick: no perfect item for your class was found for this slot.'],
  'b.warn': ['Nota dalla ricerca', 'Search note'], 'b.horde': ['Orda', 'Horde'], 'b.alliance': ['Alleanza', 'Alliance'],
  'b.noItems': ['Nessun oggetto trovato. Controlla in ⚙ Impostazioni versione e namespace ("Prova connessione").', 'No items found. Check version and namespace in ⚙ Settings ("Test connection").'],
  'race.none': ['Nessuna razza (tutti gli oggetti)', 'No race (all items)'], 'race.skyH': ['Skyborne Orda · Windshaper (Sciamano)', 'Skyborne Horde · Windshaper (Shaman)'],
  'race.skyA': ['Skyborne Alleanza · High-Order Skyborne (Mago)', 'Skyborne Alliance · High-Order Skyborne (Mage)'],
  'slot.HEAD': ['Testa', 'Head'], 'slot.NECK': ['Collo', 'Neck'], 'slot.SHOULDER': ['Spalle', 'Shoulders'], 'slot.CLOAK': ['Mantello', 'Back'],
  'slot.CHEST': ['Petto', 'Chest'], 'slot.WRIST': ['Polsi', 'Wrists'], 'slot.HAND': ['Mani', 'Hands'], 'slot.WAIST': ['Cintura', 'Waist'],
  'slot.LEGS': ['Gambe', 'Legs'], 'slot.FEET': ['Piedi', 'Feet'], 'slot.FINGER': ['Anelli', 'Rings'], 'slot.TRINKET': ['Monili', 'Trinkets'],
  'slot.WEAPON': ['Arma', 'Weapon'], 'slot.RANGED': ['A distanza', 'Ranged'], 'slot.OFFHAND': ['Mano secondaria', 'Off hand'],
  'class.WARRIOR': ['Guerriero', 'Warrior'], 'class.PALADIN': ['Paladino', 'Paladin'], 'class.DEATHKNIGHT': ['Cavaliere della Morte', 'Death Knight'],
  'class.HUNTER': ['Cacciatore', 'Hunter'], 'class.SHAMAN': ['Sciamano', 'Shaman'], 'class.EVOKER': ['Evocatore', 'Evoker'], 'class.ROGUE': ['Ladro', 'Rogue'],
  'class.MONK': ['Monaco', 'Monk'], 'class.DRUID': ['Druido', 'Druid'], 'class.DEMONHUNTER': ['Cacciatore di Demoni', 'Demon Hunter'],
  'class.PRIEST': ['Sacerdote', 'Priest'], 'class.MAGE': ['Mago', 'Mage'], 'class.WARLOCK': ['Stregone', 'Warlock'],
  'stat.STRENGTH': ['Forza', 'Strength'], 'stat.AGILITY': ['Agilità', 'Agility'], 'stat.INTELLECT': ['Intelletto', 'Intellect'], 'stat.STAMINA': ['Tempra', 'Stamina'],
  'stat.CRIT_RATING': ['Critico', 'Crit'], 'stat.HASTE_RATING': ['Celerità', 'Haste'], 'stat.MASTERY_RATING': ['Maestria', 'Mastery'], 'stat.VERSATILITY': ['Versatilità', 'Versatility'],
  'stat.SPIRIT': ['Spirito', 'Spirit'], 'stat.ATTACK_POWER': ['Potenza d\'attacco', 'Attack Power'], 'stat.SPELL_POWER': ['Potere magico', 'Spell Power'],
  'stat.HEALING_POWER': ['Potere curativo', 'Healing Power'], 'stat.MANA_REGENERATION': ['Rigenerazione mana', 'Mana Regeneration'],
  's.title': ['Impostazioni', 'Settings'], 's.lang': ['Lingua dell\'interfaccia', 'Interface language'],
  's.langNote': ['I nomi degli oggetti restano sempre in inglese (originali).', 'Item names always stay in English (original).'],
  's.game': ['Versione del gioco', 'Game version'], 's.retail': ['Retail (versione attuale)', 'Retail (current version)'],
  's.ns': ['Prefisso namespace API (avanzato)', 'API namespace prefix (advanced)'],
  's.nsNote': ['Per Forever il namespace non è documentato: usa "Prova connessione" per vedere quali rispondono.', 'The Forever namespace is undocumented: use "Test connection" to see which ones respond.'],
  's.creds': ['Credenziali Blizzard (senza PC)', 'Blizzard credentials (no PC needed)'],
  's.credsNote': ['Crea gratis un client su <b>develop.battle.net/access/clients</b>. Restano salvati solo su questo dispositivo.', 'Create a free client at <b>develop.battle.net/access/clients</b>. They are stored only on this device.'],
  's.server': ['Server ArcanoDB (opzionale)', 'ArcanoDB server (optional)'], 's.serverPh': ['http://IP-DEL-PC:3000 (vuoto = standalone)', 'http://PC-IP:3000 (empty = standalone)'],
  's.save': ['Salva', 'Save'], 's.test': ['Prova connessione', 'Test connection'], 's.result': ['Risultato', 'Result'],
  's.pick': ['Scrivi sopra, in "Prefisso namespace", quello con ✓ che corrisponde al gioco che vuoi, poi premi Salva.', 'Enter the one marked ✓ that matches your game in "API namespace prefix" above, then press Save.'],
  's.ns2': ['Namespace', 'Namespace'], 's.outcome': ['Esito', 'Result'], 's.responds': ['risponde', 'responds'],
  'err.creds': ['Apri ⚙ Impostazioni e inserisci le tue credenziali Blizzard (Client ID e Secret).', 'Open ⚙ Settings and enter your Blizzard credentials (Client ID and Secret).'],
  'err.badCreds': ['Credenziali Blizzard non valide: controlla Client ID e Secret in ⚙ Impostazioni', 'Invalid Blizzard credentials: check Client ID and Secret in ⚙ Settings'],
  'err.notFound': ['Non trovato', 'Not found'], 'err.api': ['Errore API Blizzard', 'Blizzard API error'], 'err.req': ['Richiesta non valida', 'Invalid request'],
  'err.noSearch': ['Inserisci un nome da cercare.', 'Enter a name to search.']
};
function t(k, ...a) {
  const e = _D[k]; let s = e ? e[LANG === 'it' ? 0 : 1] : k;
  a.forEach((v, i) => { s = s.replace('{' + i + '}', v); });
  return s;
}
document.documentElement.lang = LANG;
