-- SPDX-License-Identifier: MIT
-- DoD Fighter — the Network Game screen for the DoD relay (net_relay.lua).
-- Replaces base/ui/network.
--
--   choice  : Host a game / Join a game / Other server / Back
--   code    : the room code of the game to join
--   address : another relay's address (empty = back to the online server)
--   lobby   : the room code and who is in; the host starts once 2+ players are in
--
-- Another server's address is remembered in the game's settings (dod_server).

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
local GREY, WHITE, YELLOW = 0xc0c0c0, 0xffffff, 0xffe060

local other                             -- the address of another server, "" when none
local function load_other()
    if other then return other end
    local ok, document = pcall(engine.read_settings)
    other = ok and type(document) == "table" and type(document.dod_server) == "string" and document.dod_server or ""
    return other
end
local function save_other(text)
    other = text
    pcall(function()
        local document = engine.read_settings()
        if type(document) ~= "table" then document = {} end
        document.dod_server = text
        engine.write_settings(document)
    end)
end
local function server(state)
    if state.address and state.address ~= "" then return state.address end
    return transport.server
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
            {"Other server", 0x110 + 2 * ROW_H, "other"}, {"Back", 0x110 + 3 * ROW_H, "back"}}
    elseif state.page == "code" then
        return {{"Join", 0x150, "connect"}, {"Back", 0x150 + ROW_H, "back"}}
    elseif state.page == "address" then
        return {{"Save", 0x150, "save"}, {"Back", 0x150 + ROW_H, "back"}}
    else
        local list = {}
        local ready = state.session.host and state.session.phase == "lobby" and #state.session.lobby >= 2
        if ready then list[#list + 1] = {"Start (" .. #state.session.lobby .. " players)", 0x1a0, "start"} end
        list[#list + 1] = {"Back", 0x1a0 + ROW_H, "back"}
        return list
    end
end

function screen.create(options)
    return {session = transport.create(options), page = "choice", address = load_other(), field = "", code = "",
        previous_keys = {}, nav = navigation.create(), keyboard = false, host = false,
        background = (options.menu_seed or 0) % 13 + 1, pointer_x = 0, pointer_y = 0}
end

local function open_address(state, message)
    state.page, state.field, state.message = "address", state.address, message
end

local function connect(state, host, code)
    state.message, state.host = nil, host
    if server(state) == "" then
        open_address(state, "There is no online server yet: type a relay's address first")
        return
    end
    if transport.start(state.session, host, server(state), code) then state.page = "lobby"
    else state.page, state.message = "choice", state.session.error end
end

-- Also the command line's --host/--join (the address is a relay's; joining asks for the code).
function screen.begin(state, host, address)
    if address and address ~= "" and address ~= "0.0.0.0" then state.address = address end
    if host then connect(state, true)
    else state.host, state.page, state.message = false, "code", nil end
end

-- Letters and digits typed this frame, as physical keys or as text (soft keyboards).
local function typed(state, input, pattern, text, limit)
    local function add(character)
        if character and #character == 1 and character:match(pattern) and #text < limit then text = text .. character:upper() end
    end
    for code = 0, 255 do
        if input.keys[code] and not state.previous_keys[code] then
            if code == virtual_keys.backspace then text = text:sub(1, -2)
            else add(controls.key_character(code, false)) end
        end
    end
    for character in (input.text or ""):gmatch(".") do add(character) end
    return text
end

function screen.update(state, flow_input, context)
    local list = buttons(state)
    local targets = {}
    for index, button in ipairs(list) do targets[index] = row_target(button[2]) end
    local typing = state.page == "address" or state.page == "code"
    local input = navigation.apply(state.nav, flow_input,
        {page = state.page .. (#list), targets = targets, autofocus = typing})
    state.pointer_x, state.pointer_y = input.pointer_x, input.pointer_y
    local pressed
    if input.click then
        for index, button in ipairs(list) do
            if inside(input, targets[index]) then pressed = button[3] end
        end
    end
    if input.nav.cancel then pressed = "back" end

    if typing then
        if state.page == "code" then state.code = typed(state, input, "^%w$", state.code, transport.code_length)
        else state.field = typed(state, input, "^[%d.:]$", state.field, 21) end
        if not pressed and flow_input.keys[virtual_keys.enter] and not state.previous_keys[virtual_keys.enter] then
            pressed = list[1][3]
        end
    elseif state.page == "lobby" then
        local ready, problem = transport.poll(state.session)
        if ready then
            context.action("network_ready")
        elseif problem then
            state.page, state.message = state.host and "choice" or "code", problem
            pressed = nil
        end
    end

    if pressed == "host" then sounds.direct(state, "ok"); connect(state, true)
    elseif pressed == "join" then
        sounds.direct(state, "ok")
        state.host, state.page, state.code, state.message = false, "code", "", nil
    elseif pressed == "other" then sounds.direct(state, "ok"); open_address(state, nil)
    elseif pressed == "connect" then
        sounds.direct(state, "ok")
        if #state.code == transport.code_length then connect(state, false, state.code)
        else state.message = "Type the " .. transport.code_length .. "-character code your host sees" end
    elseif pressed == "save" then
        sounds.direct(state, "ok")
        if state.field == "" or transport.parse_address(state.field) then
            state.address = state.field
            save_other(state.field)
            state.page, state.message = "choice", nil
        else state.message = "Not an address: type it like 100.64.0.1 or 100.64.0.1:12345" end
    elseif pressed == "start" then
        sounds.direct(state, "ok")
        transport.begin_game(state.session)
    elseif pressed == "back" then
        transport.close(state.session)
        sounds.direct(state, "cancel")
        if state.page == "choice" then context.action("launch")
        else state.page, state.message = "choice", nil end
    end

    state.previous_keys = flow_input.keys
    typing = state.page == "address" or state.page == "code"
    if typing ~= state.keyboard then
        state.keyboard = typing
        context.text_input(typing)
    end
    for _, sound in ipairs(sounds.flush(state)) do context.sound(sound.resource, sound.volume, sound.pan) end
end

local function panel(context, top, height)
    context.fill(LEFT - 12, top, WIDTH + 24, height, 0, 0, 0)
end

local titles = {choice = "ONLINE GAME (2-8 players)", code = "JOIN A GAME", address = "OTHER SERVER"}

local function field(context, text)
    context.fill(LEFT, 0x118, WIDTH, 22, 255, 255, 255)
    font.gdi(context, " " .. text .. "_", LEFT + 2, 0x11c, 0x000000, 0xffffff)
end

function screen.draw(state, context)
    context.viewport(constants.screen.width, constants.screen.height, 16, 32, 108)
    context.image("pe/menu_back" .. state.background, 0, 0, true)
    context.sprite("pe/menu_clip", {0, 41, 434, 80}, 0x9b, 0x50, true)
    context.sprite("pe/menu_clip", {434, 41, 62, 68}, 0x9b + 434, 0x50, true)
    local session = state.session
    panel(context, 0xb8, 0x13c)
    font.gdi(context, titles[state.page] or (session.host and "LOBBY (you host)" or "LOBBY"), LEFT, 0xc4, WHITE)

    if state.page == "choice" then
        font.gdi(context, "Host: you get a code to give your friends.", LEFT, 0xe0, GREY)
        font.gdi(context, state.address ~= "" and "Server: " .. state.address or "Join: type your host's code.", LEFT, 0xf2, GREY)
    elseif state.page == "code" then
        font.gdi(context, "Type the code your host sees:", LEFT, 0xe0, GREY)
        field(context, state.code)
    elseif state.page == "address" then
        font.gdi(context, "Only if you run your own relay: its address.", LEFT, 0xe0, GREY)
        font.gdi(context, "Leave empty for the normal online server.", LEFT, 0xf2, GREY)
        field(context, state.field)
    elseif session.phase == "connecting" or not session.code or #session.lobby == 0 then
        local dots = math.floor(engine.network_time() / 300) % 4
        font.gdi(context, "Connecting" .. string.rep(".", dots), LEFT, 0xe0, GREY)
    else
        font.gdi(context, "Room code:  " .. session.code, LEFT, 0xdc, YELLOW)
        font.gdi(context, "Players (" .. #session.lobby .. "/8):", LEFT, 0xf0, GREY)
        for index, name in ipairs(session.lobby) do
            font.gdi(context, index .. ". " .. name .. (index == 1 and "  (host)" or ""), LEFT + 8,
                0x102 + (index - 1) * 0x11, WHITE)
        end
        if not session.host then
            font.gdi(context, "Waiting for the host to start...", LEFT, 0x18c, GREY)
        elseif #session.lobby < 2 then
            font.gdi(context, "Give your friends the code. Waiting...", LEFT, 0x18c, GREY)
        end
    end

    local pointer = {pointer_x = state.pointer_x, pointer_y = state.pointer_y}
    for _, button in ipairs(buttons(state)) do
        local target = row_target(button[2])
        local hover = inside(pointer, target)
        if hover then context.fill(target.left, target.top, WIDTH, ROW_H - 4, 180, 20, 20) end
        font.gdi(context, button[1], LEFT + 10, target.top + 3, hover and WHITE or 0xd0d0d0)
    end
    if state.message then font.gdi(context, i18n.clip(state.message, 94), 10, 510, WHITE, BLUE) end
    context.image("pe/lf2_cursor", math.min(state.pointer_x, 0x307), math.min(state.pointer_y + 2, 0x217), true)
end

function screen.describe(state)
    return "network_page=" .. state.page .. " phase=" .. state.session.phase
        .. " players=" .. #state.session.lobby .. (state.message and " error=" .. state.message or "")
end

return screen
