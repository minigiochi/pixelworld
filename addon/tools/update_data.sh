#!/usr/bin/env bash
# Aggiorna il database incorporato (addon + APK) dopo un nuovo AtlasLoot / Dungeon Master.
# Uso: tools/update_data.sh <cartella addon AtlasLoot> <cartella DungeonMaster>
# Richiede: python3 e `pip install lupa`
set -euo pipefail
AL="${1:?cartella con AtlasLootClassic*}"; DM="${2:?cartella DungeonMaster}"
HERE="$(cd "$(dirname "$0")" && pwd)"
python3 -I "$HERE/build_pages.py" "$AL" "$DM" "$HERE/../ArcanoBuilder/Pages.lua"
python3 -I "$HERE/pages_to_js.py" "$HERE/../ArcanoBuilder/Pages.lua" "$HERE/../../arcanodb/public/pages.js"
(cd "$HERE/.." && rm -f ArcanoBuilder.zip && zip -qr ArcanoBuilder.zip ArcanoBuilder)
echo "Fatto: Pages.lua, pages.js e ArcanoBuilder.zip aggiornati."
