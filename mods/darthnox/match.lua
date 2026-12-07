-- SPDX-License-Identifier: MIT
-- DoD Fighter — low defence: Mathilde takes 10% more damage (the
-- engine divides every hit by armor/100, and battle mode's defence setting
-- is scaled the same way). Also: our stages play their own track (MUSIC) instead
-- of the Versus music pick. Music set to OFF stays off, and the title-screen demo
-- keeps its own music. In stage mode the run starts on our stage for that
-- sub-stage (stage.lua) and stage.lua's phase music plays instead.

-- armor multipliers: damage taken is x 100/armor, so 0.91 = +10%
-- (2026-11-20, the user: DarthNox and Cod1eh take normal damage again, Mathilde +10%
-- instead of +25%)
local DEFENCE = {[63] = 0.91, [88] = 1.176, [92] = 1.0526, [53] = 1.176}   -- Mathilde takes +10%; J4Jc3 15% less (100/1.176); Kries 5% less

-- stage -> its music (WMA 8, tools/to_wma.ps1)
local MUSIC = {
    ["mods/darthnox/bg/bridge.txt"] = "mods/darthnox/bg/gravity_stars.wma",   -- Urban Bridge: "Gravity Stars"
    ["mods/darthnox/bg/roof.txt"] = "mods/darthnox/bg/urban_jungle.wma",      -- Sunset Rooftop: "Urban Jungle"
}

return function(base)
    local background = require("base/game/background")
    local music = require("base/game/music")
    local stage = require("base/game/stage")
    local constants = require("base/game/constants")
    local create = base.create

    function base.create(options)
        local stage_mode = options.mode == constants.modes.stage
        -- Stage mode is stage 1 only for now (stage_mode.lua LAST_GROUP): picking
        -- stage 2-5 or survival in the menu starts 1-1.
        if stage_mode and options.stage_level >= 10 then
            local copy = {}
            for key, value in pairs(options) do copy[key] = value end
            copy.stage_level = 0
            options = copy
        end
        local ours = stage_mode and stage.dod_background and stage.dod_background(options.stage_level)
        if ours then
            -- the engine fights stage group g on background row g + 1: point that row at our stage
            local row = math.floor(options.stage_level / 10) + 1
            local copy, list = {}, {}
            for key, value in pairs(options) do copy[key] = value end
            for index, entry in ipairs(options.backgrounds) do list[index] = entry end
            list[row + 1] = {id = list[row + 1] and list[row + 1].id, path = ours}
            copy.backgrounds = list
            options = copy
        end
        local state = create(options)
        if state and state.items then
            for index = 0, 19 do
                local value = state.items[index]
                local defence = value and DEFENCE[value.record.id]
                if defence then
                    value.armor = math.floor((value.armor > 0 and value.armor or 100) * defence)
                end
            end
        end
        if state and state.stage and not options.demo and not stage_mode then
            for path, track in pairs(MUSIC) do
                if state.stage == background.load(path) then music.play(track) break end
            end
        end
        return state
    end

    return base
end
