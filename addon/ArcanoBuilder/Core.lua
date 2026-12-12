-- ArcanoBuilder - Core: namespace, testi IT/EN, utilita'
local ADDON, AB = ...
_G.ArcanoBuilder = AB

AB.db = nil
local L_IT = {
	title = "ArcanoBuilder", class = "Classe", level = "Livello", role = "Ruolo", generate = "Genera",
	favs = "Aggiungi ai Preferiti", openfavs = "Apri Preferiti", reset = "Reset modello",
	source = "Fonte", alt = "Alternativa", rep = "Reputazione", loading = "Carico dati oggetti... (%d)",
	indexing = "Indicizzo database... %d%%", ready = "Pronto. Oggetti indicizzati: %d",
	nofav = "AtlasLoot Preferiti non disponibile.", added = "%d oggetti aggiunti ai Preferiti di AtlasLoot.",
	wh = "Link Wowhead (Ctrl+C per copiare)", goals = "Obiettivi", goalstitle = "Obiettivi", goalshint = "Obiettivi: tasto destro su un oggetto per aggiungerlo/toglierlo. /ab goals clear svuota.", goaladded = "Obiettivo aggiunto.", goalremoved = "Obiettivo rimosso.", nogoals = "Nessun obiettivo: tasto destro su un oggetto del builder.", sharecode = "Codice", badcode = "Codice non valido.", imported = "Build importata.", swap = "Alt", presetsaved = "Preset salvato", presetloaded = "Preset caricato", presetempty = "Preset vuoto (Shift+click per salvare)", presettip = "Preset opzioni: click = carica, Shift+click = salva", swaptip = "Alterna con il prossimo oggetto migliore", empty = "(nessun oggetto trovato)", unknown = "Origine sconosciuta",
	dungeon = "Dungeon/Raid", trash = "mob comuni", quest = "Missione", craft = "Professione", faction = "Reputazione", pvp = "PvP", coll = "Collezioni",
	lang = "EN", model = "Anteprima 3D (personaggio attuale)", dragnote = "Trascina per ruotare",
	score = "Punti", tank = "Tank", dps = "DPS", heal = "Cura", caster = "Caster", melee = "Mischia", ranged = "A distanza",
	feral = "Selvatico", resto = "Restauro", ele = "Elementale", enh = "Potenziamento", ret = "Retribuzione", prot = "Protezione",
	holy = "Sacro", shadow = "Ombra", balance = "Equilibrio", arms = "Armi/Furia", combat = "Combattimento",
	mmhint = "Clic: apri  |  Clic destro: IT/EN  |  Trascina: sposta", history = "Storico", histempty = "(storico vuoto)", histclear = "Svuota storico", twohand = "(occupata dall'arma a due mani)", noitem = "(nessun oggetto adatto a questo livello)", noatlas = "Impossibile aprire AtlasLoot su questa pagina.", nodm = "Dungeon Master non e' attivo.", clickhint = "Clic: apri la pagina (boss / missione)  |  Ctrl+clic: fonte successiva", 
	weights = "Pesi statistiche", weightschanged = "Pesi modificati: premi Genera per applicarli.", weightstitle = "Pesi delle statistiche", weightsreset = "Ripristina tutti", weightshint = "Piu' alto = piu' importante. 0 = ignora.", export = "Esporta", exporttitle = "Esporta build (Ctrl+C per copiare)", missing = "Da ottenere", allhave = "Hai gia' tutti gli oggetti consigliati!", missingtitle = "Oggetti da ottenere", newitem = "nuovo", increp = "Reputazione", incpvp = "PvP", inccraft = "Professioni", incworld = "World drop", incevent = "Eventi mondiali", event = "Evento mondiale", opaque = "Sfondo opaco", preload = "Precarico dati oggetti in background: %d/%d", preready = "Dati oggetti pronti (%d). Genera sara' immediato.", database = "Database", hello = "ArcanoBuilder caricato. Scrivi /ab per aprire.",
}
local L_EN = {
	title = "ArcanoBuilder", class = "Class", level = "Level", role = "Role", generate = "Generate",
	favs = "Add to Favourites", openfavs = "Open Favourites", reset = "Reset model",
	source = "Source", alt = "Alternative", rep = "Reputation", loading = "Loading item data... (%d)",
	indexing = "Indexing database... %d%%", ready = "Ready. Indexed items: %d",
	nofav = "AtlasLoot Favourites not available.", added = "%d items added to AtlasLoot Favourites.",
	wh = "Wowhead link (Ctrl+C to copy)", goals = "Goals", goalstitle = "Goals", goalshint = "Goals: right-click an item to add/remove it. /ab goals clear empties the list.", goaladded = "Goal added.", goalremoved = "Goal removed.", nogoals = "No goals: right-click an item in the builder.", sharecode = "Code", badcode = "Invalid code.", imported = "Build imported.", swap = "Alt", presetsaved = "Preset saved", presetloaded = "Preset loaded", presetempty = "Empty preset (Shift+click to save)", presettip = "Option presets: click = load, Shift+click = save", swaptip = "Swap with the next best item", empty = "(no item found)", unknown = "Unknown source",
	dungeon = "Dungeon/Raid", trash = "trash mobs", quest = "Quest", craft = "Profession", faction = "Reputation", pvp = "PvP", world = "World drop", coll = "Collections",
	lang = "IT", model = "3D preview (current character)", dragnote = "Drag to rotate",
	score = "Score", tank = "Tank", dps = "DPS", heal = "Healer", caster = "Caster", melee = "Melee", ranged = "Ranged",
	feral = "Feral", resto = "Restoration", ele = "Elemental", enh = "Enhancement", ret = "Retribution", prot = "Protection",
	holy = "Holy", shadow = "Shadow", balance = "Balance", arms = "Arms/Fury", combat = "Combat",
	mmhint = "Click: open  |  Right-click: IT/EN  |  Drag: move", history = "History", histempty = "(history empty)", histclear = "Clear history", twohand = "(occupied by the two-hand weapon)", noitem = "(no suitable item at this level)", noatlas = "Cannot open this AtlasLoot page.", nodm = "Dungeon Master is not active.", clickhint = "Click: open page (boss / quest)  |  Ctrl+click: next source", 
	weights = "Stat weights", weightschanged = "Weights changed: press Generate to apply.", weightstitle = "Stat weights", weightsreset = "Reset all", weightshint = "Higher = more important. 0 = ignore.", export = "Export", exporttitle = "Export build (Ctrl+C to copy)", missing = "To get", allhave = "You already have all suggested items!", missingtitle = "Items to get", newitem = "new", increp = "Reputation", incpvp = "PvP", inccraft = "Professions", incworld = "World drops", incevent = "World events", event = "World event", opaque = "Opaque background", preload = "Preloading item data in background: %d/%d", preready = "Item data ready (%d). Generate will be instant.", database = "Database", hello = "ArcanoBuilder loaded. Type /ab to open.",
}
function AB.L(k)
	local t = (AB.db and AB.db.lang == "en") and L_EN or L_IT
	return t[k] or k
end
function AB.Print(msg) DEFAULT_CHAT_FRAME:AddMessage("|cff66ccffArcanoBuilder:|r " .. tostring(msg)) end

local f = CreateFrame("Frame")
f:RegisterEvent("ADDON_LOADED")
f:SetScript("OnEvent", function(_, ev, name)
	if name ~= ADDON then return end
	ArcanoBuilderDB = ArcanoBuilderDB or {}
	AB.db = ArcanoBuilderDB
	if not AB.db.lang then
		AB.db.lang = (GetLocale() == "itIT") and "it" or "en"
	end
	AB.Print(AB.L("hello"))
end)

-- opzioni persistenti: includere/escludere oggetti da reputazione, PvP, professioni; sfondo opaco
function AB.Opts()
	ArcanoBuilderDB = ArcanoBuilderDB or {}
	local o = ArcanoBuilderDB.opts
	if not o then o = { rep = true, pvp = true, craft = true, world = true, event = true, opaque = false } ArcanoBuilderDB.opts = o end
	if o.world == nil then o.world = true end
	if o.event == nil then o.event = true end
	AB.exclude = { faction = not o.rep, pvp = not o.pvp, craft = not o.craft, world = not o.world, event = not o.event }
	return o
end
