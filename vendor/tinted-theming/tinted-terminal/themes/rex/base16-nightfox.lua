-- vim: ft=lua
-- nightfox theme for Rex
-- Scheme Author: EdenEast (https://github.com/EdenEast)
-- Scheme System: base16
-- Template Author: Tinted Terminal (https://github.com/tinted-theming/tinted-terminal)
--
-- Imports this scheme into every Rex app running on this machine and switches
-- the app to the scheme's appearance. Run it with the Rex CLI, for example as a
-- tinty hook:
--
--     hook = "rex --autostart=false do %f"
--
-- Rex can only import theme files from the app's own machine, so apps connected
-- to the Rex server from another machine are skipped. Run tinty there too.

local name = "base16-nightfox"
local variant = "dark"

-- This must match themes/ghostty/base16-nightfox exactly. CI checks that it does.
local theme = [==[
# vim: ft=ghostty
# nightfox theme for Ghostty
# Scheme Author: EdenEast (https://github.com/EdenEast)
# Scheme System: base16
# Template Author: Tinted Terminal (https://github.com/tinted-theming/tinted-terminal)

# Color palette
palette = 0=#192330
palette = 1=#c94f6d
palette = 2=#81b29a
palette = 3=#dbc074
palette = 4=#719cd6
palette = 5=#9d79d6
palette = 6=#63cdcf
palette = 7=#cdcecf
palette = 8=#575860
palette = 9=#c94f6d
palette = 10=#81b29a
palette = 11=#dbc074
palette = 12=#719cd6
palette = 13=#9d79d6
palette = 14=#63cdcf
palette = 15=#e4e4e5
palette = 16=#f4a261
palette = 17=#d67ad2
palette = 18=#212e3f
palette = 19=#29394f
palette = 20=#71839b
palette = 21=#aeafb0

# Foreground & background colors
background = #192330
foreground = #cdcecf
cursor-color = #cdcecf
selection-background = #cdcecf
selection-foreground = #29394f
search-background = #dbc074
search-foreground = #212e3f
search-selected-background = #f4a261
search-selected-foreground = #212e3f

# Set `macos-icon = custom-style` in your main configuration file to enable theming of the app icon.
#
# Set the ghost color to the lightest foreground:
macos-icon-ghost-color = #e4e4e5
# Replace the official icon's blue background with the designated bright blue color:
macos-icon-screen-color = #719cd6
]==]

local me = assert(rex.call("server.whoami")).principal
if me.transport ~= "unix" then
    io.stderr:write("rex: not connected to a local Rex server, skipping\n")
    return
end

-- Rex names an imported theme after its file, and re-importing a name
-- replaces that theme's colors.
local home = os.getenv("HOME")
local dir = (os.getenv("XDG_CACHE_HOME") or (home .. "/.cache")) .. "/tinted-theming/rex"
rex.exec({ "mkdir", "-p", dir })
local file = dir .. "/" .. name
local out = assert(io.open(file, "w"))
out:write(theme)
out:close()

local function perform(client, action, args)
    local _, err = rex.call("client.perform", {
        client_id = client.client_id, action = action, args = args,
    })
    return err
end

-- Apps connected over the server's local socket as the same user are the
-- apps on this machine.
local list = assert(rex.call("client.list", { kinds = { "app" } }))
local failures = {}
for _, client in ipairs(list.clients or {}) do
    local peer = client.principal or {}
    local label = (client.info or {}).label or client.client_id
    if peer.transport == "unix" and peer.uid == me.uid then
        -- Rex guesses a theme's appearance from its colors when importing.
        -- Switch to the scheme's own variant in case it guessed wrong.
        local err = perform(client, "client.theme.import", { path = file })
            or perform(client, "client.appearance.switch_mode", { mode = variant })
        if err then
            table.insert(failures, label .. ": " .. tostring(err))
        end
    else
        io.stderr:write("rex: skipped " .. label .. ", which is connected from another machine or user\n")
    end
end

if #failures > 0 then
    error(table.concat(failures, "\n"))
end
