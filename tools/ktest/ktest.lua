-- test harness: runs scripted Kries matches inside the first flow update and prints what happens
local match = require("base/game/match")
local catalog = require("base/game/catalog")
local control = require("base/game/control")
-- scenarios for ktest.lua
local function enter(frame) return function(m, K, F, control) control.enter_frame(m, K, frame) end end
local scenarios = {
    {name = "rush", ticks = 30, every = 2, at = {[2] = enter(273)}},
    {name = "roll", ticks = 24, every = 2, at = {[2] = function(m, K) K.frame = 102; K.wait_counter = 0 end}},
    {name = "swap", ticks = 40, every = 2, at = {[2] = enter(273), [24] = enter(300)}},
    {name = "drawcut", ticks = 50, every = 3, at = {[2] = enter(235)}},
    {name = "surge_tap", ticks = 40, every = 2, at = {[2] = enter(245)}},
    {name = "surge_hold", ticks = 80, every = 4, foe_x = 520.0, at = {[2] = enter(245)},
     keys = function(t) return t < 60 and "c" or "" end},
    {name = "space", ticks = 60, every = 3, foe_x = 600.0, at = {[2] = enter(273), [20] = enter(260)}},
    {name = "blades", ticks = 60, every = 4, foe_x = 700.0, at = {[2] = enter(273), [20] = enter(290)}},
    {name = "runatk", ticks = 30, every = 2, at = {[2] = enter(85)}},
    {name = "running", ticks = 20, every = 2, at = {[2] = function(m, K) K.frame = 9; K.wait_counter = 0 end},
     keys = function(t) return "r" end},
    {name = "inputs", ticks = 60, every = 3, keys = function(t)
        if t < 4 then return "f" elseif t < 8 then return "r" elseif t < 12 then return "b" end return "" end},
    {name = "surge_l3_shadow", ticks = 90, every = 6, foe_x = 330.0, at = {[2] = enter(273), [20] = enter(245)},
     keys = function(t) return (t > 20 and t < 70) and "c" or "" end},
    {name = "swap2", ticks = 40, every = 3, at = {[2] = enter(273), [20] = enter(300)}},
    {name = "kcpu", ticks = 900, every = 45, kcpu = true, foe_x = 500.0},
}


local OUT = {}
local function print(...)
    local t = {}
    for i = 1, select("#", ...) do t[#t + 1] = tostring(select(i, ...)) end
    OUT[#OUT + 1] = table.concat(t, " ")
end

return function(base)
    local upd = base.update
    local done = false
    function base.update(state, raw, context)
        if done then return upd(state, raw, context) end
        done = true
        local fighters = catalog.load()
        local kries, foe
        for i, f in ipairs(fighters) do
            if f.id == 92 then kries = i end
            if f.id == 1 then foe = i end
        end
        print("KTEST fighters", #fighters, "kries", kries, "foe", foe)
        for _, case in ipairs(scenarios) do
            local ok, err = pcall(function()
                local m = match.create({mode = 0, difficulty = 1, background = 1, fighters = fighters,
                    backgrounds = catalog.backgrounds(), slots = {[0] = {kind = case.kcpu and "computer" or "human", fighter = kries, team = 1},
                    [1] = {kind = case.cpu and "computer" or "human", fighter = foe, team = 2}}})
                local K, F = m.items[0] or m.items[10], m.items[1] or m.items[11]
                K.x, K.x_int, K.z, K.z_int = 300.0, 300, 400.0, 400
                F.x, F.x_int, F.z, F.z_int = case.foe_x or 420.0, math.floor(case.foe_x or 420), 400.0, 400
                K.facing, K.mp, K.blink, F.blink = 0, 500, 0, 0
                local function dump(t, tag)
                    local parts = {}
                    for i = 0, 399 do
                        local v = m.items[i]
                        if v and v.record.id >= 93 and v.record.id <= 99 then
                            parts[#parts + 1] = string.format("%d:id%d f%d x%d z%d y%d", i, v.record.id, v.frame, v.x_int, v.z_int, v.y_int)
                        end
                    end
                    print(string.format("KTEST %s %s t%d K f%d x%d y%d mp%d hp%d | F f%d hp%d x%d y%d | %s", case.name, tag or "", t,
                        K.frame, K.x_int, K.y_int, K.mp, K.hp, F.frame, F.hp, F.x_int, F.y_int, table.concat(parts, " ")))
                end
                for t = 1, case.ticks do
                    local keys = case.keys and case.keys(t) or ""
                    if case.at and case.at[t] then case.at[t](m, K, F, control) end
                    match.step(m, {[0] = keys, [1] = "", functions = "", keys = "", function_presses = ""})
                    if not case.every or t % case.every == 0 then dump(t, keys) end
                end
            end)
            if not ok then print("KTEST ERROR", case.name, err) end
        end
        print("KTEST END")
        error("\n" .. table.concat(OUT, "\n"), 0)
        return upd(state, raw, context)
    end
    return base
end
