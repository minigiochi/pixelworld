-- ArcanoBuilder - Builder: punteggio e scelta oggetti per classe/livello/ruolo
local ADDON, AB = ...
local GetItemInfo = (C_Item and C_Item.GetItemInfo) or _G.GetItemInfo
local GetItemInfoInstant = (C_Item and C_Item.GetItemInfoInstant) or _G.GetItemInfoInstant
local GetItemStats = (C_Item and C_Item.GetItemStats) or _G.GetItemStats

-- slot (INVSLOT_*): id fissi come usati dai Preferiti di AtlasLoot
AB.SLOTS = {
	{ 1, "Testa", "Head" }, { 2, "Collo", "Neck" }, { 3, "Spalle", "Shoulders" }, { 15, "Schiena", "Back" },
	{ 5, "Petto", "Chest" }, { 9, "Polsi", "Wrists" }, { 10, "Mani", "Hands" }, { 6, "Cintura", "Waist" },
	{ 7, "Gambe", "Legs" }, { 8, "Piedi", "Feet" }, { 11, "Anello 1", "Ring 1" }, { 12, "Anello 2", "Ring 2" },
	{ 13, "Monile 1", "Trinket 1" }, { 14, "Monile 2", "Trinket 2" }, { 16, "Mano principale", "Main hand" },
	{ 17, "Mano secondaria", "Off hand" }, { 18, "Distanza/Reliquia", "Ranged/Relic" },
}
function AB.SlotName(s) return (AB.db and AB.db.lang == "en") and s[3] or s[2] end

local EQUIP = {
	INVTYPE_HEAD = { 1 }, INVTYPE_NECK = { 2 }, INVTYPE_SHOULDER = { 3 }, INVTYPE_CLOAK = { 15 },
	INVTYPE_CHEST = { 5 }, INVTYPE_ROBE = { 5 }, INVTYPE_WRIST = { 9 }, INVTYPE_HAND = { 10 },
	INVTYPE_WAIST = { 6 }, INVTYPE_LEGS = { 7 }, INVTYPE_FEET = { 8 }, INVTYPE_FINGER = { 11, 12 },
	INVTYPE_TRINKET = { 13, 14 }, INVTYPE_WEAPON = { 16, 17 }, INVTYPE_2HWEAPON = { 16 },
	INVTYPE_WEAPONMAINHAND = { 16 }, INVTYPE_WEAPONOFFHAND = { 17 }, INVTYPE_SHIELD = { 17 },
	INVTYPE_HOLDABLE = { 17 }, INVTYPE_RANGED = { 18 }, INVTYPE_RANGEDRIGHT = { 18 },
	INVTYPE_THROWN = { 18 }, INVTYPE_RELIC = { 18 },
}
AB.EQUIP = EQUIP
local ARMOR_SLOTS = { [1] = true, [3] = true, [5] = true, [6] = true, [7] = true, [8] = true, [9] = true, [10] = true }

local function set(...) local t = {} for _, v in ipairs({ ... }) do t[v] = true end return t end

-- armor: sottoclasse massima (1 stoffa,2 cuoio,3 maglia,4 piastre); lvl40 = armatura migliora
AB.CLASSES = {
	WARRIOR = { armor = 3, armor40 = 4, shield = true, dual = true, weapons = set(0,1,2,3,4,5,6,7,8,10,13,15,16,18),
		roles = {
			{ "dps", "arms", { STRENGTH=1, AGILITY=.6, STAMINA=.3, ATTACK_POWER=.45, CRIT_RATING=1.2, HIT_RATING=1.5, dpsM=4, dpsR=.3 } },
			{ "tank", "prot", { STAMINA=1, ARMOR=.03, DEFENSE_SKILL_RATING=2, DODGE_RATING=1.5, PARRY_RATING=1.5, BLOCK_RATING=.8, STRENGTH=.4, AGILITY=.4, dpsM=1 } },
		} },
	PALADIN = { armor = 3, armor40 = 4, shield = true, relic = 7, weapons = set(0,1,4,5,6,7,8),
		roles = {
			{ "dps", "ret", { STRENGTH=1, AGILITY=.4, STAMINA=.3, INTELLECT=.1, ATTACK_POWER=.45, CRIT_RATING=1, HIT_RATING=1.2, dpsM=4 } },
			{ "heal", "holy", { INTELLECT=1, HEALING_POWER=1, SPELL_POWER=.6, MANA_REGENERATION=2, STAMINA=.2, SPIRIT=.2, CRIT_RATING=.6 } },
			{ "tank", "prot", { STAMINA=1, ARMOR=.03, DEFENSE_SKILL_RATING=2, BLOCK_RATING=1, STRENGTH=.4, AGILITY=.3, INTELLECT=.1, dpsM=1 } },
		} },
	HUNTER = { armor = 2, armor40 = 3, weapons = set(0,1,2,3,6,7,8,10,13,15,18), dual = true,
		roles = { { "dps", "ranged", { AGILITY=1, STRENGTH=.3, INTELLECT=.3, STAMINA=.3, ATTACK_POWER=.5, CRIT_RATING=1.2, HIT_RATING=1.2, dpsM=.6, dpsR=5 } } } },
	ROGUE = { armor = 2, armor40 = 2, dual = true, weapons = set(0,4,7,13,15,2,3,16,18),
		roles = { { "dps", "melee", { AGILITY=1, STRENGTH=.5, STAMINA=.3, ATTACK_POWER=.5, CRIT_RATING=1.2, HIT_RATING=1.5, dpsM=4, dpsR=.4 } } } },
	PRIEST = { armor = 1, armor40 = 1, weapons = set(4,10,15,19),
		roles = {
			{ "heal", "holy", { INTELLECT=1, SPIRIT=.8, HEALING_POWER=1, SPELL_POWER=.6, MANA_REGENERATION=2, STAMINA=.3, dpsR=.5 } },
			{ "dps", "shadow", { SPELL_POWER=1, INTELLECT=.5, SPIRIT=.1, STAMINA=.3, CRIT_RATING=.8, HIT_RATING=1.2, dpsR=.8 } },
		} },
	SHAMAN = { armor = 2, armor40 = 3, shield = true, relic = 9, weapons = set(0,1,4,5,10,13,15),
		roles = {
			{ "caster", "ele", { SPELL_POWER=1, INTELLECT=.5, STAMINA=.3, CRIT_RATING=.8, HIT_RATING=1.2, MANA_REGENERATION=.5 } },
			{ "heal", "resto", { INTELLECT=1, HEALING_POWER=1, SPELL_POWER=.6, MANA_REGENERATION=2, STAMINA=.3, SPIRIT=.2 } },
			{ "dps", "enh", { STRENGTH=1, AGILITY=.6, STAMINA=.3, INTELLECT=.15, ATTACK_POWER=.45, CRIT_RATING=1, HIT_RATING=1.2, dpsM=4 } },
		} },
	MAGE = { armor = 1, armor40 = 1, weapons = set(7,10,15,19),
		roles = { { "caster", "caster", { SPELL_POWER=1, INTELLECT=.6, STAMINA=.3, CRIT_RATING=.8, HIT_RATING=1.2, SPIRIT=.2, MANA_REGENERATION=.5, dpsR=.8 } } } },
	WARLOCK = { armor = 1, armor40 = 1, weapons = set(7,10,15,19),
		roles = { { "caster", "caster", { SPELL_POWER=1, STAMINA=.6, INTELLECT=.4, CRIT_RATING=.8, HIT_RATING=1.2, SPIRIT=.1, dpsR=.8 } } } },
	DRUID = { armor = 2, armor40 = 2, relic = 8, weapons = set(4,5,6,10,13,15),
		roles = {
			{ "caster", "balance", { SPELL_POWER=1, INTELLECT=.6, SPIRIT=.2, STAMINA=.3, CRIT_RATING=.8, HIT_RATING=1.2, MANA_REGENERATION=.5 } },
			{ "heal", "resto", { INTELLECT=1, HEALING_POWER=1, SPELL_POWER=.6, SPIRIT=.6, MANA_REGENERATION=2, STAMINA=.3 } },
			{ "dps", "feral", { STRENGTH=1, AGILITY=1, STAMINA=.8, ATTACK_POWER=.4, ARMOR=.02, CRIT_RATING=1, HIT_RATING=1, dpsM=2 } },
		} },
}
AB.CLASS_ORDER = { "WARRIOR", "PALADIN", "HUNTER", "ROGUE", "PRIEST", "SHAMAN", "MAGE", "WARLOCK", "DRUID" }

-- ---------------------------------------------------------------- statistiche + tooltip
local scan
local function scanTip()
	if not scan then
		scan = CreateFrame("GameTooltip", "ArcanoBuilderScanTT", UIParent, "GameTooltipTemplate")
		scan:SetOwner(UIParent, "ANCHOR_NONE")
	end
	return scan
end

local function toPattern(fmt)
	if type(fmt) ~= "string" then return end
	local p = fmt:gsub("([%^%$%(%)%.%[%]%*%+%-%?])", "%%%1")
	p = p:gsub("%%c%%d", "[%%+%%-](%%d+)"):gsub("%%s", "(%%d+)"):gsub("%%d", "(%%d+)")
	return "^" .. p
end
local EFFECT_KEYS = { "ATTACK_POWER", "SPELL_POWER", "HEALING_POWER", "MANA_REGENERATION", "CRIT_RATING",
	"HIT_RATING", "DEFENSE_SKILL_RATING", "DODGE_RATING", "PARRY_RATING", "BLOCK_RATING" }
local effectPat
local repPat, classPat
local function initPatterns()
	if effectPat then return end
	effectPat = {}
	for _, k in ipairs(EFFECT_KEYS) do
		local g = _G["ITEM_MOD_" .. k]
		local p = toPattern(g)
		if p then effectPat[#effectPat + 1] = { k, p } end
	end
	if type(ITEM_REQ_REPUTATION) == "string" then
		repPat = "^" .. ITEM_REQ_REPUTATION:gsub("([%^%$%(%)%.%[%]%*%+%-%?])", "%%%1"):gsub("%%s", "(.+)")
	end
	if type(ITEM_CLASSES_ALLOWED) == "string" then
		classPat = "^" .. ITEM_CLASSES_ALLOWED:gsub("([%^%$%(%)%.%[%]%*%+%-%?])", "%%%1"):gsub("%%s", "(.+)")
	end
end

AB.info = {}  -- [id] = { stats=, rep=, classes=, minLevel=, quality=, link=, loc=, sub=, cls= }
local function cacheStore()
	local db = AB.db
	if not db then return nil end
	if db.cacheVer ~= 3 or db.cacheLocale ~= GetLocale() then
		db.cache, db.cacheVer, db.cacheLocale = {}, 3, GetLocale()
	end
	db.cache = db.cache or {}
	return db.cache
end

local function readItem(id)
	local c = AB.info[id]
	if c then return c end
	local store = cacheStore()
	local saved = store and store[id]
	if saved then
		local _, _, _, loc, _, classID, subID = GetItemInfoInstant(id)
		c = { stats = saved.s, rep = saved.r and { faction = saved.r[1], standing = saved.r[2] } or nil,
			classes = saved.c, minLevel = saved.l or 0, quality = saved.q or 1, link = "item:" .. id,
			loc = loc, sub = subID, cls = classID, name = saved.n, ilvl = saved.i }
		AB.info[id] = c
		return c
	end
	local name, link, quality, ilvl, minLevel = GetItemInfo(id)
	if not name then return nil end
	initPatterns()
	local _, _, _, loc, _, classID, subID = GetItemInfoInstant(id)
	local stats = {}
	local raw = GetItemStats and GetItemStats(link) or nil
	if raw then for k, v in pairs(raw) do local kk = (k:gsub("^ITEM_MOD_", "")):gsub("_SHORT$", "") stats[kk] = v end end
	stats.ARMOR = raw and raw.RESISTANCE0_NAME or stats.ARMOR or 0
	stats.DPS = raw and raw.ITEM_MOD_DAMAGE_PER_SECOND_SHORT or stats.DAMAGE_PER_SECOND or 0
	local rep, classes
	local tt = scanTip()
	tt:ClearLines()
	tt:SetOwner(UIParent, "ANCHOR_NONE")
	local ok = pcall(tt.SetHyperlink, tt, "item:" .. id)
	if not ok or tt:NumLines() < 2 then return nil end   -- tooltip non pronto: riprova piu' tardi, non salvare dati incompleti
	if C_Item and C_Item.IsItemDataCachedByID and not C_Item.IsItemDataCachedByID(id) then return nil end
	do
		local l1 = _G["ArcanoBuilderScanTTTextLeft1"]
		local t1 = l1 and l1:GetText()
		if RETRIEVING_ITEM_INFO and t1 == RETRIEVING_ITEM_INFO then return nil end
	end
	if ok then
		for i = 2, tt:NumLines() do
			local fs = _G["ArcanoBuilderScanTTTextLeft" .. i]
			local t = fs and fs:GetText()
			if t then
				if repPat then
					local f, st2 = t:match(repPat)
					if f then rep = { faction = f, standing = st2 } end
				end
				if classPat and t:match(classPat) then classes = t end
				for _, e in ipairs(effectPat) do
					if not stats[e[1]] then
						local n = t:match(e[2])
						if n then stats[e[1]] = tonumber(n) end
					end
				end
			end
		end
	end
	c = { stats = stats, rep = rep, classes = classes, minLevel = minLevel or 0, quality = quality or 1,
		link = link, loc = loc, sub = subID, cls = classID, name = name, ilvl = ilvl }
	AB.info[id] = c
	if store then
		store[id] = { s = stats, r = rep and { rep.faction, rep.standing } or nil, c = classes, l = minLevel or 0,
			q = quality or 1, n = name, i = ilvl }
	end
	return c
end
AB.ReadItem = readItem

local function score(info, role, slot)
	local s = 0
	local w = role
	for k, v in pairs(info.stats) do
		local x = w[k]
		if x and type(v) == "number" then s = s + x * v end
	end
	local dps = info.stats.DPS or 0
	if dps > 0 then
		if slot == 18 then s = s + dps * (w.dpsR or 0)
		else s = s + dps * (w.dpsM or 0) end
	end
	return s
end

-- ---------------------------------------------------------------- selezione
local function armorTarget(cdef, level)
	return level >= 40 and cdef.armor40 or cdef.armor
end

-- controllo solo sul tipo (usabile prima di avere i dati dell'oggetto): slot e malus
local function typeCheck(loc, cls, sub, cdef, level)
	local slots = EQUIP[loc]
	if not slots then return nil end
	local mult = 1
	if cls == 4 then -- armatura
		if loc == "INVTYPE_SHIELD" then
			if not cdef.shield then return nil end
		elseif loc == "INVTYPE_RELIC" then
			if sub ~= cdef.relic then return nil end
		elseif loc == "INVTYPE_HOLDABLE" then
			-- ok per tutti
		elseif ARMOR_SLOTS[slots[1]] then
			local tgt = armorTarget(cdef, level)
			if sub == 0 or sub > tgt then return nil end
			if sub < tgt then mult = 0.6 end
		end
	elseif cls == 2 then -- arma
		if not cdef.weapons[sub] then return nil end
		if loc == "INVTYPE_WEAPON" and not cdef.dual then slots = { 16 } end
		if loc == "INVTYPE_WEAPONOFFHAND" and not cdef.dual then return nil end
		if loc == "INVTYPE_THROWN" and not cdef.weapons[16] then return nil end
	else
		return nil
	end
	return slots, mult
end

-- idoneita' completa (qualita', livello, restrizione di classe)
local function eligible(id, info, cdef, token, level)
	if AB.ItemAvailable and not AB.ItemAvailable(id, level, token) then return nil, "avail" end
	if info.minLevel > level then return nil, "level" end
	if info.rep and AB.exclude and AB.exclude.faction then return nil, "rep" end   -- opzione: escludi oggetti a reputazione
	if info.classes then
		local lname = LOCALIZED_CLASS_NAMES_MALE and LOCALIZED_CLASS_NAMES_MALE[token]
		if lname and not info.classes:find(lname, 1, true) then
			local fname = LOCALIZED_CLASS_NAMES_FEMALE and LOCALIZED_CLASS_NAMES_FEMALE[token]
			if not (fname and info.classes:find(fname, 1, true)) then return nil, "class" end
		end
	end
	local slots, mult = typeCheck(info.loc, info.cls, info.sub, cdef, level)
	if not slots then return nil, "type" end
	return slots, mult, info.quality < 2
end
AB.Eligible = eligible
AB.TypeCheck = typeCheck
AB.Score = score

-- Budget di tempo per frame (ms): piccolo, cosi' il gioco non scatta. Si riduce se gli FPS sono bassi.
local SPEED = { fast = 10, normal = 6, smooth = 3 }
local function budget()
	local base = SPEED[(AB.db and AB.db.speed) or "normal"] or 6
	local fps = GetFramerate and GetFramerate() or 60
	if fps < 20 then return base * 0.3 elseif fps < 30 then return base * 0.6 end
	return base
end
AB.budget = budget

-- Build a fasi, tutte distribuite sui frame:
--  1) filtro per tipo (classe/slot) con dati istantanei
--  2) richiesta dati al server a piccoli lotti (solo oggetti utili)
--  3) lettura/punteggio con budget di tempo (la cache salvata rende le volte successive istantanee)
function AB.Build(token, role, level, onStatus, onDone)
	local cdef = AB.CLASSES[token]
	if not cdef then return end
	AB.cur = { level = level, token = token, role = role }
	local diag = { total = 0, typed = 0, rej = {}, nodata = 0 }
	AB.diag = diag
	local gen = (AB._gen or 0) + 1
	AB._gen = gen
	local all, n = {}, 0
	for id in pairs(AB.index) do n = n + 1 all[n] = id end
	diag.total = n
	local ids, pos = {}, 1
	local reqPos = 1
	local cands, lows = {}, {}
	local retry, waited, prevRetry = {}, 0, math.huge
	if AB.Preload then AB.Preload.Boost(true) end
	local phase = "filter"
	local fr = AB._driver or CreateFrame("Frame")
	AB._driver = fr
	fr:SetScript("OnUpdate", function(self, el)
		if AB._gen ~= gen then self:SetScript("OnUpdate", nil) return end
		local t0 = debugprofilestop()
		local bud = budget()
		if phase == "filter" then
			while pos <= n and debugprofilestop() - t0 < bud do
				local id = all[pos]
				local _, _, _, loc, _, cls, sub = GetItemInfoInstant(id)
				if loc and loc ~= "" and typeCheck(loc, cls, sub, cdef, level) then ids[#ids + 1] = id end
				pos = pos + 1
			end
			if onStatus then onStatus(string.format(AB.L("loading"), n - pos + 1)) end
			if pos > n then phase, pos = "request", 1 diag.typed = #ids end
		elseif phase == "request" then
			-- richiede i dati mancanti, al massimo 200 per frame
			local sent = 0
			while pos <= #ids and sent < 200 and debugprofilestop() - t0 < bud do
				local id = ids[pos]
				if not AB.info[id] and not (AB.db and AB.db.cache and AB.db.cache[id]) and not GetItemInfo(id) then
					if C_Item and C_Item.RequestLoadItemDataByID then C_Item.RequestLoadItemDataByID(id) end
					sent = sent + 1
				end
				pos = pos + 1
			end
			if onStatus then onStatus(string.format(AB.L("loading"), #ids - pos + 1)) end
			if pos > #ids then phase, pos = "scan", 1 end
		elseif phase == "scan" then
			while pos <= #ids and debugprofilestop() - t0 < bud do
				local id = ids[pos]
				local info = readItem(id)
				if info then
					local slots, mult, low = eligible(id, info, cdef, token, level)
					if not slots then
						diag.rej[mult] = (diag.rej[mult] or 0) + 1   -- mult = motivo dello scarto
						-- riserva per le armi: scartate solo per fonte/reputazione, ma di tipo e livello adatti
						if (mult == "avail" or mult == "rep") and info.cls == 2 and info.minLevel <= level then
							local ws, wm = typeCheck(info.loc, info.cls, info.sub, cdef, level)
							if ws then
								for _, sl in ipairs(ws) do
									lows[sl] = lows[sl] or {}
									lows[sl][#lows[sl] + 1] = { id = id, score = score(info, role, sl) * wm * 0.5, info = info }
								end
							end
						end
					end
					if slots then
						local target = low and lows or cands   -- oggetti bianchi/grigi: solo come riserva per non lasciare slot vuoti
						for _, sl in ipairs(slots) do
							target[sl] = target[sl] or {}
							target[sl][#target[sl] + 1] = { id = id, score = score(info, role, sl) * mult, info = info }
						end
					end
				else
					retry[#retry + 1] = id
				end
				pos = pos + 1
			end
			if onStatus then onStatus(string.format(AB.L("loading"), (#ids - pos + 1) + #retry)) end
			if pos > #ids then
				if #retry < prevRetry then waited = 0 else waited = waited + el end   -- attesa solo finche' arrivano dati
				prevRetry = #retry
				if #retry > 0 and waited < 12 then
					ids, pos, retry = retry, 1, {}
				else
					phase = "done"
					diag.nodata = #retry
				end
			end
		elseif phase == "done" then
			self:SetScript("OnUpdate", nil)
			if AB.Preload then AB.Preload.Boost(false) end
			diag.slots = {}
			for _, s in ipairs(AB.SLOTS) do
				diag.slots[s[1]] = { n = cands[s[1]] and #cands[s[1]] or 0, low = lows[s[1]] and #lows[s[1]] or 0 }
			end
			AB.Finish(token, role, level, cands, onDone, lows)
		end
	end)
end

local function sortDesc(a, b) return a.score > b.score end

function AB.Finish(token, role, level, cands, onDone, lows)
	local cdef = AB.CLASSES[token]
	-- nessuno slot vuoto: se non c'e' nulla di qualita' buona, usa l'oggetto migliore di qualita' piu' bassa
	for slot, list in pairs(lows or {}) do
		if not cands[slot] or #cands[slot] == 0 then cands[slot] = list end
	end
	for _, l in pairs(cands) do table.sort(l, sortDesc) end
	local function isRep(c)
		return c.info.rep ~= nil or AB.IsFactionSource(c.id)
	end
	local used = {}
	local result = {}   -- [slot] = { pick=, alt= }
	local function take(slot, skipUsed)
		local l = cands[slot] or {}
		for _, c in ipairs(l) do
			if not used[c.id] and c.score > 0 then return c end
		end
		for _, c in ipairs(l) do if not used[c.id] then return c end end
	end
	local function altFor(slot, pick)
		if not pick or not isRep(pick) then return nil end
		for _, c in ipairs(cands[slot] or {}) do
			if c.id ~= pick.id and not used[c.id] and not isRep(c) and c.score > 0 then return c end
		end
	end
	local function assign(slot)
		local p = take(slot)
		if p then
			used[p.id] = true
			result[slot] = { pick = p, alt = altFor(slot, p) }
		end
	end
	for _, s in ipairs({ 1, 2, 3, 15, 5, 9, 10, 6, 7, 8, 11, 12, 13, 14, 18 }) do assign(s) end
	-- armi: 2H contro 1H + secondaria
	local mhList, ohList = cands[16] or {}, cands[17] or {}
	local bestMH, bestTwo
	for _, c in ipairs(mhList) do
		if c.info.loc == "INVTYPE_2HWEAPON" then bestTwo = bestTwo or c else bestMH = bestMH or c end
		if bestMH and bestTwo then break end
	end
	local bestOH
	for _, c in ipairs(ohList) do
		if not bestMH or c.id ~= bestMH.id then bestOH = c break end
	end
	local oneHandTotal = (bestMH and bestMH.score or 0) + (bestOH and bestOH.score or 0)
	local twoTotal = bestTwo and bestTwo.score or 0
	if bestTwo and (twoTotal * (cdef.dual and 0.6 or 1) >= oneHandTotal or not bestMH) then
		used[bestTwo.id] = true
		result[16] = { pick = bestTwo, alt = altFor(16, bestTwo) }
	else
		if bestMH then used[bestMH.id] = true result[16] = { pick = bestMH, alt = altFor(16, bestMH) } end
		if bestOH then used[bestOH.id] = true result[17] = { pick = bestOH, alt = altFor(17, bestOH) } end
	end
	-- alternative: i prossimi 2 migliori candidati non usati per slot (escluse armi)
	for slot, e in pairs(result) do
		if slot ~= 16 and slot ~= 17 then
			e.others = {}
			for _, c in ipairs(cands[slot] or {}) do
				if #e.others >= 2 then break end
				if c.id ~= e.pick.id and not used[c.id] and c.score > 0 then e.others[#e.others + 1] = c end
			end
		end
	end
	if onDone then onDone(result) end
end


-- ---------------------------------------------------------------- diagnosi
local REASON = { avail = "fonte non disponibile a questo livello/classe/fazione o esclusa dalle opzioni", level = "livello richiesto dall'oggetto troppo alto",
	rep = "escluso dall'opzione Reputazione", class = "riservato a un'altra classe", type = "tipo non adatto alla classe" }
local REASON_EN = { avail = "source unavailable at this level/class/faction or excluded by options", level = "item required level too high",
	rep = "excluded by the Reputation option", class = "restricted to another class", type = "type not usable by the class" }

function AB.Diag()
	local en = AB.db and AB.db.lang == "en"
	local P = AB.Print
	P("== ArcanoBuilder diag ==")
	P(string.format("%s: %d | cache: %d", en and "indexed items" or "oggetti indicizzati", AB.indexCount or 0, (function() local c = 0 for _ in pairs((AB.db and AB.db.cache) or {}) do c = c + 1 end return c end)()))
	local pl = AB.Preload
	if pl then P(string.format("preload: %s %d/%d%s", tostring(pl.state), pl.loaded or 0, pl.total or 0, pl.boost and " (boost)" or "")) end
	local d = AB.diag
	if not d then P(en and "No build generated yet." or "Nessuna build generata finora.") return end
	P(string.format("%s: %s lv %d | %s %d, %s %d, %s %d", en and "last build" or "ultima build", tostring(AB.cur and AB.cur.token), AB.cur and AB.cur.level or 0,
		en and "items" or "oggetti", d.total or 0, en and "type ok" or "tipo ok", d.typed or 0, en and "no data" or "senza dati", d.nodata or 0))
	for k, v in pairs(d.rej or {}) do P(string.format("  - %d: %s", v, (en and REASON_EN or REASON)[k] or k)) end
	for _, s in ipairs(AB.SLOTS) do
		local x = d.slots and d.slots[s[1]]
		if x then
			local flag = (x.n == 0 and x.low == 0) and "  <== " .. (en and "EMPTY" or "VUOTO") or ""
			P(string.format("  %s: %d %s, %d %s%s", AB.SlotName(s), x.n, en and "good" or "buoni", x.low, en and "low-quality" or "di riserva", flag))
		end
	end
	if d.nodata and d.nodata > 0 then P(en and "Some items had no data yet: wait for the preload and generate again." or "Alcuni oggetti non avevano ancora dati: attendi il precaricamento e rigenera.") end
end

-- /ab why <id|nome>: perche' un oggetto e' (o non e') suggerito
function AB.Why(q)
	local en = AB.db and AB.db.lang == "en"
	local id = tonumber(q)
	if not id then
		local ql = tostring(q):lower()
		for i in pairs(AB.index or {}) do
			local nm = C_Item and C_Item.GetItemInfo and C_Item.GetItemInfo(i)
			if nm and nm:lower() == ql then id = i break end
		end
	end
	if not id then AB.Print(en and "Item not found (use the ID)." or "Oggetto non trovato (usa l'ID).") return end
	local cur = AB.cur
	local token, level = cur and cur.token or select(2, UnitClass("player")), cur and cur.level or UnitLevel("player")
	local cdef = AB.CLASSES[token]
	AB.Print(string.format("== %d | %s lv %d ==", id, tostring(token), level or 0))
	local list = AB.index and AB.index[id]
	if not list then AB.Print(en and "Not in the built-in database (no known source)." or "Non e' nel database incorporato (nessuna fonte nota).") end
	for _, s in ipairs(list or {}) do
		local ok = AB.SourceAvailable(s, level, token)
		local ex = AB.exclude and AB.exclude[s.kind]
		AB.Print(string.format("  %s | %s | %s", AB.SourceText(id) and (tostring(s.kind) .. ": " .. tostring(s.area) .. (s.boss and (" - " .. tostring(s.boss)) or "")) or "", ok and (en and "available" or "disponibile") or (en and "NOT available" or "NON disponibile"), ex and (en and "EXCLUDED by option" or "ESCLUSA dalle opzioni") or "-"))
	end
	local info = AB.ReadItem(id)
	if not info then AB.Print(en and "Item data not loaded yet (preload still running?)." or "Dati dell'oggetto non ancora caricati (precaricamento in corso?).") return end
	local slots, mult, low = AB.Eligible(id, info, cdef, token, level)
	if slots then
		AB.Print(string.format("%s: %s, x%.1f %s", en and "eligible" or "idoneo", table.concat(slots, "/"), mult or 1, low and (en and "(low quality: reserve only)" or "(qualita' bassa: solo riserva)") or ""))
		AB.Print(string.format("%s: %.1f", en and "score" or "punteggio", (AB.cur and AB.cur.role) and AB.Score(info, AB.cur.role, slots[1]) * (mult or 1) or 0))
	else
		local R = en and REASON_EN or REASON
		AB.Print((en and "NOT eligible: " or "NON idoneo: ") .. (R[mult] or tostring(mult)))
	end
end


-- ---------------------------------------------------------------- pesi personalizzati (per classe/ruolo, salvati)
function AB.WeightsKey(token, roleIdx) return tostring(token) .. ":" .. tostring(roleIdx) end

-- pesi base del ruolo + modifiche dell'utente
function AB.EffectiveWeights(token, roleIdx)
	local c = AB.CLASSES[token]
	local rd = c.roles[math.min(roleIdx, #c.roles)]
	local out = {}
	for k, v in pairs(rd[3]) do out[k] = v end
	local ov = AB.db and AB.db.weights and AB.db.weights[AB.WeightsKey(token, roleIdx)]
	if ov then for k, v in pairs(ov) do out[k] = v end end
	return out
end
