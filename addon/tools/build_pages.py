#!/usr/bin/env python3
"""Genera ArcanoBuilder/Pages.lua: database incorporato (AtlasLoot Forever GPLv2 + Dungeon Master GPLv3).
Uso: python3 -I build_pages.py <cartella con gli addon AtlasLoot> <cartella DungeonMaster> <output Pages.lua>"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lupa import LuaRuntime
import extract_al

alroot, dmroot, out = sys.argv[1], sys.argv[2], sys.argv[3]

# ------------------------------------------------------------ Dungeon Master
lua = LuaRuntime(unpack_returned_tuples=True)
ns = lua.eval("setmetatable({}, {__index=function(t,k) return nil end})")
ns["L"] = lua.eval("setmetatable({}, {__index=function(t,k) return k end, __call=function(t,k) return k end})")
for f in ("Data.lua", "TrashData.lua", "Curated.lua"):
    chunk = lua.eval("function(code, name) return load(code, name) end")(open(os.path.join(dmroot, f), encoding="utf-8").read(), f)
    chunk("DungeonMaster", ns)

def tolist(t):
    return [t[i] for i in range(1, len(t) + 1)] if t is not None else []

def ids(t):
    return [int(x) for x in tolist(t) if isinstance(x, (int, float)) and x > 100]

dung = {int(i): d for i, d in ns["dungeons"].items()}
pages = []
dmpage = {}
for inst in sorted(dung):
    d = dung[inst]
    page = {"src": "dm", "kind": "dungeon", "key": "dm%d" % inst, "name": str(d["name"]),
            "lvl": [int(d["min"] or 0), int(d["min"] or 0), int(d["max"] or 0)], "groups": []}
    bosses = tolist(d["bosses"])
    cur = ns["curatedDungeons"][inst] if ns["curatedDungeons"] is not None else None
    if cur is not None and cur["bosses"] is not None:
        bosses += tolist(cur["bosses"])
    for b in bosses:
        it = ids(b["loot"])
        if it:
            page["groups"].append({"k": "b", "n": str(b["name"]), "items": it})
    tl = ns["trashLoot"][inst] if ns["trashLoot"] is not None else None
    it = ids(tl)
    if it:
        page["groups"].append({"k": "t", "n": "Trash", "items": it})
    pages.append(page)
    dmpage[inst] = page

qdata = {}
FIELDS = ("name", "instance", "npc", "level", "minLevel", "faction", "classes", "choices", "rewards", "dungeon")
for src in (ns["data"], ns["curated"]):
    if src is None:
        continue
    for q, row in src.items():
        cur = qdata.setdefault(int(q), {})
        for k in FIELDS:
            if row[k] is not None:
                cur[k] = row[k]
world = {"src": "dm", "kind": "quests", "key": "dmq", "name": "Quests", "lvl": [], "groups": []}
byname = {}
for q, row in sorted(qdata.items()):
    it = ids(row.get("choices")) + ids(row.get("rewards"))
    it = list(dict.fromkeys(it))
    if not it:
        continue
    inst = row.get("instance")
    page = dmpage.get(int(inst)) if inst is not None else None
    if page is None and row.get("dungeon") is not None:
        page = next((p for p in pages if p["src"] == "dm" and p["name"] == str(row["dungeon"])), None)
    classes = ",".join(str(x) for x in tolist(row["classes"])) if row.get("classes") is not None else ""
    g = {"k": "q", "n": str(row.get("name", "?")), "items": it, "q": q, "npc": str(row.get("npc", "") or ""),
         "m": int(row.get("minLevel") or 0), "ql": int(row.get("level") or 0),
         "f": str(row.get("faction") or ""), "c": classes}
    (page or world)["groups"].append(g)
pages.append(world)
pages = [p for p in pages if p["groups"]]
# ------------------------------------------------------------ AtlasLoot
alp = extract_al.extract(alroot)
# raid senza LevelRange in AtlasLoot: livello minimo consigliato (Forever = classic fino a 60)
RAIDMIN = {"MoltenCore": 58, "BlackwingLair": 60, "Onyxia": 58, "Naxxramas": 60, "Zul'Gurub": 56, "TheRuinsofAhnQiraj": 58,
           "TheTempleofAhnQiraj": 60, "WorldBosses": 48, "TheTempleOfAtal'Hakkar": 50}
for p in alp:
    if p["kind"] == "dungeon" and len(p["lvl"]) < 3 and p["key"] in RAIDMIN:
        m = RAIDMIN[p["key"]]
        p["lvl"] = [m, m, 60]
pages += alp

# ------------------------------------------------------------ scrittura
def s(x):
    return '"' + str(x).replace("\\", "\\\\").replace('"', '\\"') + '"'
L = ["-- Generato da tools/build_pages.py. Dati derivati da AtlasLoot Forever (GPLv2) e Dungeon Master (MalkDev, GPLv3).",
     "-- Uso privato/personale. pagina: {s=sorgente,k=tipo,key,n=nome,l={entrata,min,max},g={gruppi}}",
     "-- gruppo: {k=b|t|q,n=nome,i={itemID...}, q=questID,np=npc,m=minLevel,ql=level,f=fazione,c=classi, npc=npcID, l=livello}",
     "local ADDON, AB = ...", "AB.PAGES = {"]
for p in pages:
    L.append("{s=%s,k=%s,key=%s,n=%s,l={%s},g={" % (s(p["src"]), s(p["kind"]), s(p["key"]), s(p["name"]), ",".join(str(x) for x in p["lvl"])))
    for g in p["groups"]:
        f = ["n=" + s(g["n"]), "i={" + ",".join(str(x) for x in g["items"]) + "}"]
        if g.get("k"): f.append("k=" + s(g["k"]))
        if g.get("q"): f.append("q=%d" % g["q"])
        if g.get("npc"): f.append("np=" + s(g["npc"]) if isinstance(g["npc"], str) else "np=%d" % g["npc"])
        if g.get("m"): f.append("m=%d" % g["m"])
        if g.get("ql"): f.append("ql=%d" % g["ql"])
        if g.get("f"): f.append("f=" + s(g["f"]))
        if g.get("c"): f.append("c=" + s(g["c"]))
        if g.get("l"): f.append("l=%d" % g["l"])
        L.append("{" + ",".join(f) + "},")
    L.append("}},")
L.append("}")
open(out, "w", encoding="utf-8").write("\n".join(L) + "\n")
print("pages", len(pages), "groups", sum(len(p["groups"]) for p in pages), "bytes", os.path.getsize(out))
