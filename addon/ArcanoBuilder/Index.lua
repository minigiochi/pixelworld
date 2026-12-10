-- ArcanoBuilder - Index: costruisce itemID -> fonti dal database incorporato (Pages.lua), senza AtlasLoot/Dungeon Master
local ADDON, AB = ...

AB.index = {}      -- [itemID] = { {kind=, page=, grp=, area=, boss=, ...}, ... }
AB.indexCount = 0
AB.indexed = false
AB.indexing = false
AB.DMDungeons = {}

-- risolve i segnaposto generati dall'estrazione (@A<areaID> = nome zona del client)
local rcache = {}
function AB.R(str)
	str = tostring(str or "")
	if not str:find("@A", 1, true) then return str end
	local r = rcache[str]
	if r then return r end
	r = str:gsub("@A(%d+)", function(id)
		local n
		if C_Map and C_Map.GetAreaInfo then n = C_Map.GetAreaInfo(tonumber(id)) end
		return n or ("Area " .. id)
	end)
	rcache[str] = r
	return r
end

-- priorita' fonte (dati Dungeon Master per primi)
local PRIORITY = { dmboss = 0, dmquest = 0, dmtrash = 0, dungeon = 1, faction = 2, pvp = 3, coll = 4, world = 4, event = 4, craft = 5 }
local EVENTS = {["Childrens Week"] = true, ["Darkmoon"] = true, ["Elemental Invasions"] = true, ["Stranglethorn Fishing Extravaganza"] = true, ["Hallow's End"] = true, ["Harvest Festival"] = true, ["Lunar Festival"] = true, ["Midsummer Festival"] = true, ["Noblegarden"] = true, ["Scourge Invasion"] = true, ["Love is in the Air"] = true, ["Feast of Winter Veil"] = true, ["AQ opening"] = true}
local seq = 0
local function addSource(id, src)
	seq = seq + 1
	src.seq = seq
	local list = AB.index[id]
	if not list then
		list = {}
		AB.index[id] = list
		AB.indexCount = AB.indexCount + 1
	end
	if #list < 6 then
		list[#list + 1] = src
		table.sort(list, function(a, b)
			local pa, pb = PRIORITY[a.kind] or 9, PRIORITY[b.kind] or 9
			if pa ~= pb then return pa < pb end
			return (a.seq or 0) < (b.seq or 0)
		end)
	end
end

local function dkey(n)
	local k = tostring(n):lower():gsub("^the ", ""):gsub(" %- .*$", "")
	k = k:gsub(" west$", ""):gsub(" east$", ""):gsub(" north$", "")
	return k
end
AB.dungeonKey = dkey

-- una pagina alla volta: ogni gruppo (boss / missione / reputazione ...) -> fonti dei suoi oggetti
local function processPage(pi)
	local page = AB.PAGES[pi]
	local area = AB.R(page.n)
	local lo, hi = page.l and page.l[2] or 0, page.l and page.l[3] or 0
	if page.s == "dm" and page.k == "dungeon" then AB.DMDungeons[dkey(area)] = { lo or 0, hi or 0 } end
	for gi, g in ipairs(page.g) do
		local items = g.i
		local src
		if page.s == "dm" then
			if g.k == "q" then
				src = { kind = "dmquest", area = (page.k == "quests") and "" or area, boss = g.n, quest = g.q, npc = g.np or "", minLevel = g.m or 0, qlevel = g.ql or 0, faction = g.f or "", classes = g.c or "", dmin = (page.k == "quests") and 0 or lo }
			elseif g.k == "t" then
				src = { kind = "dmtrash", area = area, dmin = lo, dmax = hi }
			else
				src = { kind = "dmboss", area = area, boss = g.n, dmin = lo, dmax = hi }
			end
		else
			src = { kind = (page.s == "al" and page.n == "World Epics") and "world" or (page.s == "al" and EVENTS[page.n]) and "event" or page.k, area = area, boss = AB.R(g.n), standing = (page.k == "faction") and AB.R(g.n) or nil, dmin = (page.k == "dungeon") and lo or nil }
		end
		src.page, src.grp = pi, gi
		for i = 1, #items do
			local copy = {}
			for k, v in pairs(src) do copy[k] = v end
			addSource(items[i], copy)
		end
	end
end

-- avvia indicizzazione a frame; progress(percent), done()
function AB.BuildIndex(progress, done)
	if AB.indexed then if done then done() end return end
	if AB.indexing then return end
	if not AB.PAGES then AB.Print("Pages.lua mancante / missing") return end
	AB.indexing = true
	local n, total = 0, #AB.PAGES
	local fr = CreateFrame("Frame")
	fr:SetScript("OnUpdate", function(self)
		local start = debugprofilestop and debugprofilestop() or 0
		local bud = AB.budget and AB.budget() or 2.5
		repeat
			n = n + 1
			if n > total then break end
			local ok, err = pcall(processPage, n)
			if not ok and AB.debug then AB.Print("index err: " .. tostring(err)) end
		until debugprofilestop and (debugprofilestop() - start > bud) or not debugprofilestop
		if progress then progress(total > 0 and math.min(100, math.floor(n * 100 / total)) or 100) end
		if n >= total then
			self:SetScript("OnUpdate", nil)
			AB.indexed, AB.indexing = true, false
			if done then done() end
		end
	end)
end

function AB.SourceText(id)
	local list = AB.index[id]
	if not list or not list[1] then return AB.L("unknown") end
	local cur = AB.cur or {}
	local s = AB.PickSource(id, cur.level, cur.token) or list[1]
	if s.kind == "dmquest" then
		return AB.L("quest") .. ": " .. tostring(s.boss) .. " (" .. (s.area ~= "" and tostring(s.area) or "?") .. (s.npc ~= "" and (" - " .. tostring(s.npc)) or "") .. ")"
	elseif s.kind == "dmboss" then
		return AB.L("dungeon") .. ": " .. tostring(s.area) .. " - " .. tostring(s.boss)
	elseif s.kind == "dmtrash" then
		return AB.L("dungeon") .. ": " .. tostring(s.area) .. " - " .. AB.L("trash")
	end
	if s.kind == "faction" then
		return AB.L("rep") .. ": " .. tostring(s.area) .. " - " .. tostring(s.standing)
	elseif s.kind == "craft" then
		return AB.L("craft") .. ": " .. tostring(s.area) .. (s.boss and (" (" .. tostring(s.boss) .. ")") or "")
	end
	local parts = { AB.L(s.kind) .. ": " .. tostring(s.area or "?") }
	if s.boss and s.boss ~= s.area then parts[#parts + 1] = tostring(s.boss) end
	return table.concat(parts, " - ")
end

function AB.IsFactionSource(id)
	local list = AB.index[id]
	if not list then return false end
	for _, s in ipairs(list) do
		if s.kind == "faction" then
			for _, s2 in ipairs(list) do if s2.kind ~= "faction" then return false end end
			return true
		end
	end
	return false
end

-- ---------------------------------------------------------------- evidenziazione lampeggiante
local blink
local function stripEsc(t) return (tostring(t):gsub("|c%x%x%x%x%x%x%x%x", ""):gsub("|r", ""):gsub("|T.-|t", "")) end

function AB.Blink(target, seconds)
	if not target then return end
	if not blink then
		local tpl = BackdropTemplateMixin and "BackdropTemplate" or nil
		blink = CreateFrame("Frame", "ArcanoBuilderBlink", UIParent, tpl)
		blink:SetFrameStrata("TOOLTIP")
		blink:EnableMouse(false)
		if blink.SetBackdrop then
			blink:SetBackdrop({ bgFile = "Interface\\Buttons\\WHITE8X8", edgeFile = "Interface\\Buttons\\WHITE8X8", edgeSize = 2 })
			blink:SetBackdropColor(1, .85, .2, .25)
			blink:SetBackdropBorderColor(1, .85, .2, 1)
		end
		local ag = blink:CreateAnimationGroup()
		ag:SetLooping("BOUNCE")
		local an = ag:CreateAnimation("Alpha")
		an:SetFromAlpha(1)
		an:SetToAlpha(0.1)
		an:SetDuration(0.45)
		blink.ag = ag
	end
	blink:ClearAllPoints()
	blink:SetPoint("TOPLEFT", target, "TOPLEFT", -5, 4)
	blink:SetPoint("BOTTOMRIGHT", target, "BOTTOMRIGHT", 5, -4)
	blink.target = target
	blink.untilT = GetTime() + (seconds or 8)
	blink:Show()
	blink.ag:Play()
	blink:SetScript("OnUpdate", function(self)
		if GetTime() > self.untilT or not (self.target and self.target:IsVisible()) then
			self:SetScript("OnUpdate", nil)
			self.ag:Stop()
			self:Hide()
		end
	end)
end

-- /ab src <id|nome>: stampa tutte le fonti indicizzate (per diagnosi)
function AB.DebugSource(q)
	local id = tonumber(q)
	if not id then
		local ql = q:lower()
		for i in pairs(AB.index) do
			local n = C_Item and C_Item.GetItemInfo and C_Item.GetItemInfo(i)
			if n and n:lower() == ql then id = i break end
		end
	end
	if not id then AB.Print("not found / non trovato: " .. tostring(q)) return end
	AB.Print("item " .. id .. " ->")
	for _, s in ipairs(AB.index[id] or {}) do
		AB.Print(string.format("  %s | %s | %s | page=%s grp=%s", tostring(s.kind), tostring(s.area), tostring(s.boss), tostring(s.page), tostring(s.grp)))
	end
end

-- ---------------------------------------------------------------- disponibilita' per livello/classe/fazione
local SLACK = 0  -- nessuna tolleranza: livello minimo del dungeon/raid rispettato
function AB.SourceAvailable(s, level, token)
	if not level then return true end
	if s.kind == "dungeon" then  -- AtlasLoot: usa i livelli dei dungeon di Dungeon Master se il nome corrisponde
		local d = s.area and AB.DMDungeons[AB.dungeonKey(s.area)]
		local mn = (d and (d[1] or 0) > 0) and d[1] or s.dmin or 0
		if mn > 0 and level < mn - SLACK then return false end
		return true
	end
	if not s.kind:find("^dm") then return true end
	if s.kind == "dmquest" then
		local fac = UnitFactionGroup and UnitFactionGroup("player")
		if s.faction and s.faction ~= "" and (fac == "Alliance" or fac == "Horde") and s.faction ~= fac then return false end
		if s.classes and s.classes ~= "" and token and not (("," .. s.classes .. ","):find("," .. token .. ",", 1, true)) then return false end
		if (s.minLevel or 0) > level then return false end
	end
	if (s.dmin or 0) > 0 and level < s.dmin - SLACK then return false end
	return true
end

-- fonte migliore tra quelle realmente fattibili al livello scelto; nil se nessuna lo e' (solo per oggetti con dati DM)
local function excluded(s)
	local ex = AB.exclude
	return ex and ex[s.kind] or false
end
function AB.PickSource(id, level, token)
	local list = AB.index[id]
	if not list or not list[1] then return nil end
	local hasDM = false
	for _, s in ipairs(list) do
		if s.kind:find("^dm") then
			hasDM = true
			if AB.SourceAvailable(s, level, token) then return s end
		end
	end
	if hasDM then return nil end   -- Dungeon Master e' autorevole: nessuna fonte fattibile
	local inst = false
	for _, s in ipairs(list) do if s.kind == "dungeon" then inst = true end end   -- oggetto di raid/dungeon: le collezioni (set) non lo rendono disponibile
	for _, s in ipairs(list) do
		if not (inst and (s.kind == "coll" or s.kind == "world" or s.kind == "event")) and not excluded(s) and AB.SourceAvailable(s, level, token) then return s end
	end
	return nil
end

function AB.ItemAvailable(id, level, token)
	return AB.PickSource(id, level, token) ~= nil
end
