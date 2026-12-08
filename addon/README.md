# ArcanoBuilder (addon WoW Forever)

Copia la cartella `ArcanoBuilder` in `_forever_/Interface/AddOns/` (accanto ad AtlasLootClassic).
Richiede AtlasLoot Forever (non ne copia i dati: li legge a runtime).

- `/ab` apre la finestra: classe, ruolo, livello -> **Genera**
- Per ogni slot: oggetto, fonte (dungeon/boss, professione, reputazione) sulla riga sotto, alternativa senza reputazione
- Clic su un oggetto = apre la sua pagina in Dungeon Master (boss/missione) o AtlasLoot; Ctrl+clic = l'altra
- Pulsante **WH** = link Wowhead da copiare (funzione separata)
- Classe e specializzazione si scelgono da un elenco
- **Aggiungi ai Preferiti** inserisce gli oggetti nella lista attiva dei Preferiti di AtlasLoot (anche come oggetti principali per slot)
- Anteprima 3D del personaggio che stai giocando (trascina per ruotare, rotellina = zoom)
- Pulsante IT/EN; nomi oggetti sempre quelli del client

Se vedi errori: `/console scriptErrors 1` e segnalali.

## Fonti oggetti
1. Dati di **Dungeon Master** (boss, mob comuni, ricompense missioni) incorporati in `DMData.lua`: generati con `tools/extract_dm.py` (Dungeon Master, MalkDev, GPLv3). Per aggiornarli: `python3 -I tools/extract_dm.py <cartella DungeonMaster> ArcanoBuilder/DMData.lua`.
2. **AtlasLoot Forever** letto a runtime (dungeon, professioni, reputazione, PvP, collezioni).
Le fonti di Dungeon Master hanno la precedenza, perche' alcune liste AtlasLoot contengono ID sbagliati (es. Backwood Helm nella sartoria).

## Velocita' di caricamento
`/ab speed fast|normal|smooth` (predefinito normal): piu' veloce = piu' lavoro per frame (piu' scatti); smooth = piu' lento ma fluido. Dopo la prima generazione i dati sono in cache e il caricamento e' molto piu' rapido.

## Storico
Ogni build generata viene salvata (account-wide, ultime 40, una per classe/ruolo/livello). Pulsante **Storico** = ricarica istantanea; all'apertura dell'addon si ricarica l'ultima build. Resta salvata tra sessioni e personaggi.

Nota: le liste "Professioni" di AtlasLoot contengono ID di incantesimi di creazione; l'addon li converte nell'oggetto creato con `AtlasLoot.Data.Profession.GetCreatedItemID`.
