#!/usr/bin/env python3
"""Estrae offline i dati di AtlasLoot Forever (GPLv2) in una struttura neutra (lista di pagine).
Usato da build_pages.py. Uso: import extract_al; pages = extract_al.extract(<cartella con gli addon AtlasLoot>)"""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from al_env import runtime

MODS = [("DungeonsAndRaids", "dungeon"), ("Factions", "faction"), ("Crafting", "craft"),
        ("PvP", "pvp"), ("Collections", "coll")]
FILES = {"DungeonsAndRaids": ["data.lua", "data-tbc.lua", "forever.lua"]}

def profession_map(root):
    """spellID -> createdItemID, dalle tabelle PROFESSION_DATA di Data/Profession.lua"""
    src = open(os.path.join(root, "AtlasLootClassic", "Data", "Profession.lua"), encoding="utf-8").read()
    m = {}
    for sp, it in re.findall(r"^\s*\[(\d+)\]\s*=\s*\{\s*(\d+|nil)\s*,", src, re.M):
        if it != "nil":
            m[int(sp)] = int(it)
    return m

STAND = {"FACTION_STANDING_LABEL8": "Exalted", "FACTION_STANDING_LABEL7": "Revered", "FACTION_STANDING_LABEL6": "Honored",
         "FACTION_STANDING_LABEL5": "Friendly", "FACTION_STANDING_LABEL4": "Neutral"}

def clean(n):
    n = str(n).replace("LTNX", "").strip()
    n = STAND.get(n, n)
    n = n.replace("FACTION_ALLIANCE", "Alliance").replace("FACTION_HORDE", "Horde")
    if re.fullmatch(r"[A-Za-z']+", n) and re.search(r"[a-z][A-Z]", n):
        n = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", n)
    return n

def tolist(t):
    if t is None:
        return []
    return [t[i] for i in range(1, len(t) + 1)]

def extract(root):
    pmap = profession_map(root)
    pages = []
    for mod, kind in MODS:
        base = os.path.join(root, "AtlasLootClassic_" + mod)
        files = [f for f in FILES.get(mod, ["data.lua", "data-tbc.lua"]) if os.path.exists(os.path.join(base, f))]
        for f in files:
            lua = runtime()
            ns = lua.eval("NEWNS()")
            # private.lua deve precedere i dati: ricarichiamo nello stesso runtime
            for ff in [x for x in ["private.lua", f] if os.path.exists(os.path.join(base, x))]:
                ok, err = lua.eval("RUNFILE")(os.path.join(base, ff), "AtlasLootClassic_" + mod, ns)
                if not ok and ff == f:
                    print("  !", mod, ff, str(err)[:120])
            st = lua.eval("LASTSTORE()")
            if st is None:
                print("  ! nessuno store", mod, f)
                continue
            diffs = lua.eval("function(s) return rawget(s, '__diffs') end")(st)
            dname = {}
            if diffs is not None:
                for k, v in diffs.items():
                    dname[int(k)] = str(v)
            for cname in sorted(str(k) for k in st.keys() if not str(k).startswith("__")):
                c = st[cname]
                if c is None or not hasattr(c, "items") or c["items"] is None:
                    continue
                lvl = c["LevelRange"]
                lr = [int(x) for x in tolist(lvl) if isinstance(x, (int, float))] if lvl is not None else []
                page = {"src": "al", "kind": kind, "key": cname, "name": clean(c["name"] or cname), "lvl": lr, "groups": []}
                gl = c["items"]
                for gi in range(1, len(gl) + 1):
                    g = gl[gi]
                    if g is None or not hasattr(g, "items"):
                        continue
                    ids, facs = [], set()
                    for dif, rows in g.items():
                        if not isinstance(dif, int):
                            continue
                        dn = dname.get(dif, "")
                        for row in tolist(rows):
                            if row is None or not hasattr(row, "items"):
                                continue
                            for k in range(2, 40):
                                v = row[k]
                                if v is None:
                                    continue
                                if not isinstance(v, (int, float)):
                                    continue
                                v = int(v)
                                if kind == "craft":
                                    v = pmap.get(v)
                                if v and v > 100 and v not in ids:
                                    ids.append(v)
                            # una riga puo' avere solo [1]=slot,[2]=id: gli id oltre 2 sono rari ma letti sopra
                    if not ids:
                        continue
                    gr = {"n": clean(g["name"] or ""), "items": ids}
                    npc = g["npcID"]
                    if npc is not None and hasattr(npc, "items"):
                        npc = npc[1]
                    if npc:
                        gr["npc"] = int(npc)
                    lv = g["Level"]
                    if isinstance(lv, (int, float)) and lv:
                        gr["l"] = int(lv)
                    page["groups"].append(gr)
                if page["groups"]:
                    old = next((i for i, x in enumerate(pages) if x["kind"] == kind and x["key"] == cname), None)
                    if old is None:
                        pages.append(page)
                    else:
                        n0 = sum(len(g["items"]) for g in pages[old]["groups"])
                        n1 = sum(len(g["items"]) for g in page["groups"])
                        if n1 > n0:
                            pages[old] = page
    return pages

if __name__ == "__main__":
    p = extract(sys.argv[1])
    print(len(p), "pages", sum(len(x["groups"]) for x in p), "groups", sum(len(g["items"]) for x in p for g in x["groups"]), "items")
    for x in p[:3]:
        print(x["kind"], x["key"], x["name"], x["lvl"], [(g["n"], len(g["items"])) for g in x["groups"][:4]])
