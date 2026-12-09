#!/usr/bin/env python3
"""Converte ArcanoBuilder/Pages.lua nel file JS usato dall'APK (arcanodb/public/pages.js), risolvendo i nomi delle zone.
Uso: python3 -I pages_to_js.py <Pages.lua> <pages.js>"""
import sys, re, json
from lupa import LuaRuntime
AREAS = {717: "Stormwind Stockades", 718: "Wailing Caverns", 719: "Blackfathom Deeps", 721: "Gnomeregan", 722: "Razorfen Downs",
         491: "Razorfen Kraul", 2437: "Ragefire Chasm", 2100: "Maraudon", 209: "Shadowfang Keep", 2057: "Scholomance",
         2017: "Stratholme", 1584: "Blackrock Depths", 1581: "Deadmines", 1337: "Uldaman", 1176: "Zul'Farrak",
         796: "Scarlet Monastery", 2557: "Dire Maul", 3428: "Temple of Ahn'Qiraj", 1977: "Zul'Gurub"}
def res(s):
    return re.sub(r"@A(\d+)", lambda m: AREAS.get(int(m.group(1)), "Area " + m.group(1)), s)
l = LuaRuntime()
AB = l.eval("function(c) local AB={} local fn=assert(load(c,'P')) fn('X',AB) return AB end")(open(sys.argv[1], encoding="utf-8").read())
def lst(t): return [t[i] for i in range(1, len(t) + 1)] if t is not None else []
out = []
for p in lst(AB["PAGES"]):
    g = []
    for x in lst(p["g"]):
        d = {"n": res(str(x["n"])), "i": [int(v) for v in lst(x["i"])]}
        for k in ("k", "np", "f", "c"):
            if x[k] not in (None, ""): d[k] = str(x[k]) if k != "np" or isinstance(x[k], str) else int(x[k])
        for k in ("q", "m", "ql", "l"):
            if x[k]: d[k] = int(x[k])
        g.append(d)
    out.append({"s": str(p["s"]), "k": str(p["k"]), "n": res(str(p["n"])), "l": [int(v) for v in lst(p["l"])], "g": g})
open(sys.argv[2], "w", encoding="utf-8").write("// Generato da addon/tools/pages_to_js.py (dati AtlasLoot Forever GPLv2 + Dungeon Master GPLv3)\nconst AB_PAGES=" + json.dumps(out, separators=(",", ":"), ensure_ascii=False) + ";\n")
print(len(out), "pages")
