#!/usr/bin/env python3
"""Genera ArcanoFarm/Data.lua dai dati di Pages.lua (istanze: boss/trash + id oggetti)."""
import sys, json, lupa
l = lupa.LuaRuntime(unpack_returned_tuples=True)
AB = l.eval("{}")
l.eval("function(f,t) local fn=loadfile(f) fn('x',t) end")(sys.argv[1], AB)
RAID = ("molten core", "blackwing", "onyxia", "zul'gurub", "ahn'qiraj", "naxxramas")
P = AB["PAGES"]
out = ["-- Generato da tools/build_farm.py (dati AtlasLoot Forever GPLv2 + Dungeon Master GPLv3)",
       "local ADDON, AF = ...", "AF.PLACES = {"]
seen = set()
for i in range(1, len(P) + 1):
    p = P[i]
    if p["k"] != "dungeon" or not p["l"]: continue
    name = str(p["n"])
    if name in seen: continue
    seen.add(name)
    mn, mx = int(p["l"][2] or 0), int(p["l"][3] or 0)
    boss, trash = [], []
    g = p["g"]
    for j in range(1, len(g) + 1):
        gr = g[j]
        k = str(gr["k"])
        ids = [int(gr["i"][x]) for x in range(1, len(gr["i"]) + 1)]
        if not ids: continue
        if k == "b": boss.append(ids)
        elif k == "t": trash += ids
    if not boss and not trash: continue
    raid = any(r in name.lower() for r in RAID)
    out.append('{n=%s,min=%d,max=%d,raid=%s,b={%s},t={%s}},' % (
        json.dumps(name), mn, mx, "true" if raid else "false",
        ",".join("{" + ",".join(map(str, b)) + "}" for b in boss), ",".join(map(str, trash))))
out.append("}")
open(sys.argv[2], "w").write("\n".join(out) + "\n")
print(len(seen), "luoghi")
