-- ArcanoFarm: stima gold/ora per istanze e raccolta, piano di farm, sessioni.
-- ATTENZIONE: i valori sono STIME (drop rate e tempi non sono noti): prezzo = vendita al mercante
-- oppure il prezzo che imposti con /af price <idOggetto> <oro>.
local ADDON, AF = ...
local IT = (GetLocale and GetLocale() == "itIT")
local S = IT and {
	title = "ArcanoFarm - Pianificatore gold", inst = "Dungeon", raid = "Raid", gather = "Raccolta", nolvl = "Ignora livello", goals = "Solo i miei obiettivi",
	budget = "Tempo: %dh", plan = "Piano", rank = "Classifica", start = "Avvia sessione", stop = "Termina sessione",
	perh = "/h", min = "min", nodata = "Nessun luogo con questi filtri.", loading = "(%d prezzi in caricamento)",
	sess = "Sessione in corso: %s guadagnati in %d min", sessdone = "Sessione: %s in %d min (%s/h)", nosess = "Nessuna sessione attiva.",
	plantitle = "Piano da %dh - totale stimato %s", total = "Totale", price = "Prezzo impostato: %d = %s", usage = "/af price <idOggetto> <oro>",
	started = "Sessione avviata.", notstarted = "Nessuna sessione attiva.", skill = "abilita' %d", goalfor = "obiettivo", note = "Stime: valore = prezzo mercante o manuale.",
} or {
	title = "ArcanoFarm - Gold planner", inst = "Dungeons", raid = "Raids", gather = "Gathering", nolvl = "Ignore level", goals = "Only my goals",
	budget = "Time: %dh", plan = "Plan", rank = "Ranking", start = "Start session", stop = "End session",
	perh = "/h", min = "min", nodata = "No place matches these filters.", loading = "(%d prices loading)",
	sess = "Session running: %s earned in %d min", sessdone = "Session: %s in %d min (%s/h)", nosess = "No active session.",
	plantitle = "%dh plan - estimated total %s", total = "Total", price = "Price set: %d = %s", usage = "/af price <itemID> <gold>",
	started = "Session started.", notstarted = "No active session.", skill = "skill %d", goalfor = "goal", note = "Estimates: value = vendor or manual price.",
}
local function print_(m) DEFAULT_CHAT_FRAME:AddMessage("|cffffaa33ArcanoFarm:|r " .. tostring(m)) end

-- ---------------------------------------------------------------- dati raccolta (approssimati, abilita' ~ livello*5)
-- {professione, abilita' min, max, zone, oggetti}
AF.GATHER = {
	{ "Mining", 1, 65, "Elwynn, Dun Morogh, Durotar, Mulgore", { 2770 } },
	{ "Mining", 65, 125, "Westfall, Redridge, Silverpine, Barrens", { 2771, 2775 } },
	{ "Mining", 125, 175, "Hillsbrad, Wetlands, Stonetalon, Ashenvale, Thousand Needles", { 2772, 2776 } },
	{ "Mining", 175, 250, "Badlands, Arathi, Desolace, Feralas, Tanaris, Hinterlands", { 3858, 7911 } },
	{ "Mining", 245, 300, "Un'Goro, Silithus, Winterspring, Burning Steppes, Plaguelands", { 10620, 11370 } },
	{ "Herbalism", 1, 70, "Elwynn, Durotar, Mulgore, Teldrassil", { 2447, 765, 2449 } },
	{ "Herbalism", 50, 125, "Westfall, Redridge, Barrens, Silverpine", { 785, 2450, 2453 } },
	{ "Herbalism", 125, 185, "Wetlands, Hillsbrad, Stonetalon, Ashenvale", { 3356, 3357, 3818, 3358 } },
	{ "Herbalism", 185, 260, "Felwood, Hinterlands, Tanaris, Swamp of Sorrows", { 8846, 8838, 3821, 13466 } },
	{ "Herbalism", 260, 300, "Un'Goro, Winterspring, Azshara, Plaguelands", { 13463, 13465, 13464 } },
}
local NODES_PER_HOUR = 70   -- ipotesi grezza
local DUNGEON_MIN, RAID_MIN = 30, 90

-- ---------------------------------------------------------------- DB, prezzi
local function db()
	ArcanoFarmDB = ArcanoFarmDB or {}
	local d = ArcanoFarmDB
	d.opts = d.opts or { inst = true, raid = true, gather = true, nolvl = false, goals = false }
	d.prices = d.prices or {}
	d.sessions = d.sessions or {}
	d.budget = d.budget or 2
	return d
end
local pending = 0
local function price(id)
	local m = db().prices[id]
	if m then return m end
	local _, _, q, _, _, _, _, _, _, _, sell = GetItemInfo(id)
	if sell == nil then
		pending = pending + 1
		if C_Item and C_Item.RequestLoadItemDataByID then pcall(C_Item.RequestLoadItemDataByID, id) end
		return 0, nil
	end
	return sell, q
end
local function avgPrice(ids, minQ)
	local sum, n = 0, 0
	for _, id in ipairs(ids) do
		local p, q = price(id)
		if db().prices[id] or (q and q >= (minQ or 2)) then sum = sum + p n = n + 1 end
	end
	return n > 0 and sum / n or 0
end
local function money(c)
	c = math.floor((c or 0) + 0.5)
	local neg = c < 0
	c = math.abs(c)
	local g, s = math.floor(c / 10000), math.floor(c / 100) % 100
	local t = g > 0 and (g .. "g " .. s .. "s") or (s > 0 and (s .. "s " .. (c % 100) .. "c") or (c .. "c"))
	return (neg and "-" or "") .. t
end

-- indice id oggetto -> luoghi (per gli obiettivi)
local byItem
local function buildIndex()
	byItem = {}
	for _, p in ipairs(AF.PLACES) do
		local function add(id) byItem[id] = byItem[id] or {} table.insert(byItem[id], p.n) end
		for _, b in ipairs(p.b) do for _, id in ipairs(b) do add(id) end end
		for _, id in ipairs(p.t) do add(id) end
	end
end
local function goalPlaces()
	if not byItem then buildIndex() end
	local set, any = {}, false
	local g = ArcanoBuilderDB and ArcanoBuilderDB.goals
	if g then for _, e in ipairs(g) do for _, n in ipairs(byItem[e.id] or {}) do set[n] = true any = true end end end
	return set, any
end

-- ---------------------------------------------------------------- calcolo classifica
local function skillOf(prof)
	local best
	pcall(function()
		for i = 1, (GetNumSkillLines and GetNumSkillLines() or 0) do
			local name, hdr, _, rank = GetSkillLineInfo(i)
			if not hdr and name and (name == prof or (IT and ((prof == "Mining" and name == "Estrazione") or (prof == "Herbalism" and name == "Erbalismo")))) then best = rank end
		end
	end)
	return best or ((UnitLevel("player") or 1) * 5)
end
function AF.Rank()
	local o = db().opts
	pending = 0
	local lvl = UnitLevel("player") or 60
	local list = {}
	local gset, hasGoals = goalPlaces()
	for _, p in ipairs(AF.PLACES) do
		local ok = (p.raid and o.raid) or (not p.raid and o.inst)
		if ok and (o.nolvl or p.min <= lvl) and (not o.goals or gset[p.n]) then
			local v = 0
			for _, b in ipairs(p.b) do v = v + avgPrice(b) * 1.5 end
			if #p.t > 0 then v = v + avgPrice(p.t) * 5 end
			local mins = p.raid and RAID_MIN or DUNGEON_MIN
			list[#list + 1] = { name = p.n, kind = p.raid and "Raid" or "Dungeon", min = mins, per = v / mins * 60, value = v,
				info = string.format("lv %d-%d", p.min, p.max), goal = gset[p.n] }
		end
	end
	if o.gather and not o.goals then
		for _, g in ipairs(AF.GATHER) do
			local sk = skillOf(g[1])
			if sk >= g[2] and sk <= g[3] + 25 then
				local per = avgPrice(g[5], 0) * NODES_PER_HOUR
				list[#list + 1] = { name = g[1] .. ": " .. g[4], kind = "Gather", min = 30, per = per, value = per / 2,
					info = string.format(S.skill, g[2]) .. "-" .. g[3] }
			end
		end
	end
	table.sort(list, function(a, b) return a.per > b.per end)
	return list, pending
end
function AF.Plan(list, hours)
	local left, out, total, used = hours * 60, {}, 0, {}
	for _, e in ipairs(list) do
		if left >= e.min and not used[e.name] then
			used[e.name] = true
			left = left - e.min
			total = total + e.value
			out[#out + 1] = e
		end
	end
	return out, total
end

-- ---------------------------------------------------------------- sessioni
local sess
function AF.StartSession() sess = { t = time(), g = GetMoney() } print_(S.started) end
function AF.StopSession()
	if not sess then print_(S.notstarted) return end
	local mins = math.max(1, math.floor((time() - sess.t) / 60))
	local gain = GetMoney() - sess.g
	local d = db()
	table.insert(d.sessions, 1, { ts = time(), min = mins, gain = gain })
	while #d.sessions > 10 do table.remove(d.sessions) end
	print_(string.format(S.sessdone, money(gain), mins, money(gain / mins * 60)))
	sess = nil
end

-- ---------------------------------------------------------------- UI
local frame, text, status
local function backdrop(f)
	if f.SetBackdrop then
		f:SetBackdrop({ bgFile = "Interface\\DialogFrame\\UI-DialogBox-Background", edgeFile = "Interface\\DialogFrame\\UI-DialogBox-Border",
			tile = true, tileSize = 32, edgeSize = 32, insets = { left = 8, right = 8, top = 8, bottom = 8 } })
	end
end
local mode = "rank"
local function refresh()
	if not frame or not frame:IsShown() then return end
	local list, pend = AF.Rank()
	local lines = {}
	if #list == 0 then lines[1] = S.nodata end
	if mode == "plan" then
		local plan, total = AF.Plan(list, db().budget)
		lines[#lines + 1] = "|cffffd100" .. string.format(S.plantitle, db().budget, money(total)) .. "|r"
		for i, e in ipairs(plan) do
			lines[#lines + 1] = string.format("%d. %s  |cff999999(%s, %d %s)|r  ~%s", i, e.name, e.info, e.min, S.min, money(e.value))
		end
	else
		for i, e in ipairs(list) do
			if i > 40 then break end
			lines[#lines + 1] = string.format("%d. %s%s  |cff999999(%s, %s)|r  |cff66ff66~%s%s|r", i, e.goal and "|cffff9900*|r " or "", e.name, e.info, e.kind, money(e.per), S.perh)
		end
	end
	text:SetText(table.concat(lines, "\n"))
	text:GetParent():SetHeight(math.max(10, text:GetStringHeight() + 8))
	local st = {}
	if pend > 0 then st[#st + 1] = string.format(S.loading, pend) end
	if sess then st[#st + 1] = string.format(S.sess, money(GetMoney() - sess.g), math.floor((time() - sess.t) / 60)) end
	local last = db().sessions[1]
	if not sess and last then st[#st + 1] = string.format(S.sessdone, money(last.gain), last.min, money(last.gain / last.min * 60)) end
	status:SetText(table.concat(st, "  |  ") .. (#st > 0 and "\n" or "") .. S.note)
	if pend > 0 then C_Timer.After(2, refresh) end
end
local function build()
	frame = CreateFrame("Frame", "ArcanoFarmFrame", UIParent, BackdropTemplateMixin and "BackdropTemplate" or nil)
	frame:SetSize(640, 480)
	frame:SetPoint("CENTER")
	frame:SetFrameStrata("FULLSCREEN_DIALOG")
	frame:SetToplevel(true)
	frame:SetMovable(true) frame:EnableMouse(true) frame:RegisterForDrag("LeftButton")
	frame:SetScript("OnDragStart", frame.StartMoving) frame:SetScript("OnDragStop", frame.StopMovingOrSizing)
	backdrop(frame)
	frame:Hide()
	tinsert(UISpecialFrames, "ArcanoFarmFrame")
	local t = frame:CreateFontString(nil, "OVERLAY", "GameFontNormalLarge")
	t:SetPoint("TOPLEFT", 20, -16) t:SetText(S.title)
	local close = CreateFrame("Button", nil, frame, "UIPanelCloseButton")
	close:SetPoint("TOPRIGHT", -6, -6)
	-- opzioni (riga dedicata, ogni casella segue l'etichetta della precedente)
	local prev
	for _, k in ipairs({ "inst", "raid", "gather", "nolvl", "goals" }) do
		local cb = CreateFrame("CheckButton", nil, frame, "UICheckButtonTemplate")
		cb:SetSize(22, 22)
		if prev then cb:SetPoint("LEFT", prev.lbl, "RIGHT", 14, 0) else cb:SetPoint("TOPLEFT", 16, -44) end
		cb.lbl = cb.Text or cb:CreateFontString(nil, "OVERLAY", "GameFontNormalSmall")
		if not cb.Text then cb.lbl:SetPoint("LEFT", cb, "RIGHT", 0, 1) end
		cb.lbl:SetText(S[k])
		cb:SetChecked(db().opts[k])
		cb:SetScript("OnClick", function(self) db().opts[k] = self:GetChecked() and true or false refresh() end)
		prev = cb
	end
	local function btn(w, label, anchor, x, fn)
		local b = CreateFrame("Button", nil, frame, "UIPanelButtonTemplate")
		b:SetSize(w, 22) b:SetText(label)
		if anchor then b:SetPoint("LEFT", anchor, "RIGHT", x, 0) else b:SetPoint("TOPLEFT", 20, -74) end
		b:SetScript("OnClick", fn)
		return b
	end
	local bBudget
	local bRank = btn(90, S.rank, nil, 0, function() mode = "rank" refresh() end)
	local bPlan = btn(90, S.plan, bRank, 4, function() mode = "plan" refresh() end)
	bBudget = btn(90, string.format(S.budget, db().budget), bPlan, 4, function(self)
		db().budget = db().budget % 4 + 1
		self:SetText(string.format(S.budget, db().budget)) refresh()
	end)
	local bSess = btn(150, S.start, bBudget, 10, function(self)
		if sess then AF.StopSession() self:SetText(S.start) else AF.StartSession() self:SetText(S.stop) end
		refresh()
	end)
	local sf = CreateFrame("ScrollFrame", "ArcanoFarmScroll", frame, "UIPanelScrollFrameTemplate")
	sf:SetPoint("TOPLEFT", 20, -108)
	sf:SetPoint("BOTTOMRIGHT", -40, 62)
	local child = CreateFrame("Frame", nil, sf)
	child:SetSize(560, 10)
	sf:SetScrollChild(child)
	text = child:CreateFontString(nil, "OVERLAY", "GameFontHighlight")
	text:SetPoint("TOPLEFT", 0, 0) text:SetWidth(556) text:SetJustifyH("LEFT") text:SetSpacing(4)
	status = frame:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
	status:SetPoint("BOTTOMLEFT", 20, 18) status:SetWidth(600) status:SetJustifyH("LEFT")
	frame:SetScript("OnShow", refresh)
end

SLASH_ARCANOFARM1, SLASH_ARCANOFARM2 = "/af", "/arcanofarm"
SlashCmdList["ARCANOFARM"] = function(msg)
	msg = (msg or ""):lower()
	if not byItem then buildIndex() end
	local id, gold = msg:match("^price%s+(%d+)%s+([%d%.]+)")
	if id then
		db().prices[tonumber(id)] = math.floor(tonumber(gold) * 10000)
		print_(string.format(S.price, tonumber(id), money(db().prices[tonumber(id)])))
		refresh() return
	elseif msg:match("^price") then print_(S.usage) return end
	if msg == "start" then AF.StartSession() return end
	if msg == "stop" then AF.StopSession() return end
	if not frame then build() end
	frame:SetShown(not frame:IsShown())
end
