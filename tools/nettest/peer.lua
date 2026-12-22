-- One simulated PC: the mod's real net_screen.lua + net_relay.lua and OpenLF2's real navigation/controls
-- constants, with stub drawing and a real socket. Driven by run.py over stdin/stdout.
--   luajit peer.lua OPENLF2_DIR MOD_DIR NAME PROFILE_CHAR
local lf2, mod, name, prof = arg[1], arg[2], arg[3], arg[4]
local socket = require("socket")
package.path = lf2 .. "/scripts/?.lua;" .. package.path
local sock, settings = nil, {}
engine = setmetatable({
    network_time = function() return math.floor(socket.gettime() * 1000) end,
    read_settings = function() return settings end, write_settings = function(d) settings = d end,
    random_state = function() return string.rep("r", require("base/game/constants").random_table_size) end,
    set_random_state = function() end, reset_random_sequence = function() end,
    network = function(op, a, b)
        if op == "close" then if sock then sock:close() end sock = nil
        elseif op == "join" then sock = socket.tcp(); sock:settimeout(3)
            if not sock:connect(a, b) then sock = nil return nil, "refused" end
            sock:setoption("tcp-nodelay", true); sock:settimeout(0) return true
        elseif op == "status" then return sock and "connected" or "closed"
        elseif op == "send" then local ok, e = sock:send(a) return ok and true or nil, e
        elseif op == "poll" then
            if not sock then return nil, "closed" end
            local d, e, p = sock:receive(65536) d = d or p
            if (not d or d == "") and e == "closed" then return nil, "lost" end
            return d or "" end
    end}, {__index = function(_, k) return function() end end})
package.preload["base/game/recording"] = function() return {data_checksum = function() return 7 end,
    pack_keys = function(k) return #k > 0 and k:byte() or 0 end, unpack_keys = function(b) return string.char(b) end} end
local real = {}
package.preload["base/ui/controls"] = function()
    local src = io.open(lf2 .. "/scripts/base/ui/controls.lua"):read("*a")
    local ok, c = pcall(loadstring(src))
    if not ok then error(c) end
    c.current = function() return {names = {name, "", "", ""}} end
    return c end
package.preload["base/ui/font"] = function() return {gdi = function(_, t, x, y) real[#real + 1] = {t, x, y} end} end
package.preload["base/i18n/i18n"] = function() return {clip = function(s) return s end, tr = function(s) return s end, active = function() end} end
package.preload["base/game/sounds"] = function() return {direct = function() end, flush = function() return {} end} end
package.preload["base/game/network"] = function() return dofile(mod .. "/net_relay.lua") end
local transport = require("base/game/network")
local screen = dofile(mod .. "/net_screen.lua")
if arg[5] then transport.server = arg[5] end
local state = screen.create({network_profile = prof:rep(64), menu_seed = 1})
local action
local context = setmetatable({action = function(a) action = a end}, {__index = function() return function() end end})
local function frame(keys, click)
    local k = {}
    for _, code in ipairs(keys or {}) do k[code] = true end
    screen.update(state, {keys = k, text = "", pointer_x = click and click[1] or 5, pointer_y = click and click[2] or 5,
        click = click and true or false}, context)
end
io.stdout:setvbuf("line")
for line in io.lines() do
    local cmd, rest = line:match("^(%S+)%s?(.*)$")
    if cmd == "key" then for c in rest:gmatch("%d+") do frame({tonumber(c)}) frame() end
    elseif cmd == "click" then
        real = {} screen.draw(state, context)
        for _, t in ipairs(real) do if t[1]:sub(1, #rest) == rest and t[3] >= 0x110 then frame(nil, {t[2] + 3, t[3] + 3}) end end
        frame()
    elseif cmd == "wait" then for _ = 1, tonumber(rest) do frame() socket.sleep(0.01) end
    elseif cmd == "play" then
        local sum, input = 0, {functions = "", [0] = name:sub(-1)}
        for f = 1, tonumber(rest) do
            local got, e
            repeat got, e = transport.exchange(state.session, input, f % 100) if not got and not e then socket.sleep(0.001) end until got or e
            if e then print("ERR " .. e) sum = nil break end
            for s = 0, 7 do sum = (sum * 31 + (got[s]:byte() or 0) + s) % 1000003 end
        end
        if sum then print("SUM " .. sum) end
    elseif cmd == "poll" then
        local e repeat _, e = transport.exchange(state.session, {functions = ""}, 0) socket.sleep(0.005) until e print("ERR " .. e)
    end
    if cmd == "show" then
        real = {} screen.draw(state, context)
        local t = {} for _, r in ipairs(real) do t[#t + 1] = r[1] .. "@" .. r[2] .. "," .. r[3] end
        print("SHOW " .. tostring(action) .. " | " .. (state.session.code or "-") .. " | " .. state.page .. " | " .. (state.message or "") .. " | " .. table.concat(t, " ; "))
    end
end
