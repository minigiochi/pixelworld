-- ArcanoBuilder - UI: finestra, anteprima 3D, integrazione Preferiti AtlasLoot
local ADDON, AB = ...
local GetItemInfo = (C_Item and C_Item.GetItemInfo) or _G.GetItemInfo
local GetItemInfoInstant = (C_Item and C_Item.GetItemInfoInstant) or _G.GetItemInfoInstant
local GetItemStats = (C_Item and C_Item.GetItemStats) or _G.GetItemStats

local st = { class = nil, roleIdx = 1, level = 60, result = nil }
local roleDef   -- dichiarata sotto
local frame, rows = nil, {}
local ROW_H = 46

local function backdropFrame(name, parent)
	local tpl = BackdropTemplateMixin and "BackdropTemplate" or nil
	local f = CreateFrame("Frame", name, parent or UIParent, tpl)
	if f.SetBackdrop then
		f:SetBackdrop({ bgFile = "Interface\\DialogFrame\\UI-DialogBox-Background",
			edgeFile = "Interface\\DialogFrame\\UI-DialogBox-Border", tile = true, tileSize = 32, edgeSize = 32,
			insets = { left = 8, right = 8, top = 8, bottom = 8 } })
	end
	return f
end

local function mkButton(parent, w, h, text)
	local b = CreateFrame("Button", nil, parent, "UIPanelButtonTemplate")
	b:SetSize(w, h)
	b:SetText(text)
	return b
end

local function qualityColor(q)
	local c = ITEM_QUALITY_COLORS and ITEM_QUALITY_COLORS[q or 1]
	return c and c.r or 1, c and c.g or 1, c and c.b or 1
end

-- ---------------------------------------------------------------- popup link Wowhead
local linkBox
local function showLink(id, questID)
	if not linkBox then
		linkBox = backdropFrame("ArcanoBuilderLink", frame)
		linkBox:SetSize(430, 90)
		linkBox:SetPoint("CENTER")
		linkBox:SetFrameStrata("DIALOG")
		local t = linkBox:CreateFontString(nil, "OVERLAY", "GameFontNormal")
		t:SetPoint("TOP", 0, -16)
		linkBox.title = t
		local eb = CreateFrame("EditBox", nil, linkBox, "InputBoxTemplate")
		eb:SetSize(380, 24)
		eb:SetPoint("TOP", 0, -38)
		eb:SetAutoFocus(true)
		eb:SetScript("OnEscapePressed", function() linkBox:Hide() end)
		eb:SetScript("OnEnterPressed", function() linkBox:Hide() end)
		linkBox.eb = eb
		local x = CreateFrame("Button", nil, linkBox, "UIPanelCloseButton")
		x:SetPoint("TOPRIGHT", -2, -2)
	end
	linkBox.title:SetText(AB.L("wh"))
	linkBox.eb:SetText(questID and ("https://www.wowhead.com/forever/quest=" .. questID) or ("https://www.wowhead.com/forever/item=" .. id))
	linkBox:Show()
	linkBox.eb:HighlightText()
	linkBox.eb:SetFocus()
end

AB.ShowLink = showLink

-- ---------------------------------------------------------------- anteprima 3D
local model
local applying = false
local function dress()
	if not model or applying then return end
	applying = true
	pcall(model.Undress, model)
	if st.result then
		for slot, r in pairs(st.result) do
			if r.id then pcall(model.TryOn, model, "item:" .. r.id) end
		end
	end
	applying = false
end
local function refreshModel()
	if not model then return end
	pcall(model.SetUnit, model, "player")   -- ricarica il modello; OnModelLoaded applica gli oggetti
	C_Timer.After(0.5, dress)
end

local function createModel(parent)
	local holder = CreateFrame("Frame", nil, parent, BackdropTemplateMixin and "BackdropTemplate" or nil)
	holder:SetSize(290, 430)
	holder:SetPoint("TOPLEFT", 18, -112)
	if holder.SetBackdrop then
		holder:SetBackdrop({ bgFile = "Interface\\Tooltips\\UI-Tooltip-Background",
			edgeFile = "Interface\\Tooltips\\UI-Tooltip-Border", tile = true, tileSize = 16, edgeSize = 14,
			insets = { left = 3, right = 3, top = 3, bottom = 3 } })
		holder:SetBackdropColor(0, 0, 0, .6)
	end
	model = CreateFrame("DressUpModel", "ArcanoBuilderModel", holder)
	model:SetPoint("TOPLEFT", 4, -4)
	model:SetPoint("BOTTOMRIGHT", -4, 4)
	model:EnableMouse(true)
	model:EnableMouseWheel(true)
	local facing, scale = 0, 1
	model:SetScript("OnMouseDown", function(self, btn)
		self.dragging = true
		self.lastX = GetCursorPosition()
	end)
	model:SetScript("OnMouseUp", function(self) self.dragging = false end)
	model:SetScript("OnUpdate", function(self)
		if self.dragging then
			local x = GetCursorPosition()
			facing = facing + (x - (self.lastX or x)) / 60
			self.lastX = x
			pcall(self.SetFacing, self, facing)
		end
	end)
	model:SetScript("OnMouseWheel", function(self, d)
		scale = math.max(0.5, math.min(2.5, scale + d * 0.1))
		pcall(self.SetModelScale, self, scale)
	end)
	model:SetScript("OnModelLoaded", function() if st.result and not applying then dress() end end)
	holder.label = holder:CreateFontString(nil, "OVERLAY", "GameFontNormalSmall")
	holder.label:SetPoint("BOTTOM", 0, 8)
	pcall(model.SetUnit, model, "player")
	return holder
end

-- ---------------------------------------------------------------- Preferiti AtlasLoot
local function getFav()
	local AL = _G.AtlasLoot
	if not (AL and AL.Addons and AL.Addons.GetAddon) then return end
	local ok, fav = pcall(AL.Addons.GetAddon, AL.Addons, "Favourites")
	if ok then return fav end
end

local function addToFavourites()
	local fav = getFav()
	if not fav or not st.result then AB.Print(AB.L("nofav")) return end
	local n = 0
	for slot, r in pairs(st.result) do
		if r.id then
			pcall(fav.AddItemID, fav, r.id)
			pcall(fav.SetAsMainItem, fav, slot, r.id)
			n = n + 1
		end
		if r.aid then pcall(fav.AddItemID, fav, r.aid) end
	end
	pcall(function() if fav.OnItemsChanged then fav:OnItemsChanged() end end)
	pcall(function() if fav.GUI and fav.GUI.ItemListUpdate then fav.GUI:ItemListUpdate() end end)
	AB.Print(string.format(AB.L("added"), n))
end

local function openFavourites()
	local fav = getFav()
	if not (fav and fav.GUI and fav.GUI.Toggle) then AB.Print(AB.L("nofav")) return end
	pcall(fav.GUI.Toggle, fav.GUI)
end

-- ---------------------------------------------------------------- righe
local function openItem(id)
	local ctrl = IsControlKeyDown()
	if AB.indexed then AB.OpenSource(id, ctrl)
	else AB.BuildIndex(nil, function() AB.OpenSource(id, ctrl) end) end   -- dallo storico l'indice puo' non essere pronto
end

local function makeRow(parent, i)
	local r = CreateFrame("Button", nil, parent)
	r:SetSize(540, ROW_H)
	r:SetPoint("TOPLEFT", 0, -(i - 1) * ROW_H)
	r.slot = r:CreateFontString(nil, "OVERLAY", "GameFontNormalSmall")
	r.slot:SetPoint("TOPLEFT", 0, -2)
	r.slot:SetWidth(90)
	r.slot:SetJustifyH("LEFT")
	r.delta = r:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")   -- confronto con l'oggetto equipaggiato
	r.delta:SetPoint("TOPLEFT", r.slot, "BOTTOMLEFT", 0, -2)
	r.delta:SetWidth(90)
	r.delta:SetJustifyH("LEFT")
	r.icon = r:CreateTexture(nil, "ARTWORK")
	r.icon:SetSize(34, 34)
	r.icon:SetPoint("LEFT", 92, 0)
	r.check = r:CreateTexture(nil, "OVERLAY", nil, 7)
	r.check:SetSize(20, 20)
	r.check:SetPoint("BOTTOMRIGHT", r.icon, "BOTTOMRIGHT", 5, -5)
	r.check:SetTexture("Interface\\RaidFrame\\ReadyCheck-Ready")
	r.check:Hide()
	r.name = r:CreateFontString(nil, "OVERLAY", "GameFontHighlight")
	r.name:SetPoint("TOPLEFT", r.icon, "TOPRIGHT", 6, -1)
	r.name:SetWidth(330)
	r.name:SetJustifyH("LEFT")
	r.src = r:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
	r.src:SetPoint("TOPLEFT", r.name, "BOTTOMLEFT", 0, -1)
	r.src:SetWidth(370)
	r.src:SetJustifyH("LEFT")
	r.alt = CreateFrame("Button", nil, r)
	r.alt:SetPoint("TOPLEFT", r.src, "BOTTOMLEFT", 0, 0)
	r.alt:SetSize(370, 12)
	r.alt.text = r.alt:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
	r.alt.text:SetAllPoints()
	r.alt.text:SetJustifyH("LEFT")
	r.alt.text:SetTextColor(1, .6, .2)
	r.swap = CreateFrame("Button", nil, r, "UIPanelButtonTemplate")
	r.swap:SetSize(34, 18)
	r.swap:SetPoint("TOPRIGHT", -38, -3)
	r.swap:SetText(AB.L("swap"))
	r.swap:SetScript("OnClick", function() if r.slotID then AB.SwapSlot(r.slotID) end end)
	r.swap:SetScript("OnEnter", function(self) GameTooltip:SetOwner(self, "ANCHOR_RIGHT") GameTooltip:SetText(AB.L("swaptip")) GameTooltip:Show() end)
	r.swap:SetScript("OnLeave", function() GameTooltip:Hide() end)
	r.wh = CreateFrame("Button", nil, r, "UIPanelButtonTemplate")
	r.wh:SetSize(34, 18)
	r.wh:SetPoint("TOPRIGHT", -2, -3)
	r.wh:SetText("WH")
	r.wh:SetScript("OnClick", function() if r.itemID then showLink(r.itemID) end end)
	r.wh:SetScript("OnEnter", function(self) GameTooltip:SetOwner(self, "ANCHOR_RIGHT") GameTooltip:SetText(AB.L("wh")) GameTooltip:Show() end)
	r.wh:SetScript("OnLeave", function() GameTooltip:Hide() end)
	r.altwh = CreateFrame("Button", nil, r, "UIPanelButtonTemplate")
	r.altwh:SetSize(34, 14)
	r.altwh:SetPoint("TOPRIGHT", -2, -26)
	r.altwh:SetText("WH")
	r.altwh:SetScript("OnClick", function() if r.altID then showLink(r.altID) end end)
	r.altwh:SetScript("OnEnter", function(self) GameTooltip:SetOwner(self, "ANCHOR_RIGHT") GameTooltip:SetText(AB.L("wh")) GameTooltip:Show() end)
	r.altwh:SetScript("OnLeave", function() GameTooltip:Hide() end)
	r:RegisterForClicks("LeftButtonUp", "RightButtonUp")
	local function tip(self, id)
		if not id then return end
		GameTooltip:SetOwner(self, "ANCHOR_RIGHT")
		GameTooltip:SetHyperlink("item:" .. id)
		GameTooltip:AddLine(AB.L("clickhint"), .5, .8, 1)
		GameTooltip:Show()
	end
	r:SetScript("OnEnter", function(self) tip(self, self.itemID) end)
	r:SetScript("OnLeave", function() GameTooltip:Hide() end)
	r:SetScript("OnClick", function(self, btn)
		if not self.itemID then return end
		if btn == "RightButton" then AB.ToggleGoal(self.itemID, self.slotID) else openItem(self.itemID) end
	end)
	r.alt:SetScript("OnEnter", function(self) tip(self, r.altID) end)
	r.alt:SetScript("OnLeave", function() GameTooltip:Hide() end)
	r.alt:RegisterForClicks("LeftButtonUp")
	r.alt:SetScript("OnClick", function() if r.altID then openItem(r.altID) end end)
	return r
end

local PAIRS = { [11] = { 11, 12 }, [12] = { 11, 12 }, [13] = { 13, 14 }, [14] = { 13, 14 } }
local function isEquipped(slot, id)
	if not GetInventoryItemID then return false end
	for _, s in ipairs(PAIRS[slot] or { slot }) do
		if GetInventoryItemID("player", s) == id then return true end
	end
	return false
end

-- punteggio dell'oggetto equipaggiato nello slot (per le coppie anelli/monili: il peggiore, cioe' quello che sostituiresti)
local function equippedScore(slot)
	if not GetInventoryItemID then return nil end
	local cdef = AB.CLASSES[st.class]
	local role = AB.EffectiveWeights(st.class, st.roleIdx)
	local worst, any = nil, false
	for _, s in ipairs(PAIRS[slot] or { slot }) do
		local eid = GetInventoryItemID("player", s)
		if not eid then return 0, false end       -- slot vuoto: qualunque oggetto e' un miglioramento
		local info = AB.ReadItem(eid)
		if not info then return nil end            -- dati non ancora in cache
		local _, mult = AB.TypeCheck(info.loc, info.cls, info.sub, cdef, st.level)
		local sc = AB.Score(info, role, slot) * (mult or 1)
		if not worst or sc < worst then worst = sc end
		any = true
	end
	return worst, any
end

local function deltaText(slot, res)
	if not res.sc then return "" end
	if isEquipped(slot, res.id) then return "|cff99aa99=|r" end
	local eq, has = equippedScore(slot)
	if eq == nil then return "" end
	if not has then return "|cff33ff66" .. AB.L("newitem") .. "|r" end
	local pct = (res.sc - eq) / math.max(eq, 1) * 100
	if pct >= 1 then return string.format("|cff33ff66+%d%%|r", pct + .5)
	elseif pct <= -1 then return string.format("|cffff5555%d%%|r", pct - .5) end
	return "|cffcccccc~0%|r"
end

local function updateRows()
	for i, s in ipairs(AB.SLOTS) do
		local r = rows[i]
		r.slot:SetText(AB.SlotName(s))
		local res = st.result and st.result[s[1]]
		if res and res.id then
			r.itemID = res.id
			r.slotID = s[1]
			r.swap:SetShown(res.o ~= nil and #res.o > 0)
			r.wh:Show()
			r.check:SetShown(isEquipped(s[1], res.id))
			r.delta:SetText(deltaText(s[1], res))
			r.icon:SetTexture(select(5, GetItemInfoInstant(res.id)))
			r.name:SetText(res.n or ("item:" .. res.id))
			r.name:SetTextColor(qualityColor(res.q))
			r.src:SetText(res.t or "")
			if res.aid then
				r.altID = res.aid
				r.altwh:Show()
				r.alt.text:SetText(res.at or "")
			else
				r.altID = nil
				r.altwh:Hide()
				r.alt.text:SetText("")
			end
		else
			r.itemID, r.altID, r.slotID = nil, nil, nil
			r.swap:Hide()
			r.delta:SetText("")
			r.wh:Hide()
			r.altwh:Hide()
			r.check:Hide()
			r.icon:SetTexture(136509)
			r.name:SetText(st.result and ((res and res.note) or AB.L("empty")) or "")
			r.name:SetTextColor(.6, .6, .6)
			r.src:SetText("")
			r.alt.text:SetText("")
		end
	end
end

-- ---------------------------------------------------------------- snapshot + storico
local function makeSlots(res)
	local out = {}
	for slot, r in pairs(res) do
		if r.pick then
			local info = r.pick.info
			local txt = AB.SourceText(r.pick.id)
			if info.rep then
				txt = AB.L("rep") .. ": " .. info.rep.faction .. " - " .. info.rep.standing .. "  |  " .. txt
			end
			local e = { id = r.pick.id, n = info.name, q = info.quality, t = txt, sc = r.pick.score }
			if r.alt then
				e.aid, e.an, e.aq = r.alt.id, r.alt.info.name, r.alt.info.quality
				e.at = AB.L("alt") .. ": " .. (r.alt.info.name or "?") .. " - " .. AB.SourceText(r.alt.id)
			end
			if r.others and #r.others > 0 then
				e.o = {}
				for _, c in ipairs(r.others) do
					local t2 = AB.SourceText(c.id)
					if c.info.rep then
						t2 = AB.L("rep") .. ": " .. c.info.rep.faction .. " - " .. c.info.rep.standing .. "  |  " .. t2
					end
					e.o[#e.o + 1] = { id = c.id, n = c.info.name, q = c.info.quality, t = t2, sc = c.score }
				end
			end
			out[slot] = e
		end
	end
	local mh = res[16] and res[16].pick
	for _, s in ipairs(AB.SLOTS) do
		if not out[s[1]] then
			if s[1] == 17 and mh and mh.info.loc == "INVTYPE_2HWEAPON" then
				out[s[1]] = { note = AB.L("twohand") }
			else
				out[s[1]] = { note = AB.L("noitem") }
			end
		end
	end
	return out
end

-- alterna l'oggetto dello slot col prossimo migliore (ruota la lista)
function AB.SwapSlot(slot)
	local e = st.result and st.result[slot]
	if not e or not e.o or #e.o == 0 then return end
	local nxt = table.remove(e.o, 1)
	local rest = e.o
	rest[#rest + 1] = { id = e.id, n = e.n, q = e.q, t = e.t, sc = e.sc }
	nxt.o = rest
	st.result[slot] = nxt
	updateRows()
	refreshModel()
end

-- obiettivi: oggetti segnati dall'utente (tasto destro su una riga)
function AB.ToggleGoal(id, slot)
	AB.db.goals = AB.db.goals or {}
	local g = AB.db.goals
	for i, e in ipairs(g) do
		if e.id == id then table.remove(g, i) AB.Print(AB.L("goalremoved")) return end
	end
	local res = slot and st.result and st.result[slot]
	local sn = slot and AB.SlotName(AB.SLOTS[1]) and "" or ""
	for _, s in ipairs(AB.SLOTS) do if s[1] == slot then sn = AB.SlotName(s) end end
	g[#g + 1] = { id = id, n = res and res.n, q = res and res.q, slot = sn }
	AB.Print(AB.L("goaladded"))
end
-- importa un codice AB1|CLASSE|ruolo|livello|slot:id,...
function AB.ImportCode(code)
	local cls, role, lvl, body = tostring(code or ""):match("AB1|(%u+)|(%d+)|(%d+)|([%d:,]*)")
	if not cls or not AB.CLASSES[cls] then AB.Print(AB.L("badcode")) return end
	local result = {}
	for slotS, idS in body:gmatch("(%d+):(%d+)") do
		local slot, id = tonumber(slotS), tonumber(idS)
		local name, _, q = GetItemInfo(id)
		if C_Item and C_Item.RequestLoadItemDataByID then pcall(C_Item.RequestLoadItemDataByID, id) end
		result[slot] = { id = id, n = name, q = q, t = AB.SourceText(id) }
	end
	for _, s in ipairs(AB.SLOTS) do if not result[s[1]] then result[s[1]] = { note = AB.L("noitem") } end end
	st.class, st.roleIdx, st.level = cls, tonumber(role), tonumber(lvl)
	st.result = result
	AB.cur = { level = st.level, token = st.class }
	if frame then refreshControls() updateRows() refreshModel() end
	AB.Print(AB.L("imported"))
end

function AB.ShowGoals()
	local g = AB.db and AB.db.goals or {}
	if #g == 0 then AB.Print(AB.L("nogoals")) return end
	local list = {}
	for _, e in ipairs(g) do list[#list + 1] = { slot = e.slot ~= "" and e.slot or "*", id = e.id, n = e.n, q = e.q } end
	AB.Viewer:ShowMissing(list, st.level or 60, st.class, AB.L("goalstitle"))
end

local HIST_MAX = 40
local function saveHistory(slots)
	local db = AB.db
	if not db then return end
	db.history = db.history or {}
	local h = db.history
	for i = #h, 1, -1 do
		if h[i].class == st.class and h[i].roleIdx == st.roleIdx and h[i].level == st.level then table.remove(h, i) end
	end
	table.insert(h, 1, { ts = time(), class = st.class, roleIdx = st.roleIdx, level = st.level, slots = slots })
	while #h > HIST_MAX do table.remove(h) end
end

-- ---------------------------------------------------------------- menu a elenco
local menuFrame, menuCatcher
local function closeMenu()
	if menuFrame then menuFrame:Hide() end
	if menuCatcher then menuCatcher:Hide() end
end
local function showMenu(anchor, entries, width)
	if not menuFrame then
		menuCatcher = CreateFrame("Button", nil, UIParent)
		menuCatcher:SetAllPoints(UIParent)
		menuCatcher:SetFrameStrata("FULLSCREEN")
		menuCatcher:SetScript("OnClick", closeMenu)
		menuFrame = backdropFrame("ArcanoBuilderMenu")
		menuFrame:SetFrameStrata("FULLSCREEN_DIALOG")
		menuFrame.items = {}
	end
	local w = width or anchor:GetWidth()
	menuFrame:ClearAllPoints()
	menuFrame:SetPoint("TOPLEFT", anchor, "BOTTOMLEFT", 0, 2)
	menuFrame:SetSize(w + 8, #entries * 20 + 20)
	for i, e in ipairs(entries) do
		local b = menuFrame.items[i]
		if not b then
			b = CreateFrame("Button", nil, menuFrame)
			b:SetHeight(20)
			b.text = b:CreateFontString(nil, "OVERLAY", "GameFontHighlight")
			b.text:SetPoint("LEFT", 6, 0)
			b:SetHighlightTexture("Interface\\QuestFrame\\UI-QuestTitleHighlight")
			menuFrame.items[i] = b
		end
		b:ClearAllPoints()
		b:SetPoint("TOPLEFT", 10, -10 - (i - 1) * 20)
		b:SetPoint("RIGHT", menuFrame, "RIGHT", -10, 0)
		b.text:SetText(e.text)
		local c = e.color or { 1, 1, 1 }
		b.text:SetTextColor(c[1], c[2], c[3])
		b:SetScript("OnClick", function() closeMenu() e.func() end)
		b:Show()
	end
	for i = #entries + 1, #menuFrame.items do menuFrame.items[i]:Hide() end
	menuCatcher:Show()
	menuFrame:Show()
	menuFrame:Raise()
end

-- ---------------------------------------------------------------- controlli
local ctl = {}
function roleDef()
	local c = AB.CLASSES[st.class]
	return c.roles[math.min(st.roleIdx, #c.roles)]
end
local function refreshControls()
	local c = AB.CLASSES[st.class]
	st.roleIdx = math.min(st.roleIdx, #c.roles)
	local cc = RAID_CLASS_COLORS and RAID_CLASS_COLORS[st.class]
	local lname = LOCALIZED_CLASS_NAMES_MALE and LOCALIZED_CLASS_NAMES_MALE[st.class] or st.class
	ctl.class:SetText(lname)
	if cc then ctl.class:GetFontString():SetTextColor(cc.r, cc.g, cc.b) end
	local rd = roleDef()
	ctl.role:SetText(AB.L(rd[2]) .. " (" .. AB.L(rd[1]) .. ")")
	ctl.level:SetText(tostring(st.level))
	ctl.gen:SetText(AB.L("generate"))
	ctl.fav:SetText(AB.L("favs"))
	ctl.openfav:SetText(AB.L("openfavs"))
	ctl.hist:SetText(AB.L("history"))
	ctl.db:SetText(AB.L("database"))
	for _, k in ipairs({ "rep", "pvp", "craft", "world", "event", "opaque" }) do
		local cb = ctl["chk_" .. k]
		if cb then (cb.Text or cb.text):SetText(AB.L(cb.labelKey)) end
	end
	ctl.lang:SetText(AB.L("lang"))
	ctl.lblClass:SetText(AB.L("class"))
	ctl.lblRole:SetText(AB.L("role"))
	ctl.lblLevel:SetText(AB.L("level"))
	frame.title:SetText(AB.L("title"))
	frame.model.label:SetText(AB.L("dragnote"))
	updateRows()
end

local function loadEntry(e)
	st.class, st.roleIdx, st.level = e.class, e.roleIdx or 1, e.level or 60
	st.result = e.slots
	AB.cur = { level = st.level, token = st.class }
	refreshControls()
	refreshModel()
	ctl.status:SetText(date("%d/%m %H:%M", e.ts or 0))
end

local function showHistory(anchor)
	local h = AB.db and AB.db.history or {}
	local entries = {}
	for _, e in ipairs(h) do
		local cc = RAID_CLASS_COLORS and RAID_CLASS_COLORS[e.class]
		local cdef = AB.CLASSES[e.class]
		local rd = cdef and cdef.roles[math.min(e.roleIdx or 1, #cdef.roles)]
		local lname = (LOCALIZED_CLASS_NAMES_MALE and LOCALIZED_CLASS_NAMES_MALE[e.class]) or e.class
		entries[#entries + 1] = {
			text = string.format("%s - %s - %s %d - %s", lname, rd and AB.L(rd[2]) or "?", AB.L("level"), e.level or 0, date("%d/%m %H:%M", e.ts or 0)),
			color = cc and { cc.r, cc.g, cc.b },
			func = function() loadEntry(e) end,
		}
	end
	if #entries == 0 then
		entries[1] = { text = AB.L("histempty"), color = { .6, .6, .6 }, func = function() end }
	else
		entries[#entries + 1] = { text = AB.L("histclear"), color = { 1, .4, .4 }, func = function() AB.db.history = {} end }
	end
	showMenu(anchor, entries, 340)
end

local function generate()
	if not AB.indexed then
		AB.BuildIndex(function(p) ctl.status:SetText(string.format(AB.L("indexing"), p)) end, generate)
		return
	end
	ctl.status:SetText(string.format(AB.L("loading"), 0))
	AB.Build(st.class, AB.EffectiveWeights(st.class, st.roleIdx), st.level, function(msg) ctl.status:SetText(msg) end, function(res)
		st.result = makeSlots(res)
		saveHistory(st.result)
		ctl.status:SetText(string.format(AB.L("ready"), AB.indexCount))
		updateRows()
		refreshModel()
	end)
end

local function cycleClass(dir)
	local idx = 1
	for i, t in ipairs(AB.CLASS_ORDER) do if t == st.class then idx = i end end
	idx = (idx - 1 + dir) % #AB.CLASS_ORDER + 1
	st.class, st.roleIdx = AB.CLASS_ORDER[idx], 1
	refreshControls()
end

local function createFrame()
	frame = backdropFrame("ArcanoBuilderFrame")
	frame:SetSize(960, 646)
	frame:SetPoint("CENTER")
	frame:SetFrameStrata("HIGH")
	frame:SetMovable(true)
	frame:EnableMouse(true)
	frame:RegisterForDrag("LeftButton")
	frame:SetScript("OnDragStart", frame.StartMoving)
	frame:SetScript("OnDragStop", frame.StopMovingOrSizing)
	frame:Hide()
	tinsert(UISpecialFrames, "ArcanoBuilderFrame")
	frame.title = frame:CreateFontString(nil, "OVERLAY", "GameFontNormalLarge")
	frame.title:SetPoint("TOP", 0, -16)
	local x = CreateFrame("Button", nil, frame, "UIPanelCloseButton")
	x:SetPoint("TOPRIGHT", -6, -6)

	local function label(px)
		local fs = frame:CreateFontString(nil, "OVERLAY", "GameFontNormalSmall")
		fs:SetPoint("TOPLEFT", px, -40)
		return fs
	end
	ctl.lblClass, ctl.lblRole, ctl.lblLevel = label(20), label(144), label(322)
	ctl.class = mkButton(frame, 120, 22, "")
	ctl.class:SetPoint("TOPLEFT", 16, -54)
	ctl.class:SetScript("OnClick", function(self)
		local entries = {}
		for _, tok in ipairs(AB.CLASS_ORDER) do
			local cc = RAID_CLASS_COLORS and RAID_CLASS_COLORS[tok]
			entries[#entries + 1] = {
				text = (LOCALIZED_CLASS_NAMES_MALE and LOCALIZED_CLASS_NAMES_MALE[tok]) or tok,
				color = cc and { cc.r, cc.g, cc.b },
				func = function() st.class, st.roleIdx = tok, 1 refreshControls() end,
			}
		end
		showMenu(self, entries)
	end)
	ctl.role = mkButton(frame, 170, 22, "")
	ctl.role:SetPoint("TOPLEFT", 140, -54)
	ctl.role:SetScript("OnClick", function(self)
		local entries = {}
		for i, rd in ipairs(AB.CLASSES[st.class].roles) do
			entries[#entries + 1] = {
				text = AB.L(rd[2]) .. " (" .. AB.L(rd[1]) .. ")",
				func = function() st.roleIdx = i refreshControls() end,
			}
		end
		showMenu(self, entries)
	end)
	local minus = mkButton(frame, 24, 22, "-")
	minus:SetPoint("TOPLEFT", 318, -54)
	ctl.level = CreateFrame("EditBox", nil, frame, "InputBoxTemplate")
	ctl.level:SetSize(36, 22)
	ctl.level:SetPoint("LEFT", minus, "RIGHT", 8, 0)
	ctl.level:SetAutoFocus(false)
	ctl.level:SetNumeric(true)
	ctl.level:SetMaxLetters(2)
	ctl.level:SetJustifyH("CENTER")
	local plus = mkButton(frame, 24, 22, "+")
	plus:SetPoint("LEFT", ctl.level, "RIGHT", 4, 0)
	local function setLevel(v)
		st.level = math.max(1, math.min(60, v))
		ctl.level:SetText(tostring(st.level))
	end
	minus:SetScript("OnClick", function() setLevel(st.level - 1) end)
	plus:SetScript("OnClick", function() setLevel(st.level + 1) end)
	ctl.level:SetScript("OnEnterPressed", function(self) setLevel(tonumber(self:GetText()) or st.level) self:ClearFocus() end)
	ctl.level:SetScript("OnEditFocusLost", function(self) setLevel(tonumber(self:GetText()) or st.level) end)
	ctl.gen = mkButton(frame, 80, 24, "")
	ctl.gen:SetPoint("LEFT", plus, "RIGHT", 12, 0)
	ctl.gen:SetScript("OnClick", generate)
	ctl.fav = mkButton(frame, 120, 24, "")
	ctl.fav:SetPoint("LEFT", ctl.gen, "RIGHT", 6, 0)
	ctl.fav:SetScript("OnClick", addToFavourites)
	ctl.openfav = mkButton(frame, 100, 24, "")
	ctl.openfav:SetPoint("LEFT", ctl.fav, "RIGHT", 6, 0)
	ctl.openfav:SetScript("OnClick", openFavourites)
	ctl.hist = mkButton(frame, 80, 24, "")
	ctl.hist:SetPoint("LEFT", ctl.openfav, "RIGHT", 6, 0)
	ctl.hist:SetScript("OnClick", function(self) showHistory(self) end)
	ctl.db = mkButton(frame, 90, 24, "")
	ctl.db:SetPoint("LEFT", ctl.hist, "RIGHT", 6, 0)
	ctl.db:SetScript("OnClick", function() AB.Viewer:Toggle() end)
	-- opzioni: includi reputazione / PvP / professioni, sfondo opaco
	local prevCheck
	local function mkCheck(key, px, labelKey)
		local cb = CreateFrame("CheckButton", nil, frame, "UICheckButtonTemplate")
		cb:SetSize(22, 22)
		-- riga dedicata sotto i controlli; ogni casella segue l'etichetta della precedente (niente sovrapposizioni)
		if prevCheck then cb:SetPoint("LEFT", prevCheck.text, "RIGHT", 16, 0) else cb:SetPoint("TOPLEFT", 14, -82) end
		prevCheck = cb
		cb.text = cb.Text or _G[cb:GetName() and (cb:GetName() .. "Text") or ""] or cb:CreateFontString(nil, "OVERLAY", "GameFontNormalSmall")
		if not cb.Text then cb.text:SetPoint("LEFT", cb, "RIGHT", 0, 1) end
		cb.key, cb.labelKey = key, labelKey
		cb:SetChecked(AB.Opts()[key])
		cb:SetScript("OnClick", function(self)
			AB.Opts()[self.key] = self:GetChecked() and true or false
			AB.Opts()
			if AB.ApplyLook then AB.ApplyLook() end
		end)
		ctl["chk_" .. key] = cb
		return cb
	end
	mkCheck("rep", 14, "increp") mkCheck("pvp", 124, "incpvp") mkCheck("craft", 204, "inccraft") mkCheck("world", 324, "incworld") mkCheck("event", 440, "incevent") mkCheck("opaque", 700, "opaque")
	-- preset opzioni: click = carica, Shift+click = salva le opzioni attuali
	local pbtn
	for i = 3, 1, -1 do
		local b = mkButton(frame, 24, 20, tostring(i))
		if pbtn then b:SetPoint("RIGHT", pbtn, "LEFT", -2, 0) else b:SetPoint("TOPRIGHT", -14, -82) end
		pbtn = b
		b:SetScript("OnClick", function()
			AB.db.presets = AB.db.presets or {}
			if IsShiftKeyDown() then
				local o = AB.Opts()
				AB.db.presets[i] = { rep = o.rep, pvp = o.pvp, craft = o.craft, world = o.world, event = o.event }
				ctl.status:SetText(AB.L("presetsaved") .. " " .. i)
			elseif AB.db.presets[i] then
				local o = AB.Opts()
				for k, v in pairs(AB.db.presets[i]) do o[k] = v end
				AB.Opts()
				for _, k in ipairs({ "rep", "pvp", "craft", "world", "event" }) do ctl["chk_" .. k]:SetChecked(o[k]) end
				ctl.status:SetText(AB.L("presetloaded") .. " " .. i)
			else
				ctl.status:SetText(AB.L("presetempty"))
			end
		end)
		b:SetScript("OnEnter", function(self) GameTooltip:SetOwner(self, "ANCHOR_BOTTOM") GameTooltip:SetText(AB.L("presettip")) GameTooltip:Show() end)
		b:SetScript("OnLeave", function() GameTooltip:Hide() end)
	end
	if not getFav() then   -- AtlasLoot assente: i Preferiti non sono disponibili
		ctl.fav:Hide() ctl.openfav:Hide()
		ctl.hist:ClearAllPoints()
		ctl.hist:SetPoint("LEFT", ctl.gen, "RIGHT", 6, 0)
	end
	ctl.lang = mkButton(frame, 34, 24, "")
	ctl.lang:SetPoint("TOPRIGHT", -40, -10)
	ctl.lang:SetScript("OnClick", function()
		AB.db.lang = (AB.db.lang == "en") and "it" or "en"
		refreshControls()
	end)

	frame.model = createModel(frame)
	local resetBtn = mkButton(frame, 120, 22, "")
	resetBtn:SetWidth(86)
	resetBtn:SetPoint("TOPLEFT", frame.model, "BOTTOMLEFT", 6, -6)
	local missBtn = mkButton(frame, 100, 22, "")
	missBtn:SetPoint("LEFT", resetBtn, "RIGHT", 4, 0)
	local expBtn = mkButton(frame, 86, 22, "")
	expBtn:SetPoint("LEFT", missBtn, "RIGHT", 4, 0)
	expBtn:SetScript("OnClick", function()
		if not st.result then AB.Print(AB.L("noitem")) return end
		local lname = (LOCALIZED_CLASS_NAMES_MALE and LOCALIZED_CLASS_NAMES_MALE[st.class]) or st.class
		local rd = roleDef()
		local lines = { string.format("ArcanoBuilder - %s (%s) - %s %d", lname, AB.L(rd[2]), AB.L("level"), st.level) }
		for _, s in ipairs(AB.SLOTS) do
			local res = st.result[s[1]]
			if res and res.id then
				lines[#lines + 1] = string.format("%s: %s  [%s]", AB.SlotName(s), res.n or ("item:" .. res.id), res.t or "")
			end
		end
		local parts = {}
		for _, s in ipairs(AB.SLOTS) do
			local res = st.result[s[1]]
			if res and res.id then parts[#parts + 1] = s[1] .. ":" .. res.id end
		end
		lines[#lines + 1] = ""
		lines[#lines + 1] = AB.L("sharecode") .. ": AB1|" .. st.class .. "|" .. st.roleIdx .. "|" .. st.level .. "|" .. table.concat(parts, ",")
		AB.Viewer:ShowExport(table.concat(lines, "\n"))
	end)
	frame.expBtn = expBtn
	-- seconda riga sotto il modello: pesi delle statistiche
	local wBtn = mkButton(frame, 130, 22, "")
	wBtn:SetPoint("TOPLEFT", resetBtn, "BOTTOMLEFT", 0, -4)
	wBtn:SetScript("OnClick", function()
		AB.Viewer:ShowWeights(st.class, st.roleIdx, function()
			ctl.status:SetText(AB.L("weightschanged"))
		end)
	end)
	frame.wBtn = wBtn
	local gBtn = mkButton(frame, 110, 22, "")
	gBtn:SetPoint("LEFT", wBtn, "RIGHT", 6, 0)
	gBtn:SetScript("OnClick", function() AB.ShowGoals() end)
	gBtn:SetScript("OnEnter", function(self) GameTooltip:SetOwner(self, "ANCHOR_RIGHT") GameTooltip:SetText(AB.L("goalshint")) GameTooltip:Show() end)
	gBtn:SetScript("OnLeave", function() GameTooltip:Hide() end)
	frame.gBtn = gBtn
	missBtn:SetScript("OnClick", function()
		if not st.result then AB.Print(AB.L("noitem")) return end
		local list = {}
		for _, s in ipairs(AB.SLOTS) do
			local res = st.result[s[1]]
			if res and res.id and not isEquipped(s[1], res.id) then
				list[#list + 1] = { slot = AB.SlotName(s), id = res.id, n = res.n, q = res.q }
			end
		end
		if #list == 0 then AB.Print(AB.L("allhave")) return end
		AB.Viewer:ShowMissing(list, st.level, st.class)
	end)
	frame.missBtn = missBtn
	resetBtn:SetScript("OnClick", function() refreshModel() end)
	frame.resetBtn = resetBtn

	local sf = CreateFrame("ScrollFrame", "ArcanoBuilderScroll", frame, "UIPanelScrollFrameTemplate")
	sf:SetPoint("TOPLEFT", 322, -112)
	sf:SetPoint("BOTTOMRIGHT", -36, 40)
	local child = CreateFrame("Frame", nil, sf)
	child:SetSize(540, #AB.SLOTS * ROW_H)
	sf:SetScrollChild(child)
	for i = 1, #AB.SLOTS do rows[i] = makeRow(child, i) end

	ctl.status = frame:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
	if AB.Preload then
		AB.Preload.onProgress = function(p)
			if AB._gen and AB.Preload.boost then return end   -- durante "Genera" il messaggio lo scrive la build
			if p.state == "done" then ctl.status:SetText(string.format(AB.L("preready"), p.total))
			elseif p.state == "loading" then ctl.status:SetText(string.format(AB.L("preload"), p.loaded, p.total)) end
		end
	end
	ctl.status:SetPoint("BOTTOMLEFT", 22, 18)
	frame:SetScript("OnShow", function() resetBtn:SetText(AB.L("reset")) missBtn:SetText(AB.L("missing")) expBtn:SetText(AB.L("export")) wBtn:SetText(AB.L("weights")) gBtn:SetText(AB.L("goals")) end)
end

function AB.Toggle()
	if not frame then
		local _, token = UnitClass("player")
		st.class = AB.CLASSES[token] and token or "WARRIOR"
		st.level = math.max(1, math.min(60, UnitLevel("player") or 60))
		createFrame()
		AB.ApplyLook()
		refreshControls()
		local h = AB.db and AB.db.history and AB.db.history[1]
		if h then loadEntry(h) end
		frame.resetBtn:SetText(AB.L("reset"))
		frame.missBtn:SetText(AB.L("missing"))
		frame.expBtn:SetText(AB.L("export"))
		frame.wBtn:SetText(AB.L("weights"))
	end
	if frame:IsShown() then frame:Hide() else
		frame:Show() refreshControls()
		if AB.Preload then AB.Preload.Start() end   -- carica sempre i dati all'apertura (no-op se gia' in corso/finito)
	end
end

local evf = CreateFrame("Frame")
evf:RegisterEvent("PLAYER_EQUIPMENT_CHANGED")
evf:SetScript("OnEvent", function() if frame and frame:IsShown() then updateRows() end end)

SLASH_ARCANOBUILDER1 = "/ab"
SLASH_ARCANOBUILDER2 = "/arcano"
SLASH_ARCANOBUILDER3 = "/arcanobuilder"
SlashCmdList["ARCANOBUILDER"] = function(msg)
	if msg == "diag" then AB.Diag() return end
	do
		local code = msg:match("^import%s+(.+)$")
		if code then
			if not frame then AB.Toggle() end
			AB.ImportCode(code)
			return
		end
	end
	if msg == "goals" then AB.ShowGoals() return end
	if msg == "goals clear" then AB.db.goals = {} AB.Print(AB.L("goalremoved")) return end
	if msg == "export" then if frame and frame.expBtn then frame.expBtn:Click() end return end
	local wq = msg:match("^why%s+(.+)$")
	if wq then AB.Why(wq) return end
	local q = msg:match("^src%s+(.+)$")
	if q then if AB.indexed then AB.DebugSource(q) else AB.Print("Genera prima / Generate first") end return end
	local sp = msg:match("^speed%s+(%a+)$")
	if sp then
		if sp == "fast" or sp == "normal" or sp == "smooth" then AB.db.speed = sp AB.Print("speed: " .. sp)
		else AB.Print("/ab speed fast | normal | smooth") end
		return
	end
	if msg == "clearcache" then
		AB.db.cache = nil
		AB.info = {}
		AB.Print("cache svuotata / cache cleared")
		return
	end
	if msg == "db" then AB.Viewer:Toggle() return end
	if msg == "minimap" then AB.ToggleMinimapButton() return end
	if msg == "debug" then AB.debug = not AB.debug AB.Print("debug " .. tostring(AB.debug)) return end
	AB.Toggle()
end

-- aspetto: sfondo scuro opaco (opzionale) e finestre sempre in sovraimpressione
function AB.ApplyLook()
	local o = AB.Opts()
	local function look(f)
		if not f or not f.SetBackdrop then return end
		if o.opaque then
			f:SetBackdrop({ bgFile = "Interface\\Buttons\\WHITE8X8", edgeFile = "Interface\\Tooltips\\UI-Tooltip-Border", edgeSize = 14, insets = { left = 3, right = 3, top = 3, bottom = 3 } })
			f:SetBackdropColor(.04, .04, .06, 1)
		else
			f:SetBackdrop({ bgFile = "Interface\\DialogFrame\\UI-DialogBox-Background", edgeFile = "Interface\\Tooltips\\UI-Tooltip-Border", tile = true, tileSize = 16, edgeSize = 14, insets = { left = 3, right = 3, top = 3, bottom = 3 } })
			f:SetBackdropColor(0, 0, 0, .92)
		end
	end
	look(frame)
	if AB.Viewer and AB.Viewer.frame then look(AB.Viewer.frame) end
	if AB.Viewer and AB.Viewer.mframe then look(AB.Viewer.mframe) end
	if AB.Viewer and AB.Viewer.eframe then look(AB.Viewer.eframe) end
	if AB.Viewer and AB.Viewer.wframe then look(AB.Viewer.wframe) end
end
