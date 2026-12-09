from lupa import LuaRuntime
LUA_SETUP = r'''
local named = setmetatable({}, {__index=function(t,k) return k end})
local function auto() local t = {}; return setmetatable(t, {__index=function(tt,k) return auto() end, __call=function() return 0 end}) end
local counter = 0
local function newid() counter = counter + 1; return counter end
local stores = {}
local function mkdata(name)
  local d = {}
  setmetatable(d, {__index=function(t,k)
     if k == "AddDifficulty" then return function(self, nm, key) local id = newid(); local dd = rawget(d,"__diffs") or {}; rawset(d,"__diffs",dd); dd[id] = nm; return id end end
     return function(self) return newid() end
  end})
  stores[#stores+1] = d
  return d
end
ENV = setmetatable({}, {__index=function(t,k) local v = _G[k]; if v ~= nil then return v end return k end})
ENV._G = ENV
ENV.getfenv = function() return ENV end
ENV.setfenv = function() end
ENV.GetLocale = function() return "enUS" end
ENV.UnitFactionGroup = function() return "Alliance" end
ENV.GetBuildInfo = function() return "1.15.0", "1", "1", 11500 end
ENV.CreateFrame = function() return auto() end
ENV.C_Map = { GetAreaInfo = function(id) return "@A" .. tostring(id) end }
ENV.RAID_CLASS_COLORS = setmetatable({}, {__index=function() return {r=1,g=1,b=1,colorStr="ffffffff"} end})
ENV.LOCALIZED_CLASS_NAMES_MALE = named
ENV.LOCALIZED_CLASS_NAMES_FEMALE = named
ENV.format = string.format
ENV.GetFactionInfoByID = function(id) return "@F" .. tostring(id) end
ENV.C_Reputation = { GetFactionDataByID = function(id) return { name = "@F" .. tostring(id) } end }
ENV.GetSpellInfo = function(id) return "@S" .. tostring(id) end
ENV.C_Spell = { GetSpellInfo = function(id) return { name = "@S" .. tostring(id) } end }
ENV.WOW_PROJECT_ID = 2; ENV.WOW_PROJECT_CLASSIC = 2
ENV.AtlasLoot = setmetatable({
    ItemDB = { Add = function(self, name, v, gv) return mkdata(name) end },
    Locales = named, IngameLocales = named, GetLocales = function() return named end,
    ReturnForGameVersion = function(...) return (...) end,
    Data = setmetatable({}, {__index=function(t,k) local v = auto(); rawset(t,k,v); return v end}),
  }, {__index=function(t,k) return auto() end})
function RUNFILE(path, addon, ns)
  local f = io.open(path, "rb"); local src = f:read("*a"); f:close()
  local fn, e = load(src, "@"..path, "t", ENV)
  if not fn then return false, tostring(e) end
  local ok, e = pcall(fn, addon, ns); return ok, tostring(e)
end
function NEWNS() return setmetatable({}, {__index=function(t,k) return k end}) end
function STORES() return stores end
function LASTSTORE() return stores[#stores] end
'''
def runtime():
    lua = LuaRuntime(unpack_returned_tuples=True)
    lua.execute(LUA_SETUP)
    return lua
