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

## App Android (APK)
L'app è un guscio Capacitor che carica l'interfaccia e parla con il **tuo server ArcanoDB**
(le credenziali Blizzard restano sul server, non nell'APK).
1. Il workflow `.github/workflows/arcanodb-apk.yml` costruisce l’APK a ogni modifica di `arcanodb/`.
2. Scheda **Actions → Build APK → Run workflow**. Dopo qualche minuto scarica `ArcanoDB-apk` (contiene `app-debug.apk`).
3. Installa l'APK sul telefono (consenti "origini sconosciute").
4. Avvia `npm start` sul PC; al riavvio stampa l'indirizzo per il telefono (stessa rete Wi-Fi).
5. Nell'app apri ⚙ Impostazioni e inserisci quell'indirizzo, es. `http://192.168.1.20:3000`.

Alternativa senza APK: apri lo stesso indirizzo in Chrome sul telefono → menu → "Aggiungi a schermata Home" (PWA).

> Nota: in questo repository l'APK compilata è nella sezione **Releases** (`ArcanoDB APK`) oltre che negli artifact di Actions.
