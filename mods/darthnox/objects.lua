-- SPDX-License-Identifier: MIT
-- DoD Fighter — characters our fighters call in.
--
-- Mathilde's clone (DvJ). The engine gives Rudolf's clones 10 HP and 5 MP; a
-- clone of Mathilde spawned from her frames would get her full 500 HP, so it is
-- set here to 15 HP (+50%) and 5 MP (too little to clone again).
--
-- J4Jc3's ally (DJA): LF2's Jack (33) joins his team with 150 HP.

local MATHILDE = 63
local CLONE_HP, CLONE_MP = 15, 5
local J4JC3, JACK, ALLY_HP = 88, 33, 150

return function(base)
    local spawn = base.spawn_from_frame

    function base.spawn_from_frame(state, index, parent)
        local result = spawn(state, index, parent)
        local id = parent and parent.record.id
        if id == MATHILDE or id == J4JC3 then
            for slot = 20, 399 do
                local value = state.items[slot]
                if value and value.follow ~= -1 and not value.dod_clone
                   and ((id == MATHILDE and value.record.id == MATHILDE) or (id == J4JC3 and value.record.id == JACK)) then
                    value.dod_clone = true
                    if id == MATHILDE then
                        value.hp, value.max_hp, value.dark_hp, value.mp = CLONE_HP, CLONE_HP, CLONE_HP, CLONE_MP
                    else
                        value.hp, value.max_hp, value.dark_hp = ALLY_HP, ALLY_HP, ALLY_HP
                    end
                end
            end
        end
        return result
    end

    return base
end
