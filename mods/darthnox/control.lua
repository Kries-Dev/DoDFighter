-- SPDX-License-Identifier: MIT
-- DoD Fighter — move rules that need a look at the match before a move starts.
--
-- J4Jc3 (88) conjures one pimp hammer (DvJ, frame 300): while the hammer he made
-- is still in play (held, dropped or thrown, by anyone) the move does not start
-- and costs nothing. objects.lua marks each hammer with the J4Jc3 who made it.

local J4JC3, HAMMER_MOVE, HAMMER = 88, 300, 89
-- Kries (92): his swap (DJA, frame 300) needs his shadow (objects.lua keeps track of it).
local KRIES, SWAP_MOVE = 92, 300

return function(base)
    local enter = base.enter_frame

    local function has_hammer(match, value)
        for _, item in pairs(match.items or {}) do
            if item and item.record.id == HAMMER and item.dod_maker == value and (item.hp or 1) > 0 then
                return true
            end
        end
        return false
    end

    function base.enter_frame(match, value, target)
        if value.record.id == KRIES and (target == SWAP_MOVE or target == -SWAP_MOVE) and match.running then
            local objects = require("base/game/objects")
            if not (objects.kries_shadow and objects.kries_shadow(match, value)) then return end
        end
        if value.record.id == J4JC3 and (target == HAMMER_MOVE or target == -HAMMER_MOVE)
           and match.running and has_hammer(match, value) then
            return
        end
        return enter(match, value, target)
    end

    return base
end
