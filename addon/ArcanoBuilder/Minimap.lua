-- ArcanoBuilder - pulsante sulla minimappa (trascinabile, salva la posizione)
local ADDON, AB = ...

local btn

local function place()
	if not btn then return end
	local a = math.rad((AB.db and AB.db.minimapAngle) or 215)
	btn:ClearAllPoints()
	local r = Minimap:GetWidth() / 2 + 5   -- sul bordo esterno della minimappa
	local dx, dy = math.cos(a), math.sin(a)
	if GetMinimapShape and GetMinimapShape() == "SQUARE" then
		local m = math.max(math.abs(dx), math.abs(dy))
		dx, dy = dx / m, dy / m
	end
	btn:SetPoint("CENTER", Minimap, "CENTER", dx * r, dy * r)
end

local function updateAngle()
	local mx, my = Minimap:GetCenter()
	local scale = Minimap:GetEffectiveScale()
	local cx, cy = GetCursorPosition()
	cx, cy = cx / scale, cy / scale
	AB.db.minimapAngle = math.deg(math.atan2(cy - my, cx - mx))
	place()
end

local function create()
	if btn or not Minimap then return end
	btn = CreateFrame("Button", "ArcanoBuilderMinimapButton", Minimap)
	btn:SetSize(31, 31)
	btn:SetFrameStrata("MEDIUM")
	btn:SetFrameLevel(8)
	btn:RegisterForClicks("LeftButtonUp", "RightButtonUp")
	btn:RegisterForDrag("LeftButton")
	btn:SetHighlightTexture("Interface\\Minimap\\UI-Minimap-ZoomButton-Highlight")
	local bg = btn:CreateTexture(nil, "BACKGROUND")
	bg:SetSize(20, 20)
	bg:SetTexture("Interface\\Minimap\\UI-Minimap-Background")
	bg:SetPoint("CENTER", 0, 1)
	local icon = btn:CreateTexture(nil, "ARTWORK")
	icon:SetSize(18, 18)
	icon:SetTexture("Interface\\Icons\\INV_Chest_Plate06")
	icon:SetTexCoord(0.07, 0.93, 0.07, 0.93)
	icon:SetPoint("CENTER", 0, 1)
	local border = btn:CreateTexture(nil, "OVERLAY")
	border:SetSize(53, 53)
	border:SetTexture("Interface\\Minimap\\MiniMap-TrackingBorder")
	border:SetPoint("TOPLEFT")
	btn:SetScript("OnClick", function(_, b)
		if b == "RightButton" then
			AB.db.lang = (AB.db.lang == "en") and "it" or "en"
			AB.Print("lang: " .. AB.db.lang)
		else
			AB.Toggle()
		end
	end)
	btn:SetScript("OnDragStart", function(self)
		self:SetScript("OnUpdate", updateAngle)
		GameTooltip:Hide()
	end)
	btn:SetScript("OnDragStop", function(self) self:SetScript("OnUpdate", nil) end)
	btn:SetScript("OnEnter", function(self)
		GameTooltip:SetOwner(self, "ANCHOR_LEFT")
		GameTooltip:SetText("ArcanoBuilder")
		GameTooltip:AddLine(AB.L("mmhint"), .8, .8, .8)
		GameTooltip:Show()
	end)
	btn:SetScript("OnLeave", function() GameTooltip:Hide() end)
	place()
	if AB.db.minimapHide then btn:Hide() end
end

function AB.ToggleMinimapButton()
	create()
	if not btn then return end
	AB.db.minimapHide = not AB.db.minimapHide
	if AB.db.minimapHide then btn:Hide() else btn:Show() end
end

local f = CreateFrame("Frame")
f:RegisterEvent("PLAYER_LOGIN")
f:SetScript("OnEvent", function()
	if AB.db then create() end
end)
