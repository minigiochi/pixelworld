# ArcanoBuilder (addon WoW Forever)

Copia la cartella `ArcanoBuilder` in `_forever_/Interface/AddOns/`.
**Non richiede piu' AtlasLoot ne' Dungeon Master**: i loro dati (boss, loot, missioni, reputazioni, professioni, PvP, collezioni) sono incorporati in `Pages.lua`.
AtlasLoot resta facoltativo: se presente, funzionano anche i pulsanti dei Preferiti.

- `/ab` apre la finestra: classe, ruolo, livello -> **Genera**
- Per ogni slot: oggetto, fonte (dungeon/boss, professione, reputazione) sulla riga sotto, alternativa senza reputazione
- Clic su un oggetto = apre la finestra **Database** di ArcanoBuilder sul boss / missione / reputazione giusti, con il nome che lampeggia in un rettangolo; Ctrl+clic = fonte successiva
- Pulsante **Database** (o `/ab db`) = sfoglia dungeon, missioni, reputazioni, professioni, PvP, collezioni
- Pulsante **WH** = link Wowhead da copiare (funzione separata)
- Classe e specializzazione si scelgono da un elenco
- **Aggiungi ai Preferiti** (solo se AtlasLoot e' installato) inserisce gli oggetti nella lista attiva dei Preferiti di AtlasLoot (anche come oggetti principali per slot)
- Anteprima 3D del personaggio che stai giocando (trascina per ruotare, rotellina = zoom)
- Pulsante IT/EN; nomi oggetti sempre quelli del client

Se vedi errori: `/console scriptErrors 1` e segnalali.

## Fonti oggetti
Il database incorporato `Pages.lua` e' generato offline da AtlasLoot Forever (GPLv2) e Dungeon Master (MalkDev, GPLv3) con:
`python3 -I tools/build_pages.py <cartella addon AtlasLoot> <cartella DungeonMaster> ArcanoBuilder/Pages.lua`
(`tools/extract_al.py` + `tools/al_env.py` leggono i file di AtlasLoot in un ambiente Lua simulato; richiede `pip install lupa`).
Le fonti di Dungeon Master hanno la precedenza (livelli di dungeon/missioni autorevoli). Dati derivati da software GPL: uso personale/privato, mantenere le licenze se ridistribuito.

## Precaricamento
All'avvio (8 s dopo l'accesso) l'addon carica in background i dati degli oggetti, con pochi scatti, anche a finestra chiusa. All'apertura riprende da dove era; con **Genera** il caricamento accelera e non si ferma se chiudi la finestra. I dati restano in cache tra le sessioni.

## Velocita' di caricamento
`/ab speed fast|normal|smooth` (predefinito normal): piu' veloce = piu' lavoro per frame (piu' scatti); smooth = piu' lento ma fluido. Dopo la prima generazione i dati sono in cache e il caricamento e' molto piu' rapido.

## Storico
Ogni build generata viene salvata (account-wide, ultime 40, una per classe/ruolo/livello). Pulsante **Storico** = ricarica istantanea; all'apertura dell'addon si ricarica l'ultima build. Resta salvata tra sessioni e personaggi.

Nota: le liste "Professioni" di AtlasLoot contengono ID di incantesimi di creazione; l'addon li converte nell'oggetto creato con `AtlasLoot.Data.Profession.GetCreatedItemID`.

## Confronto, "Da ottenere" e diagnosi
- Sotto il nome di ogni slot compare il confronto con l'oggetto equipaggiato: `+12%` / `-8%` / `nuovo` (slot vuoto) / `=` (gia' equipaggiato). Anelli e monili si confrontano con quello peggiore.
- Pulsante **Da ottenere** (sotto l'anteprima 3D): elenco degli oggetti consigliati che non hai, raggruppati per fonte (dungeon, missione, reputazione...). Clic = apre la pagina del Database.
- `/ab diag`: stato dell'indice, precaricamento e ultima build (scarti per motivo, candidati per slot, slot vuoti).
- `/ab why <id|nome>`: perche' un oggetto e' (o non e') suggerito: fonti, disponibilita', opzioni, idoneita', punteggio.
- Pulsante **Esporta** (o `/ab export`): la build come testo da copiare (Ctrl+C) e incollare in chat/forum.
- `tools/update_data.sh <AtlasLoot> <DungeonMaster>` rigenera in un colpo `Pages.lua`, `pages.js` (APK) e lo zip.
- Pulsante **Pesi statistiche**: modifica il peso di ogni statistica per la classe/ruolo scelti (es. piu' Colpire o piu' Tempra). I valori modificati sono evidenziati, tra parentesi c'e' il valore base; **Ripristina tutti** torna ai pesi originali. Dopo la modifica premi **Genera**. I pesi sono salvati per classe e ruolo.

## Alternative per slot (pulsante "Alt")
Per ogni slot (tranne armi) il builder calcola i 2 oggetti successivi migliori. Il pulsante **Alt** accanto a WH alterna l'oggetto con il prossimo; l'anteprima e lo storico si aggiornano di conseguenza.

## Preset opzioni
Tre pulsanti **1 2 3** (in alto a destra, riga delle opzioni): click = carica il preset, Shift+click = salva le caselle attuali (reputazione, PvP, professioni, world drop, eventi).

## Obiettivi
Tasto destro su un oggetto del builder = aggiungi/togli dagli obiettivi. Il pulsante **Obiettivi** (o `/ab goals`) li elenca raggruppati per fonte; `/ab goals clear` svuota la lista. Salvati in SavedVariables.

## APK: "Da ottenere per fonte"
Sotto ogni build l'APK mostra una sezione comprimibile con gli oggetti raggruppati per fonte e una spunta "già posseduto" (salvata sul telefono).

## Condividi build (codice)
L'export termina con una riga `Codice: AB1|CLASSE|ruolo|livello|slot:id,...`. Nell'addon `/ab import <codice>` la carica; nell'APK c'e' la sezione "Condividi" sotto la build e un campo "Importa" in cima. Il formato e' lo stesso, quindi addon e APK sono compatibili.
