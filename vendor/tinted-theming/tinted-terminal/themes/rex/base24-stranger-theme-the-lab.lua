-- vim: ft=lua
-- Stranger Theme The Lab theme for Rex
-- Scheme Author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
-- Scheme System: base24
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

local name = "base24-stranger-theme-the-lab"
local variant = "dark"

-- This must match themes/ghostty/base24-stranger-theme-the-lab exactly. CI checks that it does.
local theme = [==[
# vim: ft=ghostty
# Stranger Theme The Lab theme for Ghostty
# Scheme Author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
# Scheme System: base24
# Template Author: Tinted Terminal (https://github.com/tinted-theming/tinted-terminal)

# Color palette
palette = 0=#1a1d26
palette = 1=#ff4136
palette = 2=#2ecc40
palette = 3=#ffdc00
palette = 4=#7fdbff
palette = 5=#b10dc9
palette = 6=#39cccc
palette = 7=#e0e5ec
palette = 8=#73879c
palette = 9=#ff5f54
palette = 10=#4cea5e
palette = 11=#fffa1e
palette = 12=#9df9ff
palette = 13=#cf2be7
palette = 14=#57eaea
palette = 15=#ffffff
palette = 16=#ff851b
palette = 17=#d75d00
palette = 18=#2e313a
palette = 19=#3c3f48
palette = 20=#b0b5bc
palette = 21=#ecf1f8

# Foreground & background colors
background = #1a1d26
foreground = #e0e5ec
cursor-color = #e0e5ec
selection-background = #e0e5ec
selection-foreground = #3c3f48
search-background = #ffdc00
search-foreground = #2e313a
search-selected-background = #ff851b
search-selected-foreground = #2e313a

# Set `macos-icon = custom-style` in your main configuration file to enable theming of the app icon.
#
# Set the ghost color to the lightest foreground:
macos-icon-ghost-color = #ffffff
# Replace the official icon's blue background with the designated bright blue color:
macos-icon-screen-color = #9df9ff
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
