-- SPDX-License-Identifier: MIT
-- DoD Fighter — which items fall from the sky. The user's list: baseball bat
-- (LF2's stick, 100), baseball (121), boomerang (124), crate (wooden box, 151),
-- milk (122) and beer (123). The hoe (101), knife (120) and stone (150) are out.
-- The base drop picks any item id from the catalog; when it lands on one of
-- those, the same slot gets an allowed item instead, at the same place.
-- (Items a move spawns, like Freeze's ice sword or Louis's armour, are untouched.)
--
-- J4Jc3's pimp hammer (89) is heavy: thrown, it leaves the hand at 30% of the
-- throw's speed and falls with full gravity (1.7, not a thrown item's 0.57), so it
-- drops almost at the thrower's feet. Done here because drop_background runs once a tick.

local REMOVED = {[101] = true, [120] = true, [150] = true}
local REPLACEMENTS = {100, 121, 124, 151}
local HAMMER, THROWN, THROW_KEEP, EXTRA_FALL = 89, 1002, 0.3, 1.7 - 0.5666666666666667

return function(base)
    local constants = require("base/game/constants")
    local objects = require("base/game/objects")
    local drop_background = base.drop_background

    local function hammer_weight(state)
        for index = 0, constants.item_slots - 1 do
            local value = state.items[index]
            if value and value.record.id == HAMMER then
                if value.record.frame(value.frame).state == THROWN then
                    if not value.dod_thrown then
                        value.dod_thrown = true
                        value.vx, value.vz = value.vx * THROW_KEEP, value.vz * THROW_KEEP
                        if value.vy < 0 then value.vy = value.vy * THROW_KEEP end
                    end
                    if value.y < 0 then value.vy = value.vy + EXTRA_FALL end
                else
                    value.dod_thrown = nil
                end
            end
        end
    end

    function base.drop_background(state)
        local before = {}
        for index = 0, constants.item_slots - 1 do before[index] = state.items[index] end
        drop_background(state)
        hammer_weight(state)
        for index = 0, constants.item_slots - 1 do
            local value = state.items[index]
            if value and value ~= before[index] and REMOVED[value.record.id] then
                local swap = objects.place(state, index, REPLACEMENTS[engine.random(#REPLACEMENTS) + 1])
                if swap then
                    swap.x, swap.y, swap.z = value.x, value.y, value.z
                    swap.x_int, swap.y_int, swap.z_int = value.x_int, value.y_int, value.z_int
                    swap.vx, swap.vy, swap.vz = 0.0, 0.0, 0.0
                    swap.owner = value.owner
                    for other = 0, constants.item_slots - 1 do
                        local existing = state.items[other]
                        if existing then existing.pair_rest[index] = 0 end
                    end
                end
            end
        end
    end

    return base
end
