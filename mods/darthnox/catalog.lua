-- SPDX-License-Identifier: MIT
-- DoD Fighter — adds our fighters (DarthNox 61, Mathilde 63, Cod1eh 68, J4Jc3 88, Kries 92, Godschalk 53; grunts EVS Fanboy 72, EVS Hunter 73; computer-only Ironhide 74, Urrbot 76, DSS 80, BenniWr 81, Eisomarto 83), the objects their
-- moves spawn (62, 64-67, 69-71, 75, 77-79, 82, 84-87, 54-56, 89-91, 93-99) and our stages without editing base scripts.

return function(base)
    -- Our fighters (object type 0) and the objects their frames spawn (opoint
    -- oid:, type 3 = attack/ball). IDs must not clash with the stock catalog.
    local fighters_added = {
        {id = 61, path = "mods/darthnox/darthnox.txt"},
        {id = 63, path = "mods/darthnox/mathilde.txt"},
        {id = 68, path = "mods/darthnox/cod1eh.txt"},
        -- grunts: hidden from character select like Bandit and Hunter; stage 1 uses their data for
        -- Bandit (30) and Hunter (31) themselves (stage_mode.lua SWAPS), so they stay grunts there
        {id = 72, path = "mods/darthnox/evsfan.txt", hidden = true},    -- EVS Fanboy: Bandit with the user's sprites
        {id = 73, path = "mods/darthnox/evshunt.txt", hidden = true},   -- EVS Hunter: Hunter with the user's sprites
        -- computer-only: hidden from select (stage boss / com opponent)
        {id = 74, path = "mods/darthnox/ironhide.txt", hidden = true},  -- Ironhide: Deep's data, the user's sprites, 3 specials
        {id = 76, path = "mods/darthnox/urrbot.txt", hidden = true},    -- Urrbot: Freeze's data, the user's sprites, D>A + D>J
        {id = 80, path = "mods/darthnox/dss.txt", hidden = true},       -- DSS: Jack's data, the user's sprites, double flip, DvA kicks
        {id = 81, path = "mods/darthnox/benniwr.txt", hidden = true},   -- BenniWr: Clide (YinYin Falcon) with the user's sprites
        {id = 83, path = "mods/darthnox/eisomarto.txt", hidden = true}, -- Eisomarto: Leo with the user's sprites
        {id = 88, path = "mods/darthnox/j4jc3.txt"},                    -- J4Jc3: pimp brawler over Mark's mechanics
        {id = 92, path = "mods/darthnox/kries.txt"},                    -- Kries: shadow swordsman over Rudolf's mechanics
        {id = 53, path = "mods/darthnox/godschalk.txt"},                -- Godschalk: gunman support over Henry's mechanics
    }
    local spawned = {
        {id = 62, kind = 3, path = "mods/darthnox/crescent.txt"},   -- DarthNox's crescent
        {id = 64, kind = 3, path = "mods/darthnox/m_staff.txt"},    -- Mathilde's homing staff
        {id = 65, kind = 3, path = "mods/darthnox/m_tornado.txt"},  -- Mathilde's tornado
        {id = 66, kind = 3, path = "mods/darthnox/m_pole.txt"},     -- Mathilde's extending staff (visual)
        {id = 67, kind = 3, path = "mods/darthnox/m_pole_d.txt"},   -- the same, diagonal (her DJA in the air)
        {id = 69, kind = 3, path = "mods/darthnox/c_kunai.txt"},    -- Cod1eh's kunai (D>A fan)
        {id = 70, kind = 3, path = "mods/darthnox/c_smoke.txt"},    -- Cod1eh's smoke (D^J cloud, DvJ puff)
        {id = 71, kind = 3, path = "mods/darthnox/c_rope.txt"},     -- Cod1eh's rope blade (DvA, visual)
        {id = 75, kind = 3, path = "mods/darthnox/ih_wave.txt"},    -- Ironhide's wave (D>A, two per blast)
        {id = 77, kind = 3, path = "mods/darthnox/ub_ball.txt"},    -- Urrbot's ice ball (D>A, 60% faster than Freeze's)
        {id = 78, kind = 3, path = "mods/darthnox/ub_spike.txt"},   -- Urrbot's large spike (the 4th of his D>J row)
        {id = 79, kind = 3, path = "mods/darthnox/ub_column.txt"},  -- Urrbot's icicle row (D>J: Freeze's three + the large one)
        {id = 82, kind = 3, path = "mods/darthnox/bw_ball.txt"},    -- BenniWr's ball (Clide's)
        {id = 84, kind = 1, path = "mods/darthnox/eiso_knife.txt"}, -- Eisomarto's shy knife (Leo's leo_weapon, a light weapon)
        {id = 85, kind = 3, path = "mods/darthnox/eiso_ball.txt"},  -- Eisomarto's bullets / bullet storm / double knife (Leo's leo_ball)
        {id = 86, kind = 3, path = "mods/darthnox/moon.txt"},       -- DarthNox's moon roof (DvA)
        {id = 87, kind = 3, path = "mods/darthnox/moon_shot.txt"},  -- DarthNox's crescent shot (parry + >A)
        {id = 89, kind = 1, path = "mods/darthnox/j4_hammer.txt"},  -- J4Jc3's pimp hammer (DvJ, a light weapon)
        {id = 90, kind = 3, path = "mods/darthnox/j4_bolt.txt"},    -- J4Jc3's lightning bolt (DvA)
        {id = 91, kind = 3, path = "mods/darthnox/j4_fire.txt"},    -- J4Jc3's fire breath (D>J)
        {id = 54, kind = 3, path = "mods/darthnox/g_bullet.txt"},   -- Godschalk's bullet (A)
        {id = 55, kind = 3, path = "mods/darthnox/g_dollar.txt"},   -- Godschalk's money angels (D^J, Jan's heal)
        {id = 56, kind = 3, path = "mods/darthnox/g_coin.txt"},     -- Godschalk's coin (DvJ)
        {id = 93, kind = 3, path = "mods/darthnox/k_shadow.txt"},   -- Kries's shadow (objects.lua keeps one)
        {id = 94, kind = 3, path = "mods/darthnox/k_wave.txt"},     -- Kries's Draw Cut wave (D>A)
        {id = 95, kind = 3, path = "mods/darthnox/k_burst.txt"},    -- Kries's Void Surge burst (D^A)
        {id = 96, kind = 3, path = "mods/darthnox/k_sphere.txt"},   -- Kries's Severed Space (DvA)
        {id = 97, kind = 3, path = "mods/darthnox/k_blade.txt"},    -- Kries's phantom blade (DvJ)
        {id = 98, kind = 3, path = "mods/darthnox/k_ghost.txt"},    -- Kries's afterimages
        {id = 99, kind = 3, path = "mods/darthnox/k_gust.txt"},     -- Kries's wind gust and swap flash
    }
    -- Our stages (bg ids must not clash with the stock list; see docs/STAGES.md).
    local stages_added = {
        {id = 61, path = "mods/darthnox/bg/bridge.txt"},   -- Urban Bridge (midday)
        {id = 62, path = "mods/darthnox/bg/roof.txt"},     -- Sunset Rooftop (old town, sunset)
        {id = 63, path = "mods/darthnox/bg/roofn.txt"},    -- Rooftop at Night (stage 2-5's boss arena)
        {id = 67, path = "mods/darthnox/bg/gate.txt"},     -- Fortress Gate (stage 1-1)
        {id = 68, path = "mods/darthnox/bg/yard.txt"},     -- Barracks Yard (stage 1-2)
        {id = 64, path = "mods/darthnox/bg/cells.txt"},    -- Cell Block (stage 1-3)
        {id = 65, path = "mods/darthnox/bg/barr.txt"},     -- Barracks (stage 1-4)
        {id = 66, path = "mods/darthnox/bg/hall.txt"},     -- Throne Hall (stage 1-5's boss arena)
    }
    local load, objects, backgrounds = base.load, base.objects, base.backgrounds
    local added_fighter, added_object, added_stage = false, false, false

    function base.load()
        local fighters = load()
        if not added_fighter then
            local list = base.objects().list
            for _, fighter in ipairs(fighters_added) do
                local header = assert(engine.read_resource(fighter.path):match("<bmp_begin>(.-)<bmp_end>"))
                local name = assert(header:match("name:%s*(%S+)")):gsub("_", " ")
                local portrait = assert(header:match("head:%s*(%S+)"))
                -- record = the fighter's 0-based position in the object list
                local record
                for index, entry in ipairs(list) do
                    if entry.id == fighter.id then record = index - 1; break end
                end
                assert(record, fighter.path .. " is missing from the object list")
                fighters[#fighters + 1] = {id = fighter.id, record = record, name = name,
                    portrait = portrait, path = fighter.path, hidden = fighter.hidden or false}
            end
            added_fighter = true
        end
        return fighters
    end

    function base.objects()
        local catalog = objects()
        if not added_object then
            for _, group in ipairs({fighters_added, spawned}) do
                for _, object in ipairs(group) do
                    assert(not catalog.by_id[object.id], "mod object ID " .. object.id .. " is already in use")
                    local entry = {id = object.id, kind = object.kind or 0, path = object.path}
                    catalog.list[#catalog.list + 1] = entry
                    catalog.by_id[object.id] = entry
                end
            end
            added_object = true
        end
        return catalog
    end

    -- The stock list ends with three unused templates, and a random pick skips the
    -- last two and turns the third-last into Lee On Road. Inserting before the
    -- templates keeps that rule intact and lets Random pick our stages too.
    function base.backgrounds()
        local list = backgrounds()
        if not added_stage then
            local at = #list + 1
            for index, entry in ipairs(list) do
                if entry.path:find("/template/", 1, true) then at = index; break end
            end
            for offset, stage in ipairs(stages_added) do
                table.insert(list, at + offset - 1, {id = stage.id, path = stage.path})
            end
            added_stage = true
        end
        return list
    end

    return base
end
