-- ArcanoBuilder - Preload: carica i dati degli oggetti in background appena l'addon parte (e sempre, anche a finestra chiusa).
-- Con "Genera" il caricamento accelera (boost). Non si ferma ne' riparte da zero: i dati letti restano nella cache salvata.
local ADDON, AB = ...
local P = { queue = {}, qpos = 1, waiting = {}, wpos = 1, tries = {}, loaded = 0, total = 0, state = "idle", boost = false, last = 0 }
AB.Preload = P

local GetItemInfoInstant = (C_Item and C_Item.GetItemInfoInstant) or _G.GetItemInfoInstant
local frame

local function cached(id)
	return AB.info[id] or (AB.db and AB.db.cache and AB.db.cache[id])
end

local function report(force)
	local now = GetTime()
	if not force and now - P.last < 0.5 then return end
	P.last = now
	if P.onProgress then P.onProgress(P) end
end

-- 1) elenco degli oggetti equipaggiabili dell'indice (a blocchi, senza scatti)
local function collect(done)
	local ids, n = {}, 0
	for id in pairs(AB.index) do n = n + 1 ids[n] = id end
	local pos, out = 1, {}
	local f = CreateFrame("Frame")
	f:SetScript("OnUpdate", function(self)
		local t0 = debugprofilestop()
		while pos <= n and debugprofilestop() - t0 < 2 do
			local id = ids[pos]
			local _, _, _, loc, _, cls = GetItemInfoInstant(id)
			if loc and loc ~= "" and AB.EQUIP and AB.EQUIP[loc] and (cls == 2 or cls == 4) then out[#out + 1] = id end
			pos = pos + 1
		end
		if pos > n then self:SetScript("OnUpdate", nil) done(out) end
	end)
end

local function step(self)
	local bud = (AB.budget and AB.budget() or 4) * (P.boost and 1.6 or 0.5)
	local t0 = debugprofilestop()
	-- richieste al server: poche a frame in background, molte con il boost
	local maxReq = P.boost and 200 or 12
	local sent = 0
	while P.qpos <= #P.queue and sent < maxReq and debugprofilestop() - t0 < bud do
		local id = P.queue[P.qpos]
		P.qpos = P.qpos + 1
		if cached(id) then
			P.loaded = P.loaded + 1
		else
			if C_Item and C_Item.RequestLoadItemDataByID then C_Item.RequestLoadItemDataByID(id) end
			P.waiting[#P.waiting + 1] = id
			sent = sent + 1
		end
	end
	-- lettura dei dati arrivati (round robin sull'elenco in attesa)
	local w = P.waiting
	local checked, nw = 0, #w
	while nw > 0 and checked < nw and debugprofilestop() - t0 < bud do
		if P.wpos > #w then P.wpos = 1 end
		local id = w[P.wpos]
		local ok, info = pcall(AB.ReadItem, id)
		if ok and info then
			table.remove(w, P.wpos)
			P.loaded = P.loaded + 1
			nw = nw - 1
		else
			P.tries[id] = (P.tries[id] or 0) + 1
			if P.tries[id] > 40 * (P.boost and 1 or 1) then   -- oggetto che non risponde: lo lasciamo stare (non blocca nulla)
				table.remove(w, P.wpos)
				P.loaded = P.loaded + 1
				nw = nw - 1
			else
				P.wpos = P.wpos + 1
			end
		end
		checked = checked + 1
	end
	report()
	if P.qpos > #P.queue and #w == 0 then
		self:SetScript("OnUpdate", nil)
		P.state = "done"
		report(true)
	end
end

function P.Start()
	if P.state ~= "idle" then return end
	P.state = "indexing"
	local function go()
		P.state = "collecting"
		collect(function(ids)
			P.queue, P.qpos, P.total = ids, 1, #ids
			P.state = "loading"
			frame = frame or CreateFrame("Frame")
			frame:SetScript("OnUpdate", step)
		end)
	end
	if AB.indexed then go() else AB.BuildIndex(nil, go) end
end

function P.Boost(on)
	P.boost = on and true or false
	if on and P.state == "idle" then P.Start() end
end

function P.IsReady() return P.state == "done" end

-- parte da sola poco dopo l'accesso (senza pesare sul caricamento del gioco)
local ev = CreateFrame("Frame")
ev:RegisterEvent("PLAYER_LOGIN")
ev:SetScript("OnEvent", function()
	C_Timer.After(8, P.Start)
end)
