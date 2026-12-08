-- test harness: runs scripted Kries matches inside the first flow update and prints what happens
local match = require("base/game/match")
local catalog = require("base/game/catalog")
local control = require("base/game/control")
-- scenarios for ktest.lua
local function enter(frame) return function(m, K, F, control) control.enter_frame(m, K, frame) end end
local scenarios = {
    {name = "shots", ticks = 260, every = 10, foe_x = 600.0, at = {[2] = enter(60), [12] = enter(60), [22] = enter(60), [32] = enter(60),
        [42] = enter(60), [52] = enter(60), [62] = enter(60), [240] = enter(60)}},
    {name = "laser", ticks = 40, every = 4, foe_x = 500.0, at = {[2] = enter(235)}},
    {name = "chase", ticks = 70, every = 5, foe_x = 500.0, at = {[2] = enter(260)}},
    {name = "milk", ticks = 40, every = 5, at = {[2] = enter(280)}},
    {name = "angels", ticks = 90, every = 6, at = {[1] = function(m, K) K.hp = 200 end, [2] = enter(250)}},
    {name = "coin", ticks = 40, every = 2, foe_x = 450.0, at = {[2] = enter(290)}},
    {name = "coinmiss", ticks = 40, every = 3, foe_x = 900.0, at = {[2] = enter(290)}},
    {name = "spin", ticks = 30, every = 2, foe_x = 250.0, at = {[2] = enter(300)}},
    {name = "jumpshot", ticks = 30, every = 2, foe_x = 450.0, at = {[2] = function(m, K) K.frame = 80; K.wait_counter = 0; K.y = -60.0; K.y_int = -60 end}},
    {name = "range", ticks = 14, every = 1, foe_x = 1500.0, at = {[2] = enter(60)}},
    {name = "runwhip", ticks = 20, every = 2, foe_x = 360.0, at = {[2] = enter(85)}},
    {name = "pickmilk", ticks = 80, every = 4, foe_x = 900.0, at = {[2] = enter(280), [40] = function(m, K) K.x, K.x_int = 322.0, 322 end,
        [56] = enter(60)}, keys = function(t) return (t >= 56 and t < 60) and "c" or ((t >= 70 and t < 74) and "c" or "") end},
    {name = "hiptossL", ticks = 45, every = 3, foe_x = 262.0, at = {[1] = function(m, K) K.facing = require("base/game/constants").facings.left end, [2] = enter(310)}},
    {name = "dropmilk", ticks = 100, every = 4, foe_x = 900.0, at = {[2] = enter(280), [40] = function(m, K) K.x, K.x_int = 322.0, 322 end,
        [84] = enter(290)}, keys = function(t) return (t >= 70 and t < 74) and "c" or "" end},
    {name = "roll", ticks = 24, every = 2, foe_x = 900.0, at = {[2] = enter(102)}},
    {name = "hiptoss", ticks = 60, every = 3, foe_x = 345.0, at = {[2] = enter(310)}},
    {name = "drink", ticks = 120, every = 4, foe_x = 900.0, at = {[2] = enter(280), [40] = function(m, K) K.x, K.x_int = 322.0, 322 end},
        keys = function(t) return ((t >= 70 and t < 74) or (t >= 90 and t < 94)) and "c" or "" end},
    {name = "gcpu", ticks = 900, every = 45, kcpu = true, foe_x = 500.0},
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
            if f.id == 53 then kries = i end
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
                        local id = v and v.record.id
                        if v and (id == 54 or id == 55 or id == 56 or id == 122 or id == 150 or id == 219 or id == 220 or id == 224) then
                            parts[#parts + 1] = string.format("%d:id%d f%d x%d z%d y%d", i, v.record.id, v.frame, v.x_int, v.z_int, v.y_int)
                        end
                    end
                    print(string.format("KTEST %s %s t%d K f%d x%d y%d mp%d hp%d ammo%s | F f%d hp%d x%d y%d | %s", case.name, tag or "", t,
                        K.frame, K.x_int, K.y_int, K.mp, K.hp, tostring(K.dod_ammo), F.frame, F.hp, F.x_int, F.y_int, table.concat(parts, " ")))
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
