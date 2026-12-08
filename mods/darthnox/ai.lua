-- SPDX-License-Identifier: MIT
-- DoD Fighter — computer control for our fighters' special moves.
--
-- The base AI (base/game/ai.lua) only knows the stock fighters' specials, by
-- record id; DarthNox (61), Mathilde (63) and Cod1eh (68) got just the generic walking,
-- punching and jumping. After the base AI has picked its keys for one of them,
-- this may start one of their moves instead, the same way the base AI does
-- (marking a D-direction-A/J sequence complete, so the frame's hit_ field
-- takes it), or press A/J to continue a move that has follow-ups.
--
-- Each rule has a range check (x and z distance to the nearest enemy), an MP
-- check and a per-tick chance; harder difficulties use them more often. The
-- chances are per tick (30 a second), so they are small.

local constants = require("base/game/constants")
local combo = constants.combo_indices
local complete = constants.combo_states.complete
local kinds = constants.record_kinds
local states = constants.frame_states

local DARTHNOX, MATHILDE, COD1EH, IRONHIDE, URRBOT, DSS, BENNIWR, EISOMARTO, J4JC3, KRIES, GODSCHALK = 61, 63, 68, 74, 76, 80, 81, 83, 88, 92, 53
local FACING_RIGHT = 0

local function random(range) return engine.random(range) end
local function chance(n, skill) return random(math.max(2, n - skill * 4)) == 0 end

local function state_of(value) return value.record.frame(value.frame).state end

-- Standing, walking or in the defend stance: frames that carry the hit_ fields.
local function ready(S)
    return S.frame <= 8 or S.frame == 110
end

local function nearest_enemy(state, S)
    local best, best_d
    for index = 0, constants.item_slots - 1 do
        local T = state.items[index]
        if T and T ~= S and T.record.kind == kinds.character and T.hp > 0 and T.team ~= S.team
           and T.blink == 0 then
            local d = math.abs(T.x_int - S.x_int) + 3 * math.abs(T.z_int - S.z_int)
            if not best_d or d < best_d then best, best_d = T, d end
        end
    end
    return best
end

-- A press the engine sees as new this tick.
local function tap(S, key)
    S.keys[key] = true
    S.previous_keys[key] = false
end

local function start(S, index) S.sequences[index] = complete end

-- D>A / D>J toward the target (they also turn the fighter).
local function forward(S, T, attack)
    if T.x_int >= S.x_int then start(S, attack and combo.right_attack or combo.right_jump)
    else start(S, attack and combo.left_attack or combo.left_jump) end
end

local function facing_target(S, T)
    return (S.facing == FACING_RIGHT) == (T.x_int >= S.x_int)
end

local function hurt(T)
    local s = state_of(T)
    return s == states.injured or s == states.dizzy or s == states.broken_defend or s == states.falling
end

local function darthnox(state, S, T, dx, dz, skill)
    local mp, f, ts = S.mp, S.frame, state_of(T)
    -- Lunge into the rising slash when the target ends up in the air.
    if f >= 261 and f <= 263 then
        if T.y_int < -20 and dx < 90 and mp >= 100 and chance(4, skill) then start(S, combo.up_attack) end
        return
    end
    -- In the parry guard: fire the crescent shot (forward + A, physics.lua) at a target
    -- that keeps its distance; the guard has nothing to catch out there.
    if f >= 241 and f <= 243 then
        if dx > 110 and dz < 20 and mp >= 30 and facing_target(S, T) and chance(5, skill) then
            S.keys[S.facing == FACING_RIGHT and "right" or "left"] = true
            tap(S, "attack")
        end
        return
    end
    if not ready(S) then return end
    -- From range: raise the guard just to fire the crescent shot from it (200 + 30 MP).
    if dz < 15 and dx > 200 and dx < 450 and mp >= 230 and facing_target(S, T) and chance(40, skill) then
        start(S, combo.jump_attack) return
    end
    -- Parry an attack about to land.
    if ts == states.attacking and dx < 100 and dz < 15 and mp >= 200 and facing_target(S, T) and chance(10, skill) then
        start(S, combo.jump_attack) return
    end
    -- Moon slash: anti-air when the target is above/near, sometimes as a poke from mid range
    -- (the big crescent flies on, rising a little).
    if dz < 15 and dx < 110 and mp >= 75 and facing_target(S, T) and (T.y_int < -20 and chance(3, skill) or chance(50, skill)) then
        start(S, combo.down_attack) return                                  -- moon slash
    end
    if dz < 10 and dx < 90 and mp >= 100 and facing_target(S, T) and (T.y_int < -20 and chance(4, skill) or chance(35, skill)) then
        start(S, combo.up_attack) return                                    -- rising slash
    end
    if dz < 10 and dx > 70 and dx < 150 and mp >= 75 and chance(25, skill) then
        forward(S, T, false) return                                         -- lunge
    end
    if dz < 12 and dx > 150 and dx < 380 and mp >= 60 and chance(30, skill) then
        forward(S, T, true) return                                          -- crescent
    end
end

local function mathilde(state, S, T, dx, dz, skill)
    local mp, f = S.mp, S.frame
    local ahead = facing_target(S, T)
    -- D>A stab: vault after it (J) or jump into the air extension (DJA).
    if f >= 236 and f <= 239 then
        if ahead and dx < 170 and dz < 15 and hurt(T) and mp >= 20 and chance(3, skill) then tap(S, "jump")
        elseif ahead and dx > 90 and dx < 220 and dz < 15 and chance(3, skill) then start(S, combo.jump_attack) end
        return
    end
    -- Vaults: the launcher strike when over the target, then maybe vault 2.
    if (f >= 240 and f <= 244) or (f >= 290 and f <= 294) then
        if dx < 110 and dz < 20 and chance(3, skill) then tap(S, "attack") end
        return
    end
    if f >= 300 and f <= 303 then
        if T.y_int < -20 and dx < 160 and mp >= 20 and chance(4, skill) then tap(S, "jump") end
        return
    end
    if not ready(S) then return end
    if dz < 10 and dx < 70 and mp >= 40 and ahead and (hurt(T) and chance(6, skill) or chance(60, skill)) then
        start(S, combo.down_attack) return                                  -- staff combo
    end
    if dz < 12 and dx > 80 and dx < 200 and mp >= 50 and chance(25, skill) then
        forward(S, T, true) return                                          -- staff extension
    end
    if dz < 20 and dx > 60 and dx < 220 and mp >= 200 and ahead and chance(40, skill) then
        start(S, combo.up_jump) return                                      -- tornado
    end
    if dx > 200 and dz < 80 and mp >= 158 and ahead and chance(45, skill) then
        start(S, combo.up_attack) return                                    -- homing staff
    end
    if not S.dod_clone and mp >= 300 and dx > 100 and chance(60, skill) then
        start(S, combo.down_jump) return                                    -- clone
    end
end

local function cod1eh(state, S, T, dx, dz, skill)
    local mp, f = S.mp, S.frame
    local ahead = facing_target(S, T)
    -- A dizzy target in reach (after a rope pull): A starts his blade combo.
    if state_of(T) == states.dizzy and dx < 75 and dz < 12 and ahead and chance(3, skill) then
        tap(S, "attack") return
    end
    if not ready(S) then return end
    if dz < 10 and dx < 45 and mp >= 150 and ahead and chance(25, skill) then
        start(S, combo.jump_attack) return                                  -- Izuna drop
    end
    if dz < 15 and dx < 80 and mp >= 100 and state_of(T) == states.attacking and (S.hp < 300 and chance(8, skill) or chance(30, skill)) then
        start(S, combo.up_jump) return                                      -- smoke bomb out
    end
    if dz < 10 and dx > 90 and dx < 210 and mp >= 60 and ahead and chance(25, skill) then
        start(S, combo.down_attack) return                                  -- rope blade
    end
    if dz < 40 and dx > 200 and dx < 450 and mp >= 75 and chance(30, skill) then
        forward(S, T, true) return                                          -- kunai fan
    end
    if dx > 200 and mp >= 120 and chance(40, skill) then
        start(S, combo.down_jump) return                                    -- teleport stab
    end
end

-- Ironhide (computer-only, Deep's data): D>A two waves at range, DvA uppercut up
-- close, D>J dash at mid range; A again during a blast throws the next pair.
local function ironhide(state, S, T, dx, dz, skill)
    local mp, f = S.mp, S.frame
    if f == 239 or f == 244 then
        if dx > 100 and dz < 40 and mp >= 75 and chance(3, skill) then tap(S, "attack") end
        return
    end
    if f >= 260 and f <= 289 then
        if T.y_int < -10 and dx < 100 and chance(4, skill) then tap(S, "attack") end
        return
    end
    if not ready(S) then return end
    if dx > 110 and dx < 420 and dz < 60 and mp >= 75 and chance(15, skill) then forward(S, T, true)
    elseif dx < 75 and dz < 10 and mp >= 75 and facing_target(S, T) and chance(12, skill) then start(S, combo.down_attack)
    elseif dx > 60 and dx < 180 and dz < 10 and mp >= 100 and (hurt(T) or chance(25, skill)) then forward(S, T, false) end
end

-- Urrbot (computer-only, Freeze's data): D>A ice ball at range, D>J icicle row at
-- mid range (it travels along the floor toward the target).
local function urrbot(state, S, T, dx, dz, skill)
    if not ready(S) then return end
    local mp = S.mp
    if dx > 100 and dx < 450 and dz < 30 and mp >= 100 and chance(15, skill) then forward(S, T, true)
    elseif dx > 70 and dx < 280 and dz < 15 and mp >= 150 and (hurt(T) or chance(20, skill)) then forward(S, T, false) end
end

-- DSS (computer-only, Jack's data): D>A ball at range, DvA kick combo up close,
-- D^A flip when the target is right in front, and A late in the flip for the second.
local function dss(state, S, T, dx, dz, skill)
    local mp, f = S.mp, S.frame
    if f == 304 or f == 305 then
        if dx < 170 and dz < 25 and mp >= 75 and chance(2, skill) then tap(S, "attack") end
        return
    end
    if not ready(S) then return end
    local ahead = facing_target(S, T)
    if dx < 70 and dz < 12 and mp >= 200 and ahead and chance(6, skill) then start(S, combo.up_attack)   -- MP for both flips
    elseif dx < 80 and dz < 10 and mp >= 50 and ahead and chance(mp >= 200 and 30 or 10, skill) then start(S, combo.down_attack)
    elseif dx > 120 and dx < 450 and dz < 30 and mp >= 50 and chance(18, skill) then forward(S, T, true) end
end

-- BenniWr (computer-only, Clide's data): D>A ball at range, DvA combo up close (its
-- end can go on into the D>J slide or D^A blast), D>J slide at mid range, D^A blast
-- when it can afford it, D^J double kick to jump in.
local function benniwr(state, S, T, dx, dz, skill)
    local mp, f = S.mp, S.frame
    if f >= 272 and f <= 276 then
        if dx < 160 and dz < 15 and mp >= 75 and chance(4, skill) then forward(S, T, false) end
        return
    end
    if not ready(S) then return end
    local ahead = facing_target(S, T)
    if dx < 120 and dz < 15 and mp >= 250 and ahead and chance(20, skill) then start(S, combo.up_attack)
    elseif dx < 75 and dz < 10 and mp >= 75 and ahead and chance(10, skill) then start(S, combo.down_attack)
    elseif dx > 90 and dx < 260 and dz < 12 and mp >= 75 and chance(18, skill) then forward(S, T, false)
    elseif dx > 140 and dx < 450 and dz < 30 and mp >= 65 and chance(16, skill) then forward(S, T, true)
    elseif dx > 100 and dx < 220 and dz < 15 and mp >= 25 and ahead and chance(40, skill) then start(S, combo.up_jump) end
end

-- Eisomarto (computer-only, Leo's data; Leo's own AI needed a ddraw.dll): energy
-- bullets at range (A again keeps firing), bullet storm (D+J+A, A again for more) when
-- the target is near, shy knife: D>J throws it (a double knife when he holds one), DvJ
-- draws one to hold, D^A kick up close.
local function eisomarto(state, S, T, dx, dz, skill)
    local mp, f = S.mp, S.frame
    if f == 235 or f == 238 then                       -- between bullets
        if dx > 60 and dx < 500 and dz < 30 and mp >= 10 and facing_target(S, T) and chance(2, skill) then tap(S, "attack") end
        return
    end
    if f == 258 or f == 268 or f == 278 then             -- the storm can go on
        if dx < 350 and mp >= 60 and chance(3, skill) then tap(S, "attack") end
        return
    end
    if not ready(S) then return end
    local ahead = facing_target(S, T)
    if dx < 300 and dz < 60 and mp >= 150 and chance(30, skill) then start(S, combo.jump_attack)
    elseif dx < 70 and dz < 12 and ahead and chance(14, skill) then start(S, combo.up_attack)
    elseif dx > 140 and dx < 420 and dz < 15 and mp >= 75 and chance(20, skill) then forward(S, T, false)
    elseif dx > 100 and dx < 500 and dz < 25 and mp >= 10 and chance(10, skill) then forward(S, T, true)
    elseif S.weapon == 0 and dx > 220 and mp >= 75 and chance(60, skill) then start(S, combo.down_jump) end
end

-- J4Jc3: headbutt at mid range, lightning on a target 70-170 px ahead, the giant swing
-- up close, fire breath close to mid range, the hammer when empty-handed, and his ally
-- Jack now and then while he has HP to spare.
local function own_hammer(state, S)       -- one at a time: control.lua refuses a second
    for _, item in pairs(state.items) do
        if item and item.record.id == 89 and item.dod_maker == S then return true end
    end
    return false
end

local function j4jc3(state, S, T, dx, dz, skill)
    local mp = S.mp
    if not ready(S) then return end
    local ahead = facing_target(S, T)
    if dz < 10 and dx < 45 and mp >= 75 and ahead and chance(12, skill) then start(S, combo.up_attack) return end          -- giant swing
    if dz < 25 and dx > 70 and dx < 170 and mp >= 100 and ahead and chance(25, skill) then start(S, combo.down_attack) return end   -- lightning
    if dz < 12 and dx > 60 and dx < 160 and mp >= 60 and chance(22, skill) then forward(S, T, true) return end           -- headbutt dash
    if dz < 15 and dx > 40 and dx < 150 and mp >= 100 and ahead and chance(30, skill) then forward(S, T, false) return end  -- fire breath
    if S.weapon == 0 and dx > 160 and mp >= 100 and not own_hammer(state, S) and chance(50, skill) then             -- pimp hammer
        start(S, combo.down_jump) return
    end
    if not S.dod_ally_called and S.hp > 200 and dx > 150 and chance(80, skill) then
        S.dod_ally_called = true
        start(S, combo.jump_attack) return                                                                                   -- Jack
    end
end

local function godschalk(state, S, T, dx, dz, skill)
    local mp = S.mp
    if not ready(S) then return end
    local ahead = facing_target(S, T)
    if S.hp < 350 and mp >= 210 and chance(20, skill) then start(S, combo.up_jump) return end              -- money angels (heal)
    if dx < 60 and dz < 12 and mp >= 70 and ahead and chance(18, skill) then forward(S, T, false) return end -- hip toss
    if dx < 80 and dz < 14 and mp >= 105 and chance(15, skill) then start(S, combo.jump_attack) return end -- spin fire
    if dz < 10 and dx > 100 and dx < 400 and mp >= 132 and ahead and chance(20, skill) then forward(S, T, true) return end  -- laser
    if dx > 150 and mp >= 189 and chance(12, skill) then start(S, combo.up_attack) return end             -- chasers
    if dz < 16 and dx > 80 and dx < 220 and mp >= 42 and ahead and chance(15, skill) then start(S, combo.down_jump) return end -- coin
    if S.hp > 380 and mp >= 300 and chance(2, skill) then start(S, combo.down_attack) return end          -- milk
end

local function kries(state, S, T, dx, dz, skill)
    local mp = S.mp
    if not ready(S) then return end
    local ahead = facing_target(S, T)
    local objects = require("base/game/objects")
    local shadow = objects.kries_shadow and objects.kries_shadow(state, S)
    if shadow and mp >= 25 and math.abs(T.x_int - shadow.x_int) < 70 and math.abs(T.z_int - shadow.z_int) < 30
       and dx > 150 and chance(10, skill) then start(S, combo.jump_attack) return end                         -- swap next to them
    if dz < 12 and dx < 60 and mp >= 75 and chance(15, skill) then start(S, combo.up_attack) return end           -- rising eclipse
    if dz < 40 and dx > 100 and dx < 420 and mp >= 150 and ahead and chance(25, skill) then start(S, combo.down_attack) return end  -- severed space
    if dz < 20 and dx > 60 and dx < 260 and mp >= 50 and chance(20, skill) then forward(S, T, true) return end    -- draw cut
    if dz < 14 and dx > 30 and dx < 110 and mp >= 100 and ahead and chance(20, skill) then start(S, combo.down_jump) return end      -- phantom flurry
    if dz < 20 and dx > 180 and dx < 420 and mp >= 75 and chance(18, skill) then forward(S, T, false) return end -- shadow rush
    -- The stock AI plays him like Rudolf, who throws stars from afar: walk in instead of punching air.
    if ready(S) and (dx > 75 or dz > 14) then
        S.keys.attack = false
        S.keys.right, S.keys.left = T.x_int > S.x_int + 20, T.x_int < S.x_int - 20
        S.keys.down, S.keys.up = T.z_int > S.z_int + 6, T.z_int < S.z_int - 6
    end
end

return function(base)
    local control = base.control

    function base.control(state, index, mode, context)
        local result = control(state, index, mode, context)
        local S = state.items[index]
        local id = S and S.record.id
        if (id == DARTHNOX or id == MATHILDE or id == COD1EH or id == IRONHIDE or id == URRBOT or id == DSS or id == BENNIWR or id == EISOMARTO or id == J4JC3 or id == KRIES or id == GODSCHALK) and S.hp > 0 and not S.human then
            local T = nearest_enemy(state, S)
            if T then
                local dx, dz = math.abs(T.x_int - S.x_int), math.abs(T.z_int - S.z_int)
                local skill = math.max(0, state.ai_skill or 0)
                if id == DARTHNOX then darthnox(state, S, T, dx, dz, skill)
                elseif id == MATHILDE then mathilde(state, S, T, dx, dz, skill)
                elseif id == IRONHIDE then ironhide(state, S, T, dx, dz, skill)
                elseif id == URRBOT then urrbot(state, S, T, dx, dz, skill)
                elseif id == DSS then dss(state, S, T, dx, dz, skill)
                elseif id == BENNIWR then benniwr(state, S, T, dx, dz, skill)
                elseif id == EISOMARTO then eisomarto(state, S, T, dx, dz, skill)
                elseif id == J4JC3 then j4jc3(state, S, T, dx, dz, skill)
                elseif id == KRIES then kries(state, S, T, dx, dz, skill)
                elseif id == GODSCHALK then godschalk(state, S, T, dx, dz, skill)
                else cod1eh(state, S, T, dx, dz, skill) end
            end
        end
        return result
    end

    return base
end
