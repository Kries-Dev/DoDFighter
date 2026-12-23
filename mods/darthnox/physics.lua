-- SPDX-License-Identifier: MIT
-- DoD Fighter — moves that keep going through a landing, Cod1eh's
-- teleport, smoke slow and rope pull, and DarthNox's parry crescent shot.
--
-- When anything airborne touches the ground the engine switches it to the
-- landing crouch (physics.lua landed(): crouch2, 219) unless it is falling or
-- burning. Mathilde's DvA combo starts during her vault, in the air; without
-- this it would be cut off the moment she lands. Frames listed here stay
-- where they are on landing (now on the ground) instead.

local KEEP_ON_LANDING = {
    [92] = {{290, 299}},   -- Phantom Flurry continues through landing
    [63] = {{270, 281}, {300, 303}, {295, 298}},   -- Mathilde: the staff combo; the launcher strikes
}
local CROUCH_ALTERNATE = 219

-- Mathilde's launcher strikes (300, 295) and her DJA air extension (320) clear
-- her hit rest on everyone when they start: the stab she went up from leaves a
-- 20-tick rest that would void an early hit.
local MATHILDE, STRIKE_START = 63, {[300] = true, [295] = true, [320] = true}

local function fresh_start(match, value)
    if not STRIKE_START[value.frame] then value.dod_fresh = nil return end
    if value.dod_fresh == value.frame then return end
    value.dod_fresh = value.frame
    local slot
    for k, item in pairs(match.items) do if item == value then slot = k end end
    if slot == nil then return end
    for _, item in pairs(match.items) do
        if item ~= value and item.pair_rest then item.pair_rest[slot] = 0 end
    end
end

-- Cod1eh (68): his Izuna drop (284-287, in the air) turns into the slam (288)
-- on landing; DvJ teleports him behind the nearest enemy on entering 264; his
-- D^J smoke (object 70, frames below 24) slows enemies inside it; a DvA rope
-- hit (combat.lua sets dod_pull) reels the target in to his feet, slowly, while
-- the rope (71) shortens with them; his kunai (69) fall in an arc.
local COD1EH, SMOKE, TELEPORT_FRAME = 68, 70, 264
local KUNAI, KUNAI_GRAVITY, KUNAI_GONE = 69, 0.5, 40   -- his kunai fall in an arc and vanish on the ground
local KUNAI_SPREAD = 0.6                               -- the fan's depth spread (opoint facing 30: -5/0/+5) narrowed by 40%
local ROPE, REEL_FRAME, REEL_END, REEL_SPEED = 71, 277, 278, 5   -- Scorpion-style: ~5 px a tick
local ROPE_TRACK, ROPE_SHORT = 20, 7                   -- rope object: held lengths 20-35; 7 = last retract frame
local LAND_TO = {[68] = {[284] = 288, [285] = 288, [286] = 288, [287] = 288}}
local SMOKE_REACH_X, SMOKE_REACH_Z, SMOKE_LAST_FRAME = 70, 28, 23
local SLOW_TICKS, SLOW_FACTOR = 15, 0.45     -- slowed while inside and half a second after
local BEHIND = 48                            -- teleport: this far behind the target
local CHARACTER = 0

-- DarthNox (61): forward + attack during his parry guard (241-243) fires the crescent
-- shot (250, which costs its 30 MP on entry; darthnox_moves.py SHOT_*). LF2 frame data
-- has no plain ">A" input, so it is read here: a fresh A press with forward held.
local DARTHNOX, PARRY_FIRST, PARRY_LAST, SHOT_FRAME = 61, 241, 243, 250
local FACING_RIGHT = 0
local control = require("base/game/control")
local PRESS_FRAMES = require("base/game/constants").input.press_frames

local function crescent_shot(match, value)
    if value.frame < PARRY_FIRST or value.frame > PARRY_LAST then return end
    if value.attack_press ~= PRESS_FRAMES then return end
    local forward = value.facing == FACING_RIGHT and value.keys.right or value.facing ~= FACING_RIGHT and value.keys.left
    if forward then control.enter_frame(match, value, SHOT_FRAME) end
end

-- Kries (92) D^A Void Surge: kneeling over the blade (frames 247-252: level 1, 2, 3) he charges
-- while A is held; letting go sets off the burst of that level (253, 254, 255). Level 3 holds
-- at most 60 ticks. A computer player charges to a level it picked at the start.
local KRIES, CHARGE_FIRST, CHARGE_LAST, BURST_FRAME, MAX_HOLD = 92, 247, 252, 253, 60

local function void_surge(match, value)
    if value.frame < CHARGE_FIRST or value.frame > CHARGE_LAST then
        value.dod_hold = nil
        return
    end
    local level = math.floor((value.frame - CHARGE_FIRST) / 2)          -- 0, 1, 2
    value.dod_hold = (value.dod_hold or 0) + 1
    local release
    if value.human then
        release = not value.keys.attack
    else
        value.dod_ai_level = value.dod_ai_level or engine.random(3)
        release = level >= value.dod_ai_level
    end
    if release or (level == 2 and value.dod_hold > 24 + MAX_HOLD) then
        value.dod_hold, value.dod_ai_level = nil, nil
        control.enter_frame(match, value, BURST_FRAME + level)
    end
end

-- His running and dash-start frames are set by the controls, not reached by 'next', so their
-- opoints (afterimages, the gust) would never fire: spawn them here.
local CONTROL_SET = {[213] = true}          -- the dash start (plain running has no afterimages: the user)
local objects = require("base/game/objects")

local function kries_trail(match, value)
    if not CONTROL_SET[value.frame] or value.wait_counter ~= 0 or value.dod_trail == value.frame then
        if not CONTROL_SET[value.frame] then value.dod_trail = nil end
        return
    end
    value.dod_trail = value.frame
    for index = 0, 399 do
        if match.items[index] == value then objects.spawn_from_frame(match, index, value) return end
    end
end

local function trunc(x) return x >= 0 and math.floor(x) or math.ceil(x) end

local function in_smoke(match, value)
    for _, item in pairs(match.items) do
        if item and item.record.id == SMOKE and item.frame <= SMOKE_LAST_FRAME and item.team ~= value.team
           and math.abs(item.x - value.x) < SMOKE_REACH_X and math.abs(item.z - value.z) < SMOKE_REACH_Z then
            return true
        end
    end
    return false
end

local function teleport(match, value)
    local best, best_d
    for _, item in pairs(match.items) do
        if item and item ~= value and item.record.kind == CHARACTER and item.hp > 0 and item.team ~= value.team then
            local d = math.abs(item.x - value.x) + math.abs(item.z - value.z)
            if not best_d or d < best_d then best, best_d = item, d end
        end
    end
    if not best then return end
    local side = best.facing == 0 and -1 or 1              -- behind = opposite the way they face
    value.x, value.z, value.y = best.x + side * BEHIND, best.z, 0
    value.vx, value.vy, value.vz = 0, 0, 0
    value.facing = side < 0 and 0 or 1                     -- face them
    value.x_int, value.z_int, value.y_int = trunc(value.x), trunc(value.z), 0
end

local function toward(from, to, speed)
    if math.abs(to - from) <= speed then return to end
    return from + (to > from and speed or -speed)
end

-- Reel a rope-blade victim in toward Cod1eh at a steady pace. Their (dizzy)
-- frame is held so the daze starts counting only once they arrive.
local function reel(value)
    local by = value.dod_pull.by
    local goal = by.x + (by.facing == 0 and 50 or -50)
    value.x = toward(value.x, goal, REEL_SPEED)
    value.z = toward(value.z, by.z, 2)
    value.vx, value.vz = 0, 0
    value.wait_counter = 0
    value.x_int, value.z_int = trunc(value.x), trunc(value.z)
    if (value.x == goal and value.z == by.z) or by.hp <= 0 or by.frame ~= REEL_FRAME then
        value.dod_pull = nil
        by.dod_reel = nil
        if by.frame == REEL_FRAME then by.frame, by.wait_counter = REEL_END, 0 end
    end
end

-- The rope object shows the length that reaches the target being reeled in.
local function rope_follow(match, value)
    local owner = match.items[value.owner]
    local victim = owner and owner.record.id == COD1EH and owner.dod_reel
    if victim then
        local length = math.abs(victim.x - value.x) - 6
        local k = math.max(0, math.min(15, math.floor((length - 15) / 13 + 0.5)))
        value.frame, value.wait_counter = ROPE_TRACK + k, 0
    elseif value.frame >= ROPE_TRACK then
        value.frame, value.wait_counter = ROPE_SHORT, 0
    end
end

-- Godschalk (53): his magazine refills to 5 free shots 5 s (150 ticks) after his last free shot
-- (objects.lua spends it). His coin (56) flies in an arc: gravity of its own.
local GODSCHALK, COIN, MAGAZINE, RELOAD_TICKS = 53, 56, 5, 150
local COIN_GRAVITY, COIN_GONE = 0.8, 30

local function reload(value)
    value.dod_ammo = value.dod_ammo or MAGAZINE
    if value.dod_ammo >= MAGAZINE then value.dod_reload = 0 return end
    value.dod_reload = (value.dod_reload or 0) + 1
    if value.dod_reload >= RELOAD_TICKS then value.dod_ammo, value.dod_reload = MAGAZINE, 0 end
end

local function coin_fall(value)
    if value.frame > 3 then return end
    if value.dod_vy == nil then value.dod_vy = value.vy ~= 0 and value.vy or -10 end
    value.vy = 0
    value.y = value.y + value.dod_vy
    value.dod_vy = value.dod_vy + COIN_GRAVITY
    if value.y >= 0 then value.y, value.frame, value.wait_counter = 0, COIN_GONE, 0 end
    value.y_int = trunc(value.y)
end

-- a hit sends the coin to frame 10, whose opoint drops the stone; the engine does not run
-- opoints on a frame a ball is knocked into, so spawn it here once
local COIN_HIT, STONE = 10, 150
local function coin_stone(match, value)
    if value.frame ~= COIN_HIT or value.dod_stoned then return end
    value.dod_stoned = true
    local before = {}
    for index = 0, 399 do before[index] = match.items[index] end
    for index = 0, 399 do
        if match.items[index] == value then
            local wait = value.wait_counter
            value.wait_counter = 0
            objects.spawn_from_frame(match, index, value)
            value.wait_counter = wait
            break
        end
    end
    for index = 0, 399 do                       -- the stone shatters when it lands (stone_break)
        local item = match.items[index]
        if item and item ~= before[index] and item.record.id == STONE then item.dod_coin_stone = true end
    end
end

-- the coin's stone breaks apart when it lands, so it never stays as an obstacle
local function stone_break(match, value)
    if value.y < -4 then value.dod_air = true return end
    if not value.dod_air then return end
    for index = 0, 399 do
        if match.items[index] == value then
            if value.drop_counter >= 0 then value.drop_counter = -1 end
            require("base/game/weapons").break_apart(match, index, value)
            return
        end
    end
end

local function kunai_fall(value)
    if value.frame > 3 then return end
    if value.dod_vy == nil then value.dod_vy, value.vz = value.vy, value.vz * KUNAI_SPREAD end
    value.vy = 0
    value.y = value.y + value.dod_vy
    value.dod_vy = value.dod_vy + KUNAI_GRAVITY
    if value.y >= 0 then value.y, value.frame, value.wait_counter = 0, KUNAI_GONE, 0 end
    value.y_int = trunc(value.y)
end

return function(base)
    local step = base.step

    function base.step(match, value)
        local keep = KEEP_ON_LANDING[value.record.id]
        local before = value.frame
        local x0, z0 = value.x, value.z
        -- Keep aerial cuts level until the cross is released.
        if value.record.id == KRIES and before >= 290 and before <= 297 and value.y < 0 then value.vy = 0 end
        local result = step(match, value)
        if value.record.kind == CHARACTER then
            if in_smoke(match, value) then value.dod_slow = SLOW_TICKS end
            if (value.dod_slow or 0) > 0 then
                value.dod_slow = value.dod_slow - 1
                value.x = x0 + (value.x - x0) * SLOW_FACTOR
                value.z = z0 + (value.z - z0) * SLOW_FACTOR
                value.x_int, value.z_int = trunc(value.x), trunc(value.z)
            end
            if value.dod_pull then reel(value) end
        end
        if value.record.id == DARTHNOX then crescent_shot(match, value) end
        if value.record.id == KRIES then void_surge(match, value) kries_trail(match, value) end
        if value.record.id == KUNAI then kunai_fall(value) end
        if value.record.id == GODSCHALK then reload(value) end
        if value.record.id == COIN then coin_fall(value) coin_stone(match, value) end
        if value.dod_coin_stone then stone_break(match, value) end
        if value.record.id == ROPE then rope_follow(match, value) end
        if value.record.id == COD1EH then
            if value.dod_reel and value.frame ~= REEL_FRAME then value.dod_reel = nil end
            if value.frame == TELEPORT_FRAME then
                if not value.dod_teleported then teleport(match, value); value.dod_teleported = true end
            else
                value.dod_teleported = nil
            end
        end
        local land = LAND_TO[value.record.id]
        if land and value.frame == CROUCH_ALTERNATE and land[before] then value.frame = land[before] end
        if value.record.id == MATHILDE then fresh_start(match, value) end
        if keep and value.frame == CROUCH_ALTERNATE then
            for _, range in ipairs(keep) do
                if before >= range[1] and before <= range[2] then value.frame = before end
            end
        end
        return result
    end

    return base
end
