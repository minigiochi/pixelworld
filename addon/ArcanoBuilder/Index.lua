-- ArcanoBuilder - Index: legge (senza copiare) le tabelle di AtlasLoot Forever e costruisce itemID -> fonti
local ADDON, AB = ...

AB.index = {}      -- [itemID] = { {kind=, area=, boss=, diff=, faction=, standing=}, ... }
AB.indexCount = 0
AB.indexed = false
AB.indexing = false

-- ordine = priorita' della fonte
local MODULES = {
	{ "AtlasLootClassic_DungeonsAndRaids", "dungeon" },
	{ "AtlasLootClassic_Crafting", "craft" },
	{ "AtlasLootClassic_Factions", "faction" },
	{ "AtlasLootClassic_PvP", "pvp" },
	{ "AtlasLootClassic_Collections", "coll" },
}

local function loadModule(name)
	local AL = _G.AtlasLoot
	if C_AddOns and C_AddOns.IsAddOnLoaded and C_AddOns.IsAddOnLoaded(name) then return true end
	if AL and AL.Loader and AL.Loader.LoadModule then
		pcall(AL.Loader.LoadModule, AL.Loader, name)
	end
	if C_AddOns and C_AddOns.IsAddOnLoaded and C_AddOns.IsAddOnLoaded(name) then return true end
	if C_AddOns and C_AddOns.LoadAddOn then pcall(C_AddOns.LoadAddOn, name)
	elseif LoadAddOn then pcall(LoadAddOn, name) end
	if C_AddOns and C_AddOns.IsAddOnLoaded then return C_AddOns.IsAddOnLoaded(name) end
	return true
end

local PRIORITY = { dmboss = 0, dmquest = 0, dmtrash = 0, dungeon = 1, faction = 2, pvp = 3, coll = 4, craft = 5 }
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
	if #list < 6 then list[#list + 1] = src end
	table.sort(list, function(a, b)
		local pa, pb = PRIORITY[a.kind] or 9, PRIORITY[b.kind] or 9
		if pa ~= pb then return pa < pb end
		return (a.seq or 0) < (b.seq or 0)
	end)
end

local function safeName(content, ...)
	local ok, n = pcall(content.GetName, content, true)
	if ok and type(n) == "string" then return n end
	return nil
end

-- lavoro suddiviso in "task" eseguiti pochi per frame
local function buildTasks()
	local tasks = {}
	local AL = _G.AtlasLoot
	if not (AL and AL.ItemDB) then return tasks end
	local DB = AL.ItemDB
	for _, m in ipairs(MODULES) do
		local addon, kind = m[1], m[2]
		if loadModule(addon) then
			local names = DB:GetModuleList(addon) or {}
			local storage = DB:Get(addon)
			if storage then
				for i = 1, #names do
					local cname = names[i]
					local content = storage[cname]
					if type(content) == "table" and type(content.items) == "table" then
						for bi = 1, #content.items do
							tasks[#tasks + 1] = { addon = addon, kind = kind, cname = cname, content = content, bi = bi }
						end
					end
				end
			end
		end
	end
	return tasks
end

AB.DMDungeons = {}
local function dkey(n) return (tostring(n):lower():gsub("^the ", "")) end
AB.dungeonKey = dkey
local function processDM(t)
	for _, e in ipairs(t.dm) do
		local id = e[1]
		for _, r in ipairs(e[2]) do
			if r[1] == "q" then
				addSource(id, { kind = "dmquest", area = r[2], boss = r[3], quest = r[4], npc = r[5], minLevel = r[6], qlevel = r[7], faction = r[8], classes = r[9], dmin = r[10] })
			elseif r[1] == "b" then
				AB.DMDungeons[dkey(r[2])] = { r[4], r[5] }
				addSource(id, { kind = "dmboss", area = r[2], boss = r[3], dmin = r[4], dmax = r[5] })
			else
				addSource(id, { kind = "dmtrash", area = r[2], dmin = r[4], dmax = r[5] })
			end
		end
	end
end

local function processTask(t)
	if t.dm then return processDM(t) end
	local AL = _G.AtlasLoot
	local DB = AL.ItemDB
	local content = t.content
	local area = safeName(content) or t.cname
	local faction
	if t.kind == "faction" then faction = area end
	for bi = t.bi, t.bi do
		local boss = content.items[bi]
		if type(boss) == "table" then
			local bossName = boss.name
			if not bossName and content.GetNameForItemTable then
				local ok, n = pcall(content.GetNameForItemTable, content, bi, true)
				if ok then bossName = n end
			end
			for dif, tab in pairs(boss) do
				if type(dif) == "number" then
					local rows = tab
					if type(rows) ~= "table" then
						local ok, r = pcall(DB.GetItemTable, DB, t.addon, t.cname, bi, dif)
						rows = ok and type(r) == "table" and r or nil
					end
					if type(rows) == "table" then
						local diffName
						if DB:Get(t.addon) and DB:Get(t.addon).GetDifficultyName then
							local ok, dn = pcall(DB:Get(t.addon).GetDifficultyName, DB:Get(t.addon), dif)
							if ok and type(dn) == "string" then diffName = dn end
						end
						for _, row in ipairs(rows) do
							if type(row) == "table" then
								for k = 2, #row do
									local id = row[k]
									if type(id) == "number" and id > 100 and t.kind == "craft" then
										-- nelle liste professioni AtlasLoot i numeri sono ID di INCANTESIMI di creazione, non di oggetti
										local P = AL.Data and AL.Data.Profession
										id = P and P.GetCreatedItemID and P.GetCreatedItemID(id) or nil
									end
									if type(id) == "number" and id > 100 then
										addSource(id, {
											kind = t.kind, area = area, boss = bossName, addon = t.addon, cname = t.cname, bi = bi, dif = dif, quest = (boss.specialType == "quest") or nil,
											diff = diffName, faction = faction,
											standing = (t.kind == "faction") and bossName or nil,
										})
									end
								end
							end
						end
					end
				end
			end
		end
	end
end

-- avvia indicizzazione a frame; cb(done) per aggiornare la UI
function AB.BuildIndex(progress, done)
	if AB.indexed then if done then done() end return end
	if AB.indexing then return end
	if not (_G.AtlasLoot and _G.AtlasLoot.ItemDB) then
		AB.Print("AtlasLoot ItemDB non trovato / not found.")
		return
	end
	AB.indexing = true
	local tasks = {}
	do -- dati curati di Dungeon Master (precedenza massima), a blocchi
		local chunk = {}
		local function flush() if #chunk > 0 then tasks[#tasks + 1] = { dm = chunk } chunk = {} end end
		for id, recs in pairs(AB.DM or {}) do
			chunk[#chunk + 1] = { id, recs }
			if #chunk >= 60 then flush() end
		end
		flush()
	end
	for _, t in ipairs(buildTasks()) do tasks[#tasks + 1] = t end
	local n, total = 0, #tasks
	local fr = CreateFrame("Frame")
	fr:SetScript("OnUpdate", function(self)
		local start = debugprofilestop and debugprofilestop() or 0
		local bud = AB.budget and AB.budget() or 2.5
		repeat
			n = n + 1
			local t = tasks[n]
			if not t then break end
			local ok, err = pcall(processTask, t)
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
	local parts = { AB.L(s.kind) .. ": " .. tostring(s.area or "?") }
	if s.kind == "faction" and s.standing then
		parts = { AB.L("rep") .. ": " .. tostring(s.area) .. " - " .. tostring(s.standing) }
	elseif s.kind == "craft" then
		parts = { AB.L("craft") .. ": " .. tostring(s.area) .. (s.boss and (" (" .. tostring(s.boss) .. ")") or "") }
	elseif s.boss and s.boss ~= s.area then
		if s.quest then parts[#parts + 1] = AB.L("quest") .. ": " .. tostring(s.boss) else
		parts[#parts + 1] = tostring(s.boss) end
	end
	return table.concat(parts, " - ")
end

function AB.IsFactionSource(id)
	local list = AB.index[id]
	if not list then return false end
	for _, s in ipairs(list) do
		if s.kind == "faction" then
			-- non rep se esiste anche una fonte dungeon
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

-- cerca il testo (FontString) che contiene `name` dentro frame
local function findText(frame, name, depth)
	depth = depth or 0
	if depth > 12 then return end
	for _, r in ipairs({ frame:GetRegions() }) do
		if r.GetText and r:IsVisible() then
			local t = r:GetText()
			if t and t ~= "" and stripEsc(t):find(name, 1, true) then return r end
		end
	end
	for _, c in ipairs({ frame:GetChildren() }) do
		if c:IsVisible() then
			local r = findText(c, name, depth + 1)
			if r then return r end
		end
	end
end

-- esegue i passi uno dopo l'altro, con una breve pausa (i selettori di AtlasLoot/DM si aggiornano a frame successivi)
local function runSteps(steps, delay)
	local n = 0
	local function nxt()
		n = n + 1
		local s = steps[n]
		if not s then return end
		pcall(s)
		C_Timer.After(delay or 0.15, nxt)
	end
	nxt()
end

-- apre la pagina AtlasLoot (modulo -> istanza -> boss -> difficolta') della prima fonte AtlasLoot dell'oggetto
function AB.OpenAtlas(id)
	local s
	local cur = AB.cur or {}
	for _, x in ipairs(AB.index[id] or {}) do
		if x.addon and AB.SourceAvailable(x, cur.level, cur.token) then s = x break end
	end
	s = s or (function() for _, x in ipairs(AB.index[id] or {}) do if x.addon then return x end end end)()
	local AL = _G.AtlasLoot
	if not (s and AL and AL.GUI and AL.GUI.frame and AL.db and AL.db.GUI) then AB.Print(AB.L("noatlas")) return false end
	local gui = AL.GUI
	if not gui.frame:IsShown() then pcall(gui.Toggle, gui) end
	runSteps({
		function() gui.frame.moduleSelect:SetSelected(s.addon) end,
		function() gui.frame.subCatSelect:SetSelected(s.cname) end,
		function() gui.frame.boss:SetSelected(s.bi) end,
		function() if type(s.dif) == "number" then gui.frame.difficulty:SetSelected(s.dif) end end,
		function() gui.frame:Raise() end,
		function()
			-- verifica: se la selezione e' stata sovrascritta (selezione automatica), riprova una volta
			local sel = AL.db.GUI.selected
			if sel[2] ~= s.cname or sel[3] ~= s.bi then
				gui.frame.subCatSelect:SetSelected(s.cname)
				C_Timer.After(0.2, function()
					pcall(gui.frame.boss.SetSelected, gui.frame.boss, s.bi)
					if type(s.dif) == "number" then C_Timer.After(0.2, function() pcall(gui.frame.difficulty.SetSelected, gui.frame.difficulty, s.dif) end) end
				end)
			end
		end,
		function()
			local c = gui.frame.contentFrame
			if c and c.title then AB.Blink(c.title, 8) end
		end,
	}, 0.2)
	return true
end

-- cerca ricorsivamente un figlio che soddisfi fn
local function findChild(frame, fn, depth)
	depth = depth or 0
	if depth > 8 then return end
	for _, c in ipairs({ frame:GetChildren() }) do
		if fn(c) then return c end
		local r = findChild(c, fn, depth + 1)
		if r then return r end
	end
end

-- apre la finestra di Dungeon Master: dungeon -> scheda (missioni / boss) -> evidenzia nome missione o boss
function AB.OpenDM(src)
	local f = _G.DungeonMasterFrame
	if not f then AB.Print(AB.L("nodm")) return false end
	if not f:IsShown() then pcall(f.Show, f) end
	pcall(f.Raise, f)
	local tabKey = (src.kind == "dmquest") and "quests" or "bosses"
	local label = (src.kind == "dmquest") and src.boss or src.boss   -- nome missione o boss
	local tries = 0
	runSteps({
		function()
			local card = findChild(f, function(c) return c.dungeon == src.area and c.Click end)
			if card then card:Click() end
		end,
		function()
			local tab = findChild(f, function(c) return c.key == tabKey and c.Click end)
			if tab then tab:Click() end
		end,
		function()
			local function try()
				tries = tries + 1
				local fs = label and label ~= "" and findText(f, label)
				if fs then AB.Blink(fs, 8)
				elseif tries < 5 then C_Timer.After(0.3, try) end
			end
			try()
		end,
	}, 0.25)
	return true
end

-- clic sull'oggetto: pagina Dungeon Master (boss/missione) o AtlasLoot; alt=true inverte la preferenza
function AB.OpenSource(id, alt)
	local dm, atlas
	local cur = AB.cur or {}
	local picked = AB.PickSource(id, cur.level, cur.token)
	if picked and picked.kind:sub(1, 2) == "dm" then dm = picked end
	for _, x in ipairs(AB.index[id] or {}) do
		if x.kind:sub(1, 2) == "dm" then dm = dm or (AB.SourceAvailable(x, cur.level, cur.token) and x or nil) end
		if x.addon then atlas = atlas or x end
	end
	if alt then dm, atlas = atlas and dm, dm and atlas end
	if alt and not (dm or atlas) then dm, atlas = nil, nil end
	local first = picked or (AB.index[id] or {})[1]
	if alt then
		-- alternativa: se la prima scelta era DM prova AtlasLoot e viceversa
		if first and first.kind:sub(1, 2) == "dm" then AB.OpenAtlas(id) elseif dm then AB.OpenDM(dm) else AB.OpenAtlas(id) end
		return
	end
	if first and first.kind:sub(1, 2) == "dm" then AB.OpenDM(first)
	elseif atlas then AB.OpenAtlas(id)
	elseif dm then AB.OpenDM(dm)
	else AB.Print(AB.L("unknown")) end
end

-- /ab src <id|nome>: stampa tutte le fonti indicizzate (per diagnosi)
function AB.DebugSource(q)
	local id = tonumber(q)
	if not id then
		local ql = q:lower()
		for i in pairs(AB.index) do
			local n = GetItemInfo and GetItemInfo(i)
			if n and n:lower() == ql then id = i break end
		end
	end
	if not id then AB.Print("not found / non trovato: " .. tostring(q)) return end
	AB.Print("item " .. id .. " ->")
	for _, s in ipairs(AB.index[id] or {}) do
		AB.Print(string.format("  %s | %s | %s | diff=%s | %s/%s/%s", tostring(s.kind), tostring(s.area), tostring(s.boss), tostring(s.diff), tostring(s.addon), tostring(s.cname), tostring(s.bi)))
	end
end

-- ---------------------------------------------------------------- disponibilita' per livello/classe/fazione
local SLACK = 2  -- tolleranza sul livello consigliato del dungeon
function AB.SourceAvailable(s, level, token)
	if not level then return true end
	if s.kind == "dungeon" then  -- AtlasLoot: usa i livelli dei dungeon di Dungeon Master se il nome corrisponde
		local d = s.area and AB.DMDungeons[AB.dungeonKey(s.area)]
		if d and (d[1] or 0) > 0 and level < d[1] - SLACK then return false end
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
	for _, s in ipairs(list) do
		if AB.SourceAvailable(s, level, token) then return s end
	end
	return nil
end

function AB.ItemAvailable(id, level, token)
	return AB.PickSource(id, level, token) ~= nil
end
