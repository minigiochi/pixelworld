# ArcanoFarm

Pianificatore gold per WoW Forever (addon separato; legge gli obiettivi di ArcanoBuilder se installato).

- `/af` apre la finestra: classifica gold/ora, **Piano** (riempie 1-4 ore con i luoghi migliori), sessioni (`/af start`, `/af stop` o pulsante).
- Filtri: Dungeon, Raid, Raccolta (Mining/Herbalism), ignora livello, solo luoghi con i miei obiettivi (ArcanoBuilder).
- `/af price <idOggetto> <oro>` imposta un prezzo manuale (es. valore d'asta). Senza, si usa il prezzo di vendita al mercante.

**Sono stime**: i drop rate non sono noti (boss = 1.5 x media del loro loot, trash = 5 x media), durata fissa 30 min dungeon / 90 raid, raccolta 70 nodi/ora, abilita' stimata dal livello se non leggibile. Le zone di raccolta sono da conoscenza generale e approssimate. Nessuna coordinata di mappa, nessuna lettura dell'asta, reputazione non ancora inclusa.

Dati luoghi: `python3 tools/build_farm.py ArcanoBuilder/Pages.lua ArcanoFarm/Places.lua` (AtlasLoot GPLv2 + Dungeon Master GPLv3).
