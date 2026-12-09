# ArcanoDB – il tuo database personale di WoW

Versione privata, ispirata a Wowhead, con dati dalle **API ufficiali Blizzard** (italiano, regione EU).

## Avvio
1. Installa Node.js 18+.
2. Crea un'app su https://develop.battle.net/access/clients e copia Client ID e Secret.
3. `cp .env.example .env` e inserisci le credenziali.
4. `npm install && npm start`
5. Apri http://localhost:3000

## Funzioni
- Ricerca oggetti e incantesimi per nome
- Schede di oggetti, incantesimi, missioni e PNG (per ID)
- Tooltip al passaggio del mouse su qualsiasi link con `data-wh="item:ID"`
- Confronto tra due oggetti con pesi delle statistiche
- Cache su disco (cartella `cache/`): le richieste ripetute non usano l'API

## Note
- L'API non offre ricerca missioni per nome né mappe/posizioni dei PNG: per quelle servirebbero altre fonti.
- Il progetto è per uso personale; non usa grafica, testi o marchi di Wowhead.

## Builder
Pagina **Builder**: scegli classe, livello e statistica primaria; ricevi l'oggetto migliore per ogni slot
(testa, collo, spalle, … anelli, monili, arma, mano secondaria). Il punteggio privilegia la stat primaria,
poi le secondarie (peso 0.7) e la tempra (0.3); gli oggetti con un'altra stat primaria sono esclusi.
È una stima semplice, non una simulazione di spec.

## App Android (APK) – senza PC
L'APK è **standalone**: chiama direttamente le API Blizzard dal telefono (HTTP nativo, nessun problema di CORS)
e tiene la cache sul dispositivo. Non serve alcun server.
1. Scarica `ArcanoDB.apk` dalla sezione Releases del repository e installala.
2. Crea un client gratuito su https://develop.battle.net/access/clients.
3. Nell'app apri ⚙ Impostazioni, incolla Client ID e Secret, scegli regione e lingua, salva.
   Le credenziali restano **solo sul telefono** (non sono nell'APK né nel repository).

Facoltativo: in Impostazioni puoi invece indicare l'indirizzo di un server `npm start` (modalità server).

## World of Warcraft: Forever
In ⚙ Impostazioni scegli la **versione del gioco** (predefinita: Forever). Con Forever/Classic Era il Builder usa le 9 classi
originali, livello massimo 60, armature che cambiano tipo a livello 40, slot "A distanza" e statistiche classiche
(potenza d'attacco, potere magico, Spirito…). Per le razze Skyborne il Builder filtra gli oggetti per fazione.
Il namespace API di Forever non è documentato: usa **Prova connessione** per vedere quale risponde e inseriscilo nel campo "Prefisso namespace".

## Lingue
Interfaccia in **italiano** o **inglese** (pulsante 🌐 in alto o ⚙ Impostazioni). I nomi degli oggetti e i testi dei dati
restano sempre in inglese (originali): per questo la ricerca per nome va fatta in inglese.
Il Builder riempie sempre ogni slot: se non trova l'oggetto perfetto allarga i filtri e lo segna con ≈.

## Origine degli oggetti
Sotto ogni oggetto consigliato compare l'origine, a strati e senza garanzie:
1. **Dungeon/Raid + boss** (solo Retail): da Impostazioni → "Costruisci indice dungeon" (una tantum, poi resta salvato);
2. **Professione**: riconosciuta dal nome della ricetta;
3. altrimenti un'indicazione generica dal tipo di vincolo (drop/missione, mondo/creazione).
L'API Blizzard non fornisce l'origine direttamente, quindi per Forever/Classic ci sono solo i livelli 2 e 3.

## Fonte precisa e Wowhead
- Ogni oggetto ha un link **Wowhead ↗** (per Forever: `wowhead.com/forever/…`). Nell'APK si apre in una scheda interna: il tasto indietro riporta all'app.
- La fonte compare con link interni: **Dungeon/Raid → Boss** (pagine `instance` e `encounter`, con NPC e bottino) oppure **Missione** (pagina quest con ricompense).
  Servono gli indici una tantum in ⚙ Impostazioni (dungeon solo Retail). I dati arrivano dall'API Blizzard: dove non li ha, per esempio Forever, la fonte precisa è il link Wowhead.
- Le pagine oggetto/missione/dungeon/boss/NPC hanno "← Indietro" e, se arrivi dal Builder, "↩ Torna al Builder".

## Aggiornamenti senza reinserire le credenziali
L'APK è firmata sempre con la stessa chiave (`ci/debug.keystore`, chiave di debug pubblica): installala **sopra** la versione precedente
e l'app conserva credenziali e Builder salvato. Le credenziali Blizzard NON vanno mai nel repository né nell'APK.

## Reputazione e pagina iniziale
- Gli oggetti che richiedono reputazione (es. "Requires Revered with …") sono segnalati con 🔒 e, sotto, l'**alternativa migliore senza reputazione** per lo stesso slot.
  Se non se ne trova nessuna, lo dice. Il requisito si legge dai dati dell'oggetto: se l'API non lo riporta, l'oggetto non viene riconosciuto come "a reputazione".
- La pagina iniziale è il **Builder**, primo nella barra di navigazione; la ricerca è la seconda voce.

## ArcanoBuilder nell'APK
Il Builder dell'app usa lo stesso motore dell'addon di WoW (`addon/ArcanoBuilder`): database incorporato (`public/pages.js`, generato con
`addon/tools/pages_to_js.py` da `Pages.lua`), fonti con livelli di dungeon/missioni, filtri di classe/fazione, ruoli, slot mai vuoti,
storico persistente e pagina **Database** (dungeon, missioni, reputazioni, professioni, PvP, collezioni) con evidenziazione lampeggiante.
Le statistiche degli oggetti arrivano dalle API Blizzard e restano in cache sul telefono (la prima generazione e' lenta). Anteprima 3D e spunta "equipaggiato" esistono solo nell'addon.

Precaricamento: appena l'app si apre (e quando torna in primo piano) i dati degli oggetti si caricano in background; **Genera** li accelera. La generazione continua anche se cambi scheda (Impostazioni ecc.) e non riparte da zero.
