#!/usr/bin/env python3
"""Genera ArcanoBuilder/DMData.lua dai dati statici di Dungeon Master (GPLv3, MalkDev).
Uso: python3 -I extract_dm.py <cartella DungeonMaster> <output DMData.lua>"""
import sys, os
from lupa import LuaRuntime
src, out = sys.argv[1], sys.argv[2]
lua = LuaRuntime(unpack_returned_tuples=True)
ns = lua.eval("setmetatable({}, {__index=function(t,k) return nil end})")
L = lua.eval("setmetatable({}, {__index=function(t,k) return k end, __call=function(t,k) return k end})")
ns["L"] = L
for f in ("Data.lua", "TrashData.lua", "Curated.lua"):
    chunk = lua.eval("function(code, name) return load(code, name) end")(open(os.path.join(src, f), encoding="utf-8").read(), f)
    chunk("DungeonMaster", ns)

def tolist(t):
    return [t[i] for i in range(1, len(t) + 1)] if t is not None else []

dung = {}
for inst, d in ns["dungeons"].items():
    dung[int(inst)] = d
sources = {}
def add(item, rec):
    lst = sources.setdefault(int(item), [])
    if rec not in lst and len(lst) < 4:
        lst.append(rec)

for inst, d in dung.items():
    dname = str(d["name"])
    bosses = tolist(d["bosses"])
    cur = ns["curatedDungeons"][inst] if ns["curatedDungeons"] is not None else None
    if cur is not None:
        try:
            for b in tolist(cur["bosses"]) if cur["bosses"] is not None else []:
                bosses.append(b)
        except Exception:
            pass
    for b in bosses:
        for it in tolist(b["loot"]):
            add(it, ("b", dname, str(b["name"]), int(d["min"] or 0), int(d["max"] or 0)))
    for it in tolist(ns["trashLoot"][inst]) if ns["trashLoot"] is not None and ns["trashLoot"][inst] is not None else []:
        add(it, ("t", dname, "", int(d["min"] or 0), int(d["max"] or 0)))

qdata = {}
for q, row in ns["data"].items():
    qdata[int(q)] = dict((k, row[k]) for k in ("name", "instance", "npc", "level", "minLevel", "faction", "classes", "choices", "rewards", "dungeon") if row[k] is not None)
for q, row in (ns["curated"].items() if ns["curated"] is not None else []):
    cur = qdata.setdefault(int(q), {})
    for k in ("name", "instance", "npc", "level", "minLevel", "faction", "classes", "choices", "rewards", "dungeon"):
        if row[k] is not None:
            cur[k] = row[k]
nq = 0
for q, row in qdata.items():
    dn = ""
    inst = row.get("instance")
    if inst is not None and int(inst) in dung:
        dn = str(dung[int(inst)]["name"])
    elif row.get("dungeon") is not None:
        dn = str(row["dungeon"])
    dmin = int(dung[int(inst)]["min"] or 0) if inst is not None and int(inst) in dung else 0
    classes = ",".join(tolist(row.get("classes"))) if row.get("classes") is not None else ""
    for key in ("choices", "rewards"):
        for it in tolist(row.get(key)):
            add(it, ("q", dn, str(row.get("name", "")), q, str(row.get("npc", "") or ""),
                     int(row.get("minLevel") or 0), int(row.get("level") or 0), str(row.get("faction") or ""), classes, dmin))
            nq += 1

def esc(s): return s.replace("\\", "\\\\").replace('"', '\\"')
lines = ["-- Generato da tools/extract_dm.py a partire dai dati di Dungeon Master (MalkDev, GPLv3).",
         "-- b: {'b',dungeon,boss,dungeonMin,dungeonMax}  t: {'t',dungeon,'',min,max}",
         "-- q: {'q',dungeon,nome,questID,npc,minLevel,level,faction,classes,dungeonMin}",
         "local ADDON, AB = ...", "AB.DM = {"]
for it in sorted(sources):
    recs = []
    for r in sources[it]:
        if r[0] == "q":
            recs.append('{"q","%s","%s",%d,"%s",%d,%d,"%s","%s",%d}' % (esc(r[1]), esc(r[2]), r[3], esc(r[4]), r[5], r[6], esc(r[7]), esc(r[8]), r[9]))
        else:
            recs.append('{"%s","%s","%s",%d,%d}' % (r[0], esc(r[1]), esc(r[2]), r[3], r[4]))
    lines.append("[%d]={%s}," % (it, ",".join(recs)))
lines.append("}")
open(out, "w", encoding="utf-8").write("\n".join(lines) + "\n")
print("items", len(sources), "quest rewards", nq)
