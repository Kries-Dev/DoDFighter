-- SPDX-License-Identifier: MIT
-- DoD Fighter — characters our fighters call in.
--
-- Mathilde's clone (DvJ). The engine gives Rudolf's clones 10 HP and 5 MP; a
-- clone of Mathilde spawned from her frames would get her full 500 HP, so it is
-- set here to 15 HP (+50%) and 5 MP (too little to clone again).
--
-- J4Jc3's ally (DJA): LF2's Jack (33) joins his team with 150 HP.
-- J4Jc3's hammer (DvJ, 89) is marked with its maker: he gets one at a time (control.lua).

local MATHILDE = 63
local CLONE_HP, CLONE_MP = 15, 5
local J4JC3, JACK, ALLY_HP, HAMMER = 88, 33, 150, 89

-- Kries (92) and his shadow (93). One shadow per Kries: a new one retires the old (its fade,
-- frame 80). Void Surge's burst (240-242), Severed Space (264) and Phantom Flurry's cross cut (297)
-- spawn a second time from where the shadow stands, and the shadow strikes the pose. The
-- sphere of Severed Space (96) opens on the nearest enemy in front of him (450 px), else
-- 150 px ahead. Swap (301): he and the shadow trade places; a flash at both spots.
local KRIES, SHADOW, SPHERE, GUST = 92, 93, 96, 99
-- Godschalk (53): a plain shot (A, jump, run, dash: frames 61, 81, 85, 90) takes a bullet from
-- his magazine (5, refilled by physics.lua); when it is empty a shot costs 23 MP, and without
-- the MP the bullet only sparks at the muzzle (its frame 30).
local GODSCHALK, BULLET, SHOT_MP, MAGAZINE = 53, 54, 23, 5   -- 23 MP: +50% (the user, 2026-12-08)
local SINGLE_SHOT = {[61] = true, [81] = true, [85] = true, [90] = true}
local SHADOW_GONE = 80
local MIRROR = {[240] = 50, [241] = 50, [242] = 50, [264] = 60, [297] = 50}   -- 297: Phantom Flurry's cross cut
local SWAP_FRAME, SPHERE_FRAME, SPHERE_REACH = 301, 264, 450
local CHARACTER = 0

return function(base)
    local spawn = base.spawn_from_frame

    local function live_shadow(state, parent)
        local shadow, slot = parent.dod_shadow, parent.dod_shadow_slot
        if shadow and state.items[slot] == shadow and shadow.dod_shadow_of == parent
           and shadow.frame < SHADOW_GONE then return shadow end
        return nil
    end

    -- spawn, and report the items that appeared
    local function spawn_new(state, index, parent)
        local before = {}
        for slot = 0, 399 do before[slot] = state.items[slot] end
        local result = spawn(state, index, parent)
        local new = {}
        for slot = 0, 399 do
            local value = state.items[slot]
            if value and value ~= before[slot] then new[#new + 1] = {slot, value} end
        end
        return result, new
    end

    local function nearest_enemy(state, parent)
        local best, best_dx
        for slot = 0, 399 do
            local value = state.items[slot]
            if value and value.record.kind == CHARACTER and value.hp > 0 and value.team ~= parent.team then
                local dx = (value.x - parent.x) * (parent.facing == 0 and 1 or -1)
                if dx > 0 and dx < SPHERE_REACH and math.abs(value.z - parent.z) < 60 and (not best or dx < best_dx) then
                    best, best_dx = value, dx
                end
            end
        end
        return best
    end

    local function kries(state, index, parent, new)
        local frame = parent.frame
        for _, entry in ipairs(new) do
            local slot, value = entry[1], entry[2]
            if value.record.id == SHADOW then
                local old = live_shadow(state, parent)
                if old and old ~= value then old.frame, old.wait_counter = SHADOW_GONE, 0 end
                value.dod_shadow_of, parent.dod_shadow, parent.dod_shadow_slot = parent, value, slot
            elseif value.record.id == SPHERE and frame == SPHERE_FRAME and not parent.dod_mirroring then
                local target = nearest_enemy(state, parent)
                if target then value.x, value.z = target.x, target.z + 1.0 end
                value.y = 0
                value.x_int, value.y_int, value.z_int = math.floor(value.x), 0, math.floor(value.z)
            end
        end
        local shadow = live_shadow(state, parent)
        if not shadow or parent.dod_mirroring then return end
        if frame == SWAP_FRAME then
            parent.x, shadow.x = shadow.x, parent.x
            parent.z, shadow.z = shadow.z, parent.z
            parent.x_int, shadow.x_int = math.floor(parent.x), math.floor(shadow.x)
            parent.z_int, shadow.z_int = math.floor(parent.z), math.floor(shadow.z)
            parent.dod_mirroring = true
            spawn(state, index, parent)            -- the flash where he arrives too
            parent.dod_mirroring = nil
            return
        end
        local pose = MIRROR[frame]
        if not pose then return end
        local x, y, z, xi, yi, zi = parent.x, parent.y, parent.z, parent.x_int, parent.y_int, parent.z_int
        parent.x, parent.y, parent.z = shadow.x, 0, shadow.z
        parent.x_int, parent.y_int, parent.z_int = shadow.x_int, 0, shadow.z_int
        parent.dod_mirroring = true
        spawn(state, index, parent)
        parent.dod_mirroring = nil
        parent.x, parent.y, parent.z, parent.x_int, parent.y_int, parent.z_int = x, y, z, xi, yi, zi
        shadow.facing = parent.facing
        if pose > 0 then shadow.frame, shadow.wait_counter = pose, 0 end
    end

    -- Godschalk's money angels (55) start like Jan's heal: the engine splits the starter into one
    -- stock angel (219) per ally. Those get our dollar-sign record.
    local update = base.update
    local DOLLAR, JAN_ANGEL = 55, 219
    function base.update(state, index)
        local me = state.items[index]
        if not (me and me.record.id == DOLLAR) then return update(state, index) end
        local before = {}
        for slot = 0, 399 do before[slot] = state.items[slot] end
        local result = update(state, index)
        for slot = 0, 399 do
            local value = state.items[slot]
            if value and value ~= before[slot] and value.record.id == JAN_ANGEL then
                local record = base.record(state, DOLLAR)
                if record then value.record = record end
            end
        end
        return result
    end

    base.kries_shadow = live_shadow     -- control.lua and ai.lua ask whether he has one

    local function godschalk(parent, new)
        if not SINGLE_SHOT[parent.frame] then return end
        for _, entry in ipairs(new) do
            local value = entry[2]
            if value.record.id == BULLET then
                parent.dod_ammo = parent.dod_ammo or MAGAZINE
                if parent.dod_ammo > 0 then
                    parent.dod_ammo, parent.dod_reload = parent.dod_ammo - 1, 0
                elseif parent.mp >= SHOT_MP then
                    parent.mp = parent.mp - SHOT_MP
                else
                    value.frame, value.wait_counter = 30, 0
                end
            end
        end
    end

    function base.spawn_from_frame(state, index, parent)
        local id = parent and parent.record.id
        if id == GODSCHALK then
            local result, new = spawn_new(state, index, parent)
            if result then godschalk(parent, new) end
            return result
        end
        if id == KRIES then
            local result, new = spawn_new(state, index, parent)
            if result then kries(state, index, parent, new) end
            return result
        end
        local result = spawn(state, index, parent)
        if id == J4JC3 and (parent.held_item or -1) >= 0 then
            local held = state.items[parent.held_item]
            if held and held.record.id == HAMMER and not held.dod_maker then held.dod_maker = parent end
        end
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
