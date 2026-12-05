-- SPDX-License-Identifier: MIT
-- DoD Fighter — the Network Game screen for the DoD relay (net_relay.lua).
-- Replaces base/ui/network.
--
--   choice  : Host a game / Join a game / Back
--   address : the relay's address (the host's PC running relay.exe: 127.0.0.1 for
--             the host itself, its Tailscale/Radmin IP for friends; or a server)
--   lobby   : who is in; the host starts once 2+ players are in
--
-- The address is remembered in the game's settings between sessions.

local transport = require("base/game/network")
local controls = require("base/ui/controls")
local font = require("base/ui/font")
local i18n = require("base/i18n/i18n")
local sounds = require("base/game/sounds")
local navigation = require("base/ui/navigation")
local constants = require("base/game/constants")
local virtual_keys = constants.virtual_keys

local screen = {}
local LEFT, WIDTH = 0xd0, 0x170        -- the panel
local ROW_H = 0x1c
local BLUE = 0x001e50

local remembered                        -- last address typed (also saved in settings)
local function load_address()
    if remembered then return remembered end
    local ok, document = pcall(engine.read_settings)
    if ok and type(document) == "table" and type(document.dod_relay) == "string" then remembered = document.dod_relay end
    return remembered
end
local function save_address(text)
    remembered = text
    pcall(function()
        local document = engine.read_settings()
        if type(document) ~= "table" then document = {} end
        document.dod_relay = text
        engine.write_settings(document)
    end)
end

-- a button row: {label, top}
local function row_target(top) return navigation.target(LEFT, top, LEFT + WIDTH, top + ROW_H - 4) end
local function inside(input, target)
    return input.pointer_x >= target.left and input.pointer_x <= target.right
        and input.pointer_y >= target.top and input.pointer_y <= target.bottom
end

local function buttons(state)
    if state.page == "choice" then
        return {{"Host a game", 0x110, "host"}, {"Join a game", 0x110 + ROW_H, "join"},
            {"Back", 0x110 + 2 * ROW_H, "back"}}
    elseif state.page == "address" then
        return {{"Connect", 0x150, "connect"}, {"Back", 0x150 + ROW_H, "back"}}
    else
        local list = {}
        local ready = state.session.host and state.session.phase == "lobby" and #state.session.lobby >= 2
        if ready then list[#list + 1] = {"Start (" .. #state.session.lobby .. " players)", 0x1a0, "start"} end
        list[#list + 1] = {"Back", 0x1a0 + ROW_H, "back"}
        return list
    end
end

function screen.create(options)
    return {session = transport.create(options), page = "choice", address = "", previous_keys = {},
        nav = navigation.create(), keyboard = false, host = false,
        background = (options.menu_seed or 0) % 13 + 1, pointer_x = 0, pointer_y = 0}
end

-- Also the command line's --host/--join (the address is the relay's).
function screen.begin(state, host, address)
    state.message, state.host = nil, host
    if address == nil or address == "" or address == "0.0.0.0" then address = "127.0.0.1" end
    state.address = address
    if transport.start(state.session, host, address) then
        state.page = "lobby"
        save_address(address)
    else
        state.message = state.session.error
        state.page = "address"
    end
end

local function open_address(state, host)
    state.host = host
    state.page = "address"
    state.address = load_address() or (host and "127.0.0.1" or "")
    state.message = nil
end

function screen.update(state, flow_input, context)
    local list = buttons(state)
    local targets = {}
    for index, button in ipairs(list) do targets[index] = row_target(button[2]) end
    local input = navigation.apply(state.nav, flow_input,
        {page = state.page .. (#list), targets = targets, autofocus = state.page == "address"})
    state.pointer_x, state.pointer_y = input.pointer_x, input.pointer_y
    local pressed
    if input.click then
        for index, button in ipairs(list) do
            if inside(input, targets[index]) then pressed = button[3] end
        end
    end
    if input.nav.cancel then pressed = "back" end

    if state.page == "address" then
        for code = 0, 255 do
            if input.keys[code] and not state.previous_keys[code] then
                if code == virtual_keys.backspace then state.address = state.address:sub(1, -2)
                else
                    local character = controls.key_character(code, false)
                    if character and character:match("^[%d.]$") and #state.address < 21 then state.address = state.address .. character end
                end
            end
        end
        for character in (input.text or ""):gmatch("[%d.:]") do
            if #state.address < 21 then state.address = state.address .. character end
        end
        if not pressed and flow_input.keys[virtual_keys.enter] and not state.previous_keys[virtual_keys.enter] then
            pressed = "connect"
        end
    elseif state.page == "lobby" then
        local ready, problem = transport.poll(state.session)
        if ready then
            context.action("network_ready")
        elseif problem then
            state.page, state.message = "address", problem
        end
    end

    if pressed == "host" then sounds.direct(state, "ok"); open_address(state, true)
    elseif pressed == "join" then sounds.direct(state, "ok"); open_address(state, false)
    elseif pressed == "connect" then
        sounds.direct(state, "ok")
        if transport.parse_address(state.address) then screen.begin(state, state.host, state.address)
        else state.message = "Type the relay's address, like 100.64.0.1" end
    elseif pressed == "start" then
        sounds.direct(state, "ok")
        transport.begin_game(state.session)
    elseif pressed == "back" then
        transport.close(state.session)
        sounds.direct(state, "cancel")
        if state.page == "choice" then context.action("launch")
        elseif state.page == "lobby" then state.page = "address"
        else state.page, state.message = "choice", nil end
    end

    state.previous_keys = flow_input.keys
    local typing = state.page == "address"
    if typing ~= state.keyboard then
        state.keyboard = typing
        context.text_input(typing)
    end
    for _, sound in ipairs(sounds.flush(state)) do context.sound(sound.resource, sound.volume, sound.pan) end
end

local function panel(context, top, height)
    context.fill(LEFT - 12, top, WIDTH + 24, height, 0, 0, 0)
end

function screen.draw(state, context)
    context.viewport(constants.screen.width, constants.screen.height, 16, 32, 108)
    context.image("pe/menu_back" .. state.background, 0, 0, true)
    context.sprite("pe/menu_clip", {0, 41, 434, 80}, 0x9b, 0x50, true)
    context.sprite("pe/menu_clip", {434, 41, 62, 68}, 0x9b + 434, 0x50, true)
    local session = state.session
    panel(context, 0xb8, 0x13c)
    local title = state.page == "choice" and "ONLINE GAME (2-8 players)"
        or state.page == "address" and (state.host and "HOST: relay address" or "JOIN: relay address")
        or (session.host and "LOBBY (you host)" or "LOBBY")
    font.gdi(context, title, LEFT, 0xc4, 0xffffff)

    if state.page == "choice" then
        font.gdi(context, "Host: run relay.exe on your PC first,", LEFT, 0xe0, 0xc0c0c0)
        font.gdi(context, "then everyone connects to it.", LEFT, 0xf2, 0xc0c0c0)
    elseif state.page == "address" then
        font.gdi(context, state.host and "Relay on this PC: 127.0.0.1" or "The host's Tailscale/Radmin IP", LEFT, 0xe0, 0xc0c0c0)
        font.gdi(context, "(port " .. transport.default_port .. " unless you add :port)", LEFT, 0xf2, 0xc0c0c0)
        context.fill(LEFT, 0x118, WIDTH, 22, 255, 255, 255)
        font.gdi(context, " " .. state.address .. "_", LEFT + 2, 0x11c, 0x000000, 0xffffff)
    else
        local phase = session.phase
        if phase == "connecting" then
            local dots = math.floor(engine.network_time() / 300) % 4
            font.gdi(context, "Connecting to " .. state.address .. string.rep(".", dots), LEFT, 0xe0, 0xc0c0c0)
        else
            font.gdi(context, "Players (" .. #session.lobby .. "/8):", LEFT, 0xe0, 0xc0c0c0)
            for index, name in ipairs(session.lobby) do
                local y = 0xf4 + (index - 1) * 0x12
                font.gdi(context, index .. ". " .. name .. (index == 1 and "  (host)" or ""), LEFT + 8, y, 0xffffff)
            end
            if not session.host then
                font.gdi(context, "Waiting for the host to start...", LEFT, 0x188, 0xc0c0c0)
            elseif #session.lobby < 2 then
                font.gdi(context, "Waiting for players to join...", LEFT, 0x188, 0xc0c0c0)
            end
        end
    end

    local pointer = {pointer_x = state.pointer_x, pointer_y = state.pointer_y}
    for _, button in ipairs(buttons(state)) do
        local target = row_target(button[2])
        local hover = inside(pointer, target)
        if hover then context.fill(target.left, target.top, WIDTH, ROW_H - 4, 180, 20, 20) end
        font.gdi(context, button[1], LEFT + 10, target.top + 3, hover and 0xffffff or 0xd0d0d0)
    end
    if state.message then font.gdi(context, i18n.clip(state.message, 94), 10, 510, 0xffffff, BLUE) end
    context.image("pe/lf2_cursor", math.min(state.pointer_x, 0x307), math.min(state.pointer_y + 2, 0x217), true)
end

function screen.describe(state)
    return "network_page=" .. state.page .. " phase=" .. state.session.phase
        .. " players=" .. #state.session.lobby .. (state.message and " error=" .. state.message or "")
end

return screen
