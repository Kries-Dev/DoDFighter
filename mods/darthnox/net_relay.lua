-- SPDX-License-Identifier: MIT
-- DoD Fighter — online play for 2 to 8 PCs through the DoD relay (tools/relay).
-- Replaces base/game/network (OpenLF2's two-PC, LF2-compatible TCP link).
--
-- Every PC, the host included, connects to the relay. The host's Start fixes the
-- player order; the 8 fighter slots are split between the PCs in that order
-- (2 PCs: 4 + 4 as in LF2; 8 PCs: one each), and each PC's key sets 1, 2, ... drive
-- its own slots. Inputs travel with a few frames of delay, so a normal internet
-- round trip doesn't stall the game: the relay merges everyone's input for a frame
-- and sends the combined frame back to all (lockstep, like the original).
--
-- Hosting opens a room on the relay and gets its code (state.code); the others join with
-- that code. One relay runs many rooms side by side.
--
-- The flow and the network screen use: create, start, close, poll (true once the
-- game starts), begin_game (host's Start), exchange, and the fields phase, host,
-- names, pending, frames, error, port, lobby, count.

local recording = require("base/game/recording")
local controls = require("base/ui/controls")
local constants = require("base/game/constants")

local network = {}
local DELAY = 3                     -- frames of input delay (~100 ms)
local CONNECT_TIMEOUT = 15000       -- ms
local INPUT_TIMEOUT = 30000         -- ms without the next frame: give up
local PACKET = 9                    -- one PC's input for one frame
-- The online server everyone uses ("1.2.3.4"). "" = none yet: the screen asks for an address.
network.server = "92.6.195.234"
network.code_length = 4
network.default_port = constants.network.default_port
network.delay = DELAY

local function u16(value) return string.char(math.floor(value / 256) % 256, value % 256) end
local function u32(value)
    return string.char(math.floor(value / 16777216) % 256, math.floor(value / 65536) % 256,
        math.floor(value / 256) % 256, value % 256)
end
local function read_u16(bytes, at) return bytes:byte(at) * 256 + bytes:byte(at + 1) end
local function read_u32(bytes, at)
    return ((bytes:byte(at) * 256 + bytes:byte(at + 1)) * 256 + bytes:byte(at + 2)) * 256 + bytes:byte(at + 3)
end
local function field(text) return u16(#text) .. text end
local function message(kind, payload) return kind .. u16(#payload) .. payload end
-- the fields of a payload from `at`; returns the list and the position after the last one read
local function read_fields(bytes, at, count)
    local out = {}
    for index = 1, count do
        if at + 1 > #bytes then return nil end
        local length = read_u16(bytes, at)
        if at + 1 + length > #bytes then return nil end
        out[index] = bytes:sub(at + 2, at + 1 + length)
        at = at + 2 + length
    end
    return out, at
end

local function failed(state, text)
    engine.network("close")
    state.phase, state.error = "failed", text
    return nil, text
end

local function send(state, bytes)
    local sent, problem = engine.network("send", bytes)
    if not sent then return failed(state, problem or "Network send failed") end
    return true
end

-- "100.64.1.2" or "100.64.1.2:12345"
function network.parse_address(text)
    local address, port = text:match("^(%d+%.%d+%.%d+%.%d+):(%d+)$")
    if not address then address = text:match("^(%d+%.%d+%.%d+%.%d+)$") end
    if not address then return nil end
    for part in address:gmatch("%d+") do
        if tonumber(part) > 255 then return nil end
    end
    port = tonumber(port or network.default_port)
    if port < 1 or port > 65535 then return nil end
    return address, port
end

function network.create(options)
    assert(type(options.network_profile) == "string" and #options.network_profile == 64, "missing network profile")
    return {phase = "idle", received = "", frames = 0, count = 0, lobby = {},
        profile = "DoD relay 2\n" .. options.network_profile .. "\n" .. tostring(options.recording_version or 0),
        port = options.network_port or network.default_port}
end

function network.close(state)
    engine.network("close")
    state.phase, state.pending, state.received = "idle", nil, ""
end

function network.start(state, host, address, code)
    network.close(state)
    state.host, state.error = host, nil
    state.code = not host and code or nil
    state.names, state.pending, state.frames, state.lobby, state.count = nil, nil, 0, {}, 0
    state.incoming, state.next_frame = {}, 0
    local ip, port = network.parse_address(address or "127.0.0.1")
    if not ip then return failed(state, "Not an address: type it like 100.64.0.1 or 100.64.0.1:12345") end
    state.port = port
    local started, problem = engine.network("join", ip, port)
    if not started then return failed(state, problem or "Cannot reach the relay") end
    state.phase = "connecting"
    state.deadline = engine.network_time() + CONNECT_TIMEOUT
    return true
end

local function hello(state)
    -- the data checksum makes a different fighter/stage file a mismatch too
    local profile = state.profile .. "\n" .. tostring(recording.data_checksum())
    local payload = field(state.host and "host" or "join") .. field(profile)
    local names = controls.current().names
    for index = 1, 4 do
        payload = payload .. field((names[index] or ""):sub(1, constants.text_limits.player_name_bytes))
    end
    payload = payload .. field(state.code or "")
    return message("H", payload)
end

-- The fighter slots of the PC at `index` (0-based) among `count`: first and last, 0-7.
function network.slots(index, count)
    local first = math.floor(index * 8 / count)
    local last = math.floor((index + 1) * 8 / count) - 1
    return first, last
end

local function on_go(state, payload)
    local count, index, delay = payload:byte(1), payload:byte(2), payload:byte(3)
    if not count or count < 1 or count > 8 or index >= count then return failed(state, "Bad start from the relay") end
    local list, at = read_fields(payload, 4, 1)
    if not list or #list[1] ~= constants.random_table_size then return failed(state, "Bad random table from the relay") end
    local names = read_fields(payload, at, count * 4)
    if not names then return failed(state, "Bad player list from the relay") end
    state.count, state.index, state.delay = count, index, delay
    state.names = {}
    for peer = 0, count - 1 do
        local first, last = network.slots(peer, count)
        for slot = first, last do
            local name = names[peer * 4 + (slot - first) + 1] or ""
            state.names[slot + 1] = name
        end
    end
    -- the same random table on every PC (the host's)
    engine.set_random_state(list[1], 0)
    engine.reset_random_sequence()
    state.first_slot, state.last_slot = network.slots(index, count)
    -- the first `delay` frames have no input yet: send them empty
    state.next_frame = 0
    for frame = 0, delay - 1 do
        local sent, problem = send(state, message("I", u32(frame) .. string.char(0, 0, 0, 0, 0, 0, 0, 0, 0)))
        if not sent then return nil, problem end
    end
    state.phase = "ready"
    return true
end

-- Reads whatever arrived; handles lobby, start and error messages; frames are kept.
local function pump(state)
    local bytes, problem = engine.network("poll")
    if not bytes then return failed(state, problem or "Network connection lost") end
    state.received = state.received .. bytes
    while #state.received >= 3 do
        local length = read_u16(state.received, 2)
        if #state.received < 3 + length then break end
        local kind = state.received:sub(1, 1)
        local payload = state.received:sub(4, 3 + length)
        state.received = state.received:sub(4 + length)
        if kind == "E" then return failed(state, payload)
        elseif kind == "C" then state.code = payload
        elseif kind == "L" then
            local count = payload:byte(1) or 0
            state.lobby = read_fields(payload, 2, count) or {}
        elseif kind == "G" then
            local ok, problem = on_go(state, payload)
            if not ok then return nil, problem end
        elseif kind == "F" then
            if #payload < 4 then return failed(state, "Bad frame from the relay") end
            state.incoming[read_u32(payload, 1)] = payload:sub(5)
        else
            return failed(state, "Unknown message from the relay")
        end
    end
    return true
end

function network.poll(state)
    if state.phase == "failed" then return nil, state.error end
    if state.phase == "idle" then return false end
    if state.phase == "connecting" then
        local status = engine.network("status")
        if status == "connected" then
            local sent, problem = send(state, hello(state))
            if not sent then return nil, problem end
            state.phase = "lobby"
        elseif engine.network_time() > state.deadline then
            return failed(state, "The server doesn't answer. Check your internet, or the address.")
        else
            -- a refused connection shows up as a failed poll
            local ok, problem = pump(state)
            if not ok then return nil, problem end
            return false
        end
    end
    local ok, problem = pump(state)
    if not ok then return nil, problem end
    return state.phase == "ready"
end

-- The host's Start (2+ players in the lobby).
function network.begin_game(state)
    if not state.host or state.phase ~= "lobby" or #state.lobby < 2 then return false end
    local table = engine.random_state()
    return send(state, message("S", field(table) .. field(string.char(DELAY))))
end

local function_letters = {"1", "2", "3", "4", "5", "6", "7", "8", "9"}

local function packet(state, input, hp)
    local bytes = {}
    local own = state.last_slot - state.first_slot + 1
    for set = 0, 3 do
        bytes[set + 1] = set < own and recording.pack_keys(input[set] or "") or 0
    end
    local low, high = 0, 0
    for key = 1, 9 do
        if input.functions:find(function_letters[key], 1, true) then
            if key <= 8 then low = low + 2 ^ (key - 1) else high = high + 1 end
        end
    end
    bytes[5], bytes[6] = low, high
    bytes[7] = (input.unlock_bits or 0) % 4
    hp = hp % 65536
    bytes[8], bytes[9] = math.floor(hp / 256), hp % 256
    return string.char(unpack(bytes))
end

local function functions_of(byte_low, byte_high)
    local text = ""
    for key = 1, 8 do
        if math.floor(byte_low / 2 ^ (key - 1)) % 2 == 1 then text = text .. key end
    end
    if byte_high % 2 == 1 then text = text .. "9" end
    return text
end

function network.exchange(state, input, hp)
    if state.phase ~= "ready" then return nil, state.error or "Network game not running" end
    local frame = state.next_frame
    if not state.pending then
        state.pending = true
        state.deadline = engine.network_time() + INPUT_TIMEOUT
        local sent, problem = send(state, message("I", u32(frame + state.delay) .. packet(state, input, hp)))
        if not sent then return nil, problem end
    end
    local ok, problem = pump(state)
    if not ok then return nil, problem end
    local data = state.incoming[frame]
    if not data then
        if engine.network_time() > state.deadline then return failed(state, "Network input timed out") end
        return nil
    end
    state.incoming[frame] = nil
    if #data ~= state.count * PACKET then return failed(state, "Bad frame size from the relay") end
    local combined = {functions = "", keys = {}, pointer_x = 0, pointer_y = 0, button = false, network = true}
    local host_functions, other_functions, unlock_bits = "", "", 0
    local hp_seen
    for peer = 0, state.count - 1 do
        local at = peer * PACKET
        local first, last = network.slots(peer, state.count)
        for slot = first, last do
            local set = slot - first
            combined[slot] = set < 4 and recording.unpack_keys(data:byte(at + set + 1)) or ""
        end
        local text = functions_of(data:byte(at + 5), data:byte(at + 6))
        if peer == 0 then host_functions = text else other_functions = other_functions .. text end
        local marks = data:byte(at + 7)
        for _, bit in ipairs({1, 2}) do
            if math.floor(marks / bit) % 2 == 1 and math.floor(unlock_bits / bit) % 2 == 0 then
                unlock_bits = unlock_bits + bit
            end
        end
        -- every PC reports the fighters' HP sum it saw when it sent this input: all equal, or the games drifted apart
        local hp_value = data:byte(at + 8) * 256 + data:byte(at + 9)
        if hp_seen and hp_value ~= hp_seen then return failed(state, "Network HP synchronization mismatch (the games drifted apart)") end
        hp_seen = hp_value
    end
    for key = 1, 9 do
        local letter = function_letters[key]
        if host_functions:find(letter, 1, true) or other_functions:find(letter, 1, true) then
            combined.functions = combined.functions .. letter
        end
    end
    -- the match tells function keys apart by two sides: the host, and everyone else
    combined.function_sources = {host_functions, other_functions}
    combined.unlock_bits = unlock_bits
    state.next_frame = frame + 1
    state.pending, state.frames = nil, state.frames + 1
    return combined
end

return network
