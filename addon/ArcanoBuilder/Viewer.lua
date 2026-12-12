-- ArcanoBuilder - Viewer: finestra propria con i dati incorporati (dungeon / boss / missioni / reputazione / professioni ...)
local ADDON, AB = ...

local CATS = {
	{ key = "dungeon", label = "dungeon" },
	{ key = "quests", label = "quest" },
	{ key = "faction", label = "rep" },
	{ key = "craft", label = "craft" },
	{ key = "pvp", label = "pvp" },
	{ key = "coll", label = "coll" },
}
local ROW = 20
local V = {}
AB.Viewer = V

local function backdropFrame(name, parent)
	local f = CreateFrame("Frame", name, parent or UIParent, BackdropTemplateMixin and "BackdropTemplate" or nil)
	if f.SetBackdrop then
		f:SetBackdrop({ bgFile = "Interface\\DialogFrame\\UI-DialogBox-Background", edgeFile = "Interface\\Tooltips\\UI-Tooltip-Border", tile = true, tileSize = 16, edgeSize = 14, insets = { left = 3, right = 3, top = 3, bottom = 3 } })
		f:SetBackdropColor(0, 0, 0, .92)
	end
	return f
end

-- lista scorrevole con righe riusabili
local function makeList(parent, w, h, rowH, buildRow)
	local sf = CreateFrame("ScrollFrame", nil, parent, "UIPanelScrollFrameTemplate")
	sf:SetSize(w, h)
	local child = CreateFrame("Frame", nil, sf)
	child:SetSize(w, 10)
	sf:SetScrollChild(child)
	local list = { sf = sf, child = child, rows = {}, rowH = rowH }
	function list:Set(n, fill)
		for i = 1, n do
			local r = self.rows[i]
			if not r then
				r = buildRow(child, i)
				r:SetPoint("TOPLEFT", 0, -(i - 1) * rowH)
				self.rows[i] = r
			end
			r:Show()
			fill(r, i)
		end
		for i = n + 1, #self.rows do self.rows[i]:Hide() end
		child:SetHeight(math.max(n * rowH, 10))
	end
	return list
end

local qcolor = { [0] = { .62, .62, .62 }, { 1, 1, 1 }, { .12, 1, 0 }, { 0, .44, .87 }, { .64, .21, .93 }, { 1, .5, 0 } }
local function itemInfo(id)
	local name, link, quality, _, _, _, _, _, _, icon
	if C_Item and C_Item.GetItemInfo then name, link, quality, _, _, _, _, _, _, icon = C_Item.GetItemInfo(id) end
	if not icon and C_Item and C_Item.GetItemInfoInstant then icon = select(5, C_Item.GetItemInfoInstant(id)) end
	return name, quality, icon
end

local function pagesOf(cat)
	local out = {}
	for i, p in ipairs(AB.PAGES or {}) do
		if p.k == cat then out[#out + 1] = i end
	end
	table.sort(out, function(a, b)
		local pa, pb = AB.PAGES[a], AB.PAGES[b]
		local la, lb = (pa.l and pa.l[2]) or 0, (pb.l and pb.l[2]) or 0
		if cat == "dungeon" and la ~= lb then return la < lb end
		local na, nb = AB.R(pa.n), AB.R(pb.n)
		if na ~= nb then return na < nb end
		return a < b
	end)
	return out
end

local function groupLabel(page, g)
	local t = AB.R(g.n)
	if g.k == "q" then
		local lv = (g.m and g.m > 0) and ("[" .. g.m .. "] ") or ""
		t = lv .. t
		if g.f and g.f ~= "" then t = t .. " (" .. g.f:sub(1, 1) .. ")" end
	end
	return t
end

function V:Build()
	if self.frame then return end
	local f = backdropFrame("ArcanoBuilderViewer")
	self.frame = f
	f:SetSize(880, 560)
	f:SetPoint("CENTER", 120, 0)
	f:SetFrameStrata("FULLSCREEN_DIALOG")   -- sempre sopra al builder e alle altre finestre
	f:SetToplevel(true)
	f:SetMovable(true)
	f:EnableMouse(true)
	f:RegisterForDrag("LeftButton")
	f:SetScript("OnDragStart", f.StartMoving)
	f:SetScript("OnDragStop", f.StopMovingOrSizing)
	f:Hide()
	tinsert(UISpecialFrames, "ArcanoBuilderViewer")

	f.title = f:CreateFontString(nil, "OVERLAY", "GameFontNormalLarge")
	f.title:SetPoint("TOPLEFT", 16, -14)
	local close = CreateFrame("Button", nil, f, "UIPanelCloseButton")
	close:SetPoint("TOPRIGHT", -2, -2)

	-- categorie
	f.catBtns = {}
	local x = 16
	for i, c in ipairs(CATS) do
		local b = CreateFrame("Button", nil, f, "UIPanelButtonTemplate")
		b:SetSize(100, 22)
		b:SetPoint("TOPLEFT", x, -40)
		x = x + 102
		b:SetScript("OnClick", function() V:SetCat(c.key) end)
		b.cat = c
		f.catBtns[i] = b
	end

	-- colonna pagine
	f.pageList = makeList(f, 230, 440, ROW, function(parent, i)
		local b = CreateFrame("Button", nil, parent)
		b:SetSize(226, ROW)
		b:SetHighlightTexture("Interface\\QuestFrame\\UI-QuestTitleHighlight")
		b.sel = b:CreateTexture(nil, "BACKGROUND")
		b.sel:SetAllPoints()
		b.sel:SetColorTexture(1, .82, 0, .18)
		b.text = b:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
		b.text:SetPoint("LEFT", 4, 0)
		b.text:SetPoint("RIGHT", -2, 0)
		b.text:SetJustifyH("LEFT")
		b:SetScript("OnClick", function(self) V:SetPage(self.pidx) end)
		return b
	end)
	f.pageList.sf:SetPoint("TOPLEFT", 14, -70)

	-- colonna gruppi (boss / missioni / reputazione ...)
	f.hdr = f:CreateFontString(nil, "OVERLAY", "GameFontNormal")
	f.hdr:SetPoint("TOPLEFT", 270, -70)
	f.grpList = makeList(f, 270, 420, ROW, function(parent, i)
		local b = CreateFrame("Button", nil, parent)
		b:SetSize(266, ROW)
		b:SetHighlightTexture("Interface\\QuestFrame\\UI-QuestTitleHighlight")
		b.sel = b:CreateTexture(nil, "BACKGROUND")
		b.sel:SetAllPoints()
		b.sel:SetColorTexture(1, .82, 0, .18)
		b.text = b:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
		b.text:SetPoint("LEFT", 4, 0)
		b.text:SetPoint("RIGHT", -2, 0)
		b.text:SetJustifyH("LEFT")
		b:SetScript("OnClick", function(self) V:SetGroup(self.gidx) end)
		return b
	end)
	f.grpList.sf:SetPoint("TOPLEFT", 268, -92)

	-- colonna oggetti
	f.ghdr = f:CreateFontString(nil, "OVERLAY", "GameFontNormal")
	f.ghdr:SetPoint("TOPLEFT", 575, -70)
	f.itemList = makeList(f, 270, 420, 24, function(parent, i)
		local b = CreateFrame("Button", nil, parent)
		b:SetSize(266, 24)
		b:SetHighlightTexture("Interface\\QuestFrame\\UI-QuestTitleHighlight")
		b.sel = b:CreateTexture(nil, "BACKGROUND")
		b.sel:SetAllPoints()
		b.sel:SetColorTexture(.2, 1, .2, .22)
		b.icon = b:CreateTexture(nil, "ARTWORK")
		b.icon:SetSize(20, 20)
		b.icon:SetPoint("LEFT", 2, 0)
		b.text = b:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
		b.text:SetPoint("LEFT", b.icon, "RIGHT", 4, 0)
		b.text:SetPoint("RIGHT", -2, 0)
		b.text:SetJustifyH("LEFT")
		b:RegisterForClicks("LeftButtonUp")
		b:SetScript("OnEnter", function(self)
			GameTooltip:SetOwner(self, "ANCHOR_LEFT")
			GameTooltip:SetHyperlink("item:" .. self.itemID)
			GameTooltip:Show()
		end)
		b:SetScript("OnLeave", function() GameTooltip:Hide() end)
		b:SetScript("OnClick", function(self)
			if IsShiftKeyDown() then
				local _, link = C_Item.GetItemInfo(self.itemID)
				if link and ChatEdit_InsertLink then ChatEdit_InsertLink(link) end
			end
		end)
		return b
	end)
	f.itemList.sf:SetPoint("TOPLEFT", 574, -92)

	f.info = f:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
	f.info:SetPoint("BOTTOMLEFT", 16, 12)
	f.info:SetText("Dati: AtlasLoot Forever (GPLv2) + Dungeon Master (GPLv3)")
end

function V:SetCat(cat, keepPage)
	self:Build()
	local f = self.frame
	self.cat = cat
	for _, b in ipairs(f.catBtns) do
		b:SetText(AB.L(b.cat.label))
		b:SetEnabled(b.cat.key ~= cat)
	end
	local list = pagesOf(cat)
	self.pages = list
	f.pageList:Set(#list, function(r, i)
		local pi = list[i]
		local p = AB.PAGES[pi]
		r.pidx = pi
		local name = AB.R(p.n)
		local tag = (cat == "dungeon" or cat == "quests") and (p.s == "dm" and " |cff888888[DM]|r" or " |cff888888[AL]|r") or ""
		local lv = (p.l and (p.l[2] or 0) > 0) and ("|cffaaaaaa" .. p.l[2] .. "-" .. (p.l[3] or "?") .. "|r ") or ""
		r.text:SetText(lv .. name .. tag)
		r.sel:SetShown(pi == self.page)
	end)
	if not keepPage then
		self.page = nil
		if #list > 0 then self:SetPage(list[1]) end
	end
end

function V:SetPage(pi, keepGroup)
	self:Build()
	local f = self.frame
	local p = AB.PAGES[pi]
	if not p then return end
	if self.cat ~= p.k then self:SetCat(p.k, true) end
	self.page = pi
	for i, r in ipairs(f.pageList.rows) do if r:IsShown() then r.sel:SetShown(r.pidx == pi) end end
	local lv = ""
	if p.l and (p.l[2] or 0) > 0 then lv = string.format("  (lv %d-%d)", p.l[2], p.l[3] or p.l[2]) end
	f.hdr:SetText(AB.R(p.n) .. lv)
	f.title:SetText(AB.L("title"))
	local n = #p.g
	f.grpList:Set(n, function(r, i)
		local g = p.g[i]
		r.gidx = i
		r.text:SetText(groupLabel(p, g))
		r.sel:SetShown(false)
		r.text:SetTextColor(g.k == "t" and .7 or 1, g.k == "t" and .7 or 1, g.k == "t" and .7 or 1)
		if g.k == "q" and g.f == "Horde" then r.text:SetTextColor(1, .45, .45)
		elseif g.k == "q" and g.f == "Alliance" then r.text:SetTextColor(.5, .7, 1) end
	end)
	f.grpList.sf:SetVerticalScroll(0)
	self.group = nil
	if not keepGroup and n > 0 then self:SetGroup(1) end
end

function V:SetGroup(gi, hiliteItem)
	self:Build()
	local f = self.frame
	local p = AB.PAGES[self.page]
	local g = p and p.g[gi]
	if not g then return end
	self.group = gi
	for _, r in ipairs(f.grpList.rows) do if r:IsShown() then r.sel:SetShown(r.gidx == gi) end end
	f.ghdr:SetText(AB.R(g.n))
	local items = g.i
	self.pendingNames = false
	f.itemList:Set(#items, function(r, i)
		local id = items[i]
		r.itemID = id
		local name, q, icon = itemInfo(id)
		if not name then
			self.pendingNames = true
			if C_Item and C_Item.RequestLoadItemDataByID then pcall(C_Item.RequestLoadItemDataByID, id) end
		end
		r.icon:SetTexture(icon or "Interface\\Icons\\INV_Misc_QuestionMark")
		r.text:SetText(name or ("item:" .. id))
		local c = qcolor[q or 1] or qcolor[1]
		r.text:SetTextColor(c[1], c[2], c[3])
		r.sel:SetShown(hiliteItem == id)
	end)
	f.itemList.sf:SetVerticalScroll(0)
	if self.pendingNames and not self.retrying then
		self.retrying = true
		C_Timer.After(1.2, function()
			self.retrying = false
			if f:IsShown() and self.group == gi then self:SetGroup(gi, hiliteItem) end
		end)
	end
end

-- porta la riga del gruppo in vista e la fa lampeggiare
function V:FocusGroup(gi, hiliteItem)
	local f = self.frame
	local sf = f.grpList.sf
	local y = (gi - 1) * ROW
	local viewH = sf:GetHeight()
	local cur = sf:GetVerticalScroll()
	local maxS = math.max(0, f.grpList.child:GetHeight() - viewH)
	local want = math.min(maxS, math.max(0, y - viewH / 2 + ROW))
	sf:SetVerticalScroll(want)
	local row = f.grpList.rows[gi]
	if row then AB.Blink(row, 10) end
	-- stessa cosa per la pagina nella colonna di sinistra
	local pl = f.pageList
	for i, pi in ipairs(self.pages or {}) do
		if pi == self.page then
			local py = (i - 1) * ROW
			pl.sf:SetVerticalScroll(math.min(math.max(0, pl.child:GetHeight() - pl.sf:GetHeight()), math.max(0, py - pl.sf:GetHeight() / 2)))
			break
		end
	end
end

function V:Show(pi, gi, itemID)
	self:Build()
	local f = self.frame
	f:Show()
	f:Raise()
	if AB.ApplyLook then AB.ApplyLook() end
	self:SetPage(pi, true)
	self:SetGroup(gi or 1, itemID)
	-- il layout dello scroll si aggiorna al frame successivo: poi centro e lampeggio
	C_Timer.After(0.05, function() if f:IsShown() then self:FocusGroup(gi or 1, itemID) end end)
end

function V:Toggle()
	self:Build()
	if self.frame:IsShown() then self.frame:Hide() return end
	self.frame:Show()
	self.frame:Raise()
	if AB.ApplyLook then AB.ApplyLook() end
	if not self.page then self:SetCat("dungeon") end
end

-- indice delle fonti apribili per un oggetto: prima la scelta migliore, con Ctrl+clic si passa alla successiva
function AB.OpenSource(id, alt)
	local list = AB.index[id]
	if not (list and list[1]) then AB.Print(AB.L("unknown")) return end
	local cur = AB.cur or {}
	local picked = AB.PickSource(id, cur.level, cur.token) or list[1]
	local order = { picked }
	for _, s in ipairs(list) do if s ~= picked then order[#order + 1] = s end end
	AB.altCursor = AB.altCursor or {}
	local k = 1
	if alt then
		k = ((AB.altCursor[id] or 1) % #order) + 1
	end
	AB.altCursor[id] = k
	local s = order[k]
	if not (s and s.page) then AB.Print(AB.L("unknown")) return end
	V:Show(s.page, s.grp, id)
end

-- ---------------------------------------------------------------- "Da ottenere": oggetti consigliati che non hai, raggruppati per fonte
local function groupLabel2(s)
	if not s then return AB.L("unknown") end
	local lv = (s.dmin and s.dmin > 0) and (" |cffaaaaaa[" .. s.dmin .. "+]|r") or ""
	if s.kind == "dmboss" then return AB.L("dungeon") .. ": " .. tostring(s.area) .. lv
	elseif s.kind == "dmtrash" then return AB.L("dungeon") .. ": " .. tostring(s.area) .. " - " .. AB.L("trash") .. lv
	elseif s.kind == "dmquest" then return AB.L("quest") .. ": " .. tostring(s.area ~= "" and s.area or "?") .. lv
	elseif s.kind == "faction" then return AB.L("rep") .. ": " .. tostring(s.area)
	elseif s.kind == "craft" then return AB.L("craft") .. ": " .. tostring(s.area)
	end
	return AB.L(s.kind) .. ": " .. tostring(s.area or "")
end

local QHEX = { [0] = "9d9d9d", "ffffff", "1eff00", "0070dd", "a335ee", "ff8000" }

function V:ShowMissing(items, level, token, title)
	if not self.mframe then
		local f = backdropFrame("ArcanoBuilderMissing")
		self.mframe = f
		f:SetSize(520, 540)
		f:SetPoint("CENTER", -80, 0)
		f:SetFrameStrata("FULLSCREEN_DIALOG")
		f:SetToplevel(true)
		f:SetMovable(true)
		f:EnableMouse(true)
		f:RegisterForDrag("LeftButton")
		f:SetScript("OnDragStart", f.StartMoving)
		f:SetScript("OnDragStop", f.StopMovingOrSizing)
		f:Hide()
		tinsert(UISpecialFrames, "ArcanoBuilderMissing")
		f.title = f:CreateFontString(nil, "OVERLAY", "GameFontNormalLarge")
		f.title:SetPoint("TOPLEFT", 16, -14)
		local close = CreateFrame("Button", nil, f, "UIPanelCloseButton")
		close:SetPoint("TOPRIGHT", -2, -2)
		f.list = makeList(f, 466, 470, 20, function(parent, i)
			local b = CreateFrame("Button", nil, parent)
			b:SetSize(462, 20)
			b:SetHighlightTexture("Interface\\QuestFrame\\UI-QuestTitleHighlight")
			b.text = b:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
			b.text:SetPoint("LEFT", 4, 0)
			b.text:SetPoint("RIGHT", -2, 0)
			b.text:SetJustifyH("LEFT")
			b:RegisterForClicks("LeftButtonUp")
			b:SetScript("OnEnter", function(self)
				if not self.itemID then return end
				GameTooltip:SetOwner(self, "ANCHOR_RIGHT")
				GameTooltip:SetHyperlink("item:" .. self.itemID)
				GameTooltip:Show()
			end)
			b:SetScript("OnLeave", function() GameTooltip:Hide() end)
			b:SetScript("OnClick", function(self) if self.itemID then AB.OpenSource(self.itemID, IsControlKeyDown()) end end)
			return b
		end)
		f.list.sf:SetPoint("TOPLEFT", 14, -44)
	end
	local f = self.mframe
	f.title:SetText((title or AB.L("missingtitle")) .. " (" .. #items .. ")")
	-- raggruppa per fonte scelta per questo livello
	local groups, order = {}, {}
	for _, it in ipairs(items) do
		local list = AB.index[it.id]
		local s = (AB.PickSource and AB.PickSource(it.id, level, token)) or (list and list[1])
		local label = groupLabel2(s)
		local g = groups[label]
		if not g then g = { label = label, items = {} } groups[label] = g order[#order + 1] = g end
		g.items[#g.items + 1] = it
	end
	table.sort(order, function(a, b)
		if #a.items ~= #b.items then return #a.items > #b.items end
		return a.label < b.label
	end)
	local lines = {}
	for _, g in ipairs(order) do
		lines[#lines + 1] = { header = "|cffffd100" .. g.label .. "|r  |cff888888(" .. #g.items .. ")|r" }
		for _, it in ipairs(g.items) do lines[#lines + 1] = { it = it } end
	end
	f.list:Set(#lines, function(r, i)
		local ln = lines[i]
		if ln.header then
			r.itemID = nil
			r.text:SetText(ln.header)
		else
			local it = ln.it
			r.itemID = it.id
			r.text:SetText(string.format("   |cff999999%s:|r |cff%s%s|r", it.slot, QHEX[it.q or 1] or "ffffff", it.n or ("item:" .. it.id)))
		end
	end)
	f.list.sf:SetVerticalScroll(0)
	f:Show()
	f:Raise()
	if AB.ApplyLook then AB.ApplyLook() end
end

-- ---------------------------------------------------------------- esporta la build come testo da copiare
function V:ShowExport(text)
	if not self.eframe then
		local f = backdropFrame("ArcanoBuilderExport")
		self.eframe = f
		f:SetSize(560, 420)
		f:SetPoint("CENTER", 0, 0)
		f:SetFrameStrata("FULLSCREEN_DIALOG")
		f:SetToplevel(true)
		f:SetMovable(true)
		f:EnableMouse(true)
		f:RegisterForDrag("LeftButton")
		f:SetScript("OnDragStart", f.StartMoving)
		f:SetScript("OnDragStop", f.StopMovingOrSizing)
		f:Hide()
		tinsert(UISpecialFrames, "ArcanoBuilderExport")
		f.title = f:CreateFontString(nil, "OVERLAY", "GameFontNormalLarge")
		f.title:SetPoint("TOPLEFT", 16, -14)
		local close = CreateFrame("Button", nil, f, "UIPanelCloseButton")
		close:SetPoint("TOPRIGHT", -2, -2)
		local sf = CreateFrame("ScrollFrame", nil, f, "UIPanelScrollFrameTemplate")
		sf:SetPoint("TOPLEFT", 16, -44)
		sf:SetPoint("BOTTOMRIGHT", -36, 16)
		local eb = CreateFrame("EditBox", nil, sf)
		eb:SetMultiLine(true)
		eb:SetAutoFocus(false)
		eb:SetFontObject("ChatFontNormal")
		eb:SetWidth(500)
		eb:SetScript("OnEscapePressed", function(self) self:ClearFocus() f:Hide() end)
		sf:SetScrollChild(eb)
		f.edit = eb
	end
	local f = self.eframe
	f.title:SetText(AB.L("exporttitle"))
	f:Show()
	f:Raise()
	if AB.ApplyLook then AB.ApplyLook() end
	f.edit:SetText(text)
	f.edit:HighlightText()
	f.edit:SetFocus()
end

-- ---------------------------------------------------------------- pesi delle statistiche modificabili
local STATNAME = {
	it = { STRENGTH = "Forza", AGILITY = "Agilita'", INTELLECT = "Intelletto", SPIRIT = "Spirito", STAMINA = "Tempra", ATTACK_POWER = "Pot. d'attacco",
		SPELL_POWER = "Pot. magico", HEALING_POWER = "Pot. di cura", MANA_REGENERATION = "Rigen. mana", CRIT_RATING = "Critico", HIT_RATING = "Colpire",
		DEFENSE_SKILL_RATING = "Difesa", DODGE_RATING = "Schivata", PARRY_RATING = "Parata", BLOCK_RATING = "Blocco", ARMOR = "Armatura",
		dpsM = "DPS mischia", dpsR = "DPS distanza" },
	en = { STRENGTH = "Strength", AGILITY = "Agility", INTELLECT = "Intellect", SPIRIT = "Spirit", STAMINA = "Stamina", ATTACK_POWER = "Attack power",
		SPELL_POWER = "Spell power", HEALING_POWER = "Healing power", MANA_REGENERATION = "Mana regen", CRIT_RATING = "Crit", HIT_RATING = "Hit",
		DEFENSE_SKILL_RATING = "Defense", DODGE_RATING = "Dodge", PARRY_RATING = "Parry", BLOCK_RATING = "Block", ARMOR = "Armor",
		dpsM = "Melee DPS", dpsR = "Ranged DPS" },
}

function V:ShowWeights(token, roleIdx, onChange)
	local cdef = AB.CLASSES[token]
	local rd = cdef and cdef.roles[math.min(roleIdx, #cdef.roles)]
	if not rd then return end
	local keys = {}
	for k in pairs(rd[3]) do keys[#keys + 1] = k end
	table.sort(keys)
	if not self.wframe then
		local f = backdropFrame("ArcanoBuilderWeights")
		self.wframe = f
		f:SetPoint("CENTER", 200, 0)
		f:SetFrameStrata("FULLSCREEN_DIALOG")
		f:SetToplevel(true)
		f:SetMovable(true)
		f:EnableMouse(true)
		f:RegisterForDrag("LeftButton")
		f:SetScript("OnDragStart", f.StartMoving)
		f:SetScript("OnDragStop", f.StopMovingOrSizing)
		f:Hide()
		tinsert(UISpecialFrames, "ArcanoBuilderWeights")
		f.title = f:CreateFontString(nil, "OVERLAY", "GameFontNormalLarge")
		f.title:SetPoint("TOPLEFT", 16, -14)
		f.hint = f:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
		f.hint:SetPoint("TOPLEFT", 16, -40)
		local close = CreateFrame("Button", nil, f, "UIPanelCloseButton")
		close:SetPoint("TOPRIGHT", -2, -2)
		f.rows = {}
		f.reset = CreateFrame("Button", nil, f, "UIPanelButtonTemplate")
		f.reset:SetSize(130, 22)
	end
	local f = self.wframe
	f.token, f.roleIdx, f.onChange = token, roleIdx, onChange
	local en = AB.db and AB.db.lang == "en"
	local names = STATNAME[en and "en" or "it"]
	f.title:SetText(AB.L("weightstitle"))
	f.hint:SetText(AB.L("weightshint"))
	f:SetSize(340, 90 + #keys * 26)
	f.reset:ClearAllPoints()
	f.reset:SetPoint("BOTTOMLEFT", 16, 14)
	f.reset:SetText(AB.L("weightsreset"))
	local wk = AB.WeightsKey(token, roleIdx)
	local function overrides()
		AB.db.weights = AB.db.weights or {}
		return AB.db.weights[wk]
	end
	local function refreshRow(row)
		local ov = overrides()
		local v = (ov and ov[row.key] ~= nil) and ov[row.key] or rd[3][row.key]
		row.edit:SetText(string.format("%g", v))
		row.label:SetTextColor(ov and ov[row.key] ~= nil and 1 or .85, ov and ov[row.key] ~= nil and .82 or .85, ov and ov[row.key] ~= nil and 0 or .85)
	end
	for i, k in ipairs(keys) do
		local row = f.rows[i]
		if not row then
			row = { label = f:CreateFontString(nil, "OVERLAY", "GameFontHighlight") }
			row.edit = CreateFrame("EditBox", nil, f, "InputBoxTemplate")
			row.edit:SetSize(60, 20)
			row.edit:SetAutoFocus(false)
			row.edit:SetJustifyH("CENTER")
			row.def = f:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
			f.rows[i] = row
			row.edit:SetScript("OnEnterPressed", function(self)
				local val = tonumber(self:GetText())
				self:ClearFocus()
				if val then
					AB.db.weights = AB.db.weights or {}
					local key = AB.WeightsKey(f.token, f.roleIdx)
					local t = AB.db.weights[key] or {}
					if math.abs(val - f.cdefWeights[row.key]) < 1e-9 then t[row.key] = nil else t[row.key] = val end
					AB.db.weights[key] = next(t) and t or nil
					if f.onChange then f.onChange() end
				end
				refreshRow(row)
			end)
			row.edit:SetScript("OnEscapePressed", function(self) self:ClearFocus() refreshRow(row) end)
		end
		row.key = k
		row.label:ClearAllPoints()
		row.label:SetPoint("TOPLEFT", 20, -62 - (i - 1) * 26)
		row.label:SetText(names[k] or k)
		row.edit:ClearAllPoints()
		row.edit:SetPoint("TOPLEFT", 190, -58 - (i - 1) * 26)
		row.def:ClearAllPoints()
		row.def:SetPoint("LEFT", row.edit, "RIGHT", 10, 0)
		row.def:SetText("(" .. string.format("%g", rd[3][k]) .. ")")
		row.label:Show() row.edit:Show() row.def:Show()
	end
	for i = #keys + 1, #f.rows do f.rows[i].label:Hide() f.rows[i].edit:Hide() f.rows[i].def:Hide() end
	f.cdefWeights = rd[3]
	f.reset:SetScript("OnClick", function()
		if AB.db.weights then AB.db.weights[wk] = nil end
		for i = 1, #keys do refreshRow(f.rows[i]) end
		if f.onChange then f.onChange() end
	end)
	for i = 1, #keys do refreshRow(f.rows[i]) end
	f:Show()
	f:Raise()
	if AB.ApplyLook then AB.ApplyLook() end
end
