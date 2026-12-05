-- SPDX-License-Identifier: MIT
-- DoD Fighter — a way back from the title menu to the launch screen (Game Start,
-- Network Game, Controls, Options...). LF2's title has none: its Quit and Escape
-- close the whole game.
--
--   * Quit on the title menu goes back to the launch screen.
--   * Escape on the title menu goes back to the launch screen (no "Exit the game?").
--   * In a network game, Quit ends the session on both PCs (the action arrives on
--     both through the shared input) and both land on the launch screen.
--     Escape there already disconnects (base flow), unchanged.
--
-- Leaving the game is still possible from the launch screen (Exit, bottom left,
-- or Escape there).

return function(flow)
    local network = require("base/game/network")
    local controls = require("base/ui/controls")
    local title = require("base/ui/title")
    local music = require("base/game/music")
    local speed = require("base/game/speed")
    local update = flow.update

    local function to_launch(state, message)
        if state.session then
            network.close(state.session)
            state.session = nil
            -- a new session starts its menus from scratch (as the base disconnect does)
            state.characters, state.championship = nil, nil
            state.championship_options, state.battle_config = nil, nil
        end
        controls.replace_names(nil)
        state.quit_dialog = nil
        state.active = "launch"
        state.launch.page = "menu"        -- it was left on "waiting" (Game Start), which would start again
        state.launch.message = message
        state.title = title.create(state.options)
        state.wait_release = true         -- the key that brought us here must not click the launch menu
        speed.fast = false
        music.play("bgm/main.wma")
    end

    function flow.update(state, raw, context)
        local on_title = state.active == "title"
        local had_dialog = state.quit_dialog ~= nil
        local leave = false

        local proxy = {}
        for key, value in pairs(context) do proxy[key] = value end
        function proxy.action(name, ...)
            -- the title's Quit entry
            if name == "quit" and on_title and state.active == "title" and not had_dialog then
                leave = true
                return
            end
            return context.action(name, ...)
        end

        local result = update(state, raw, proxy)

        if leave then
            to_launch(state, state.session and "Network game ended" or nil)
        elseif on_title and not had_dialog and state.active == "title" and state.quit_dialog
           and state.quit_dialog.kind == "exit" then
            -- Escape on the title: back instead of the exit question
            to_launch(state, nil)
        end
        return result
    end

    return flow
end
