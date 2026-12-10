-- vim: ft=lua
-- Stranger Theme Starcourt theme for Rex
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

local name = "base24-stranger-theme-starcourt"
local variant = "dark"

-- This must match themes/ghostty/base24-stranger-theme-starcourt exactly. CI checks that it does.
local theme = [==[
# vim: ft=ghostty
# Stranger Theme Starcourt theme for Ghostty
# Scheme Author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
# Scheme System: base24
# Template Author: Tinted Terminal (https://github.com/tinted-theming/tinted-terminal)

# Color palette
palette = 0=#1a1a2e
palette = 1=#ff6b6b
palette = 2=#00fa9a
palette = 3=#ffd700
palette = 4=#ba55d3
palette = 5=#ff1493
palette = 6=#00ced1
palette = 7=#eaeaea
palette = 8=#8c77c3
palette = 9=#ff8989
palette = 10=#1effb8
palette = 11=#fff51e
palette = 12=#d873f1
palette = 13=#ff32b1
palette = 14=#1eecef
palette = 15=#ffffff
palette = 16=#ffb347
palette = 17=#d78b1f
palette = 18=#2e2e42
palette = 19=#3d3d66
palette = 20=#bababa
palette = 21=#f6f6f6

# Foreground & background colors
background = #1a1a2e
foreground = #eaeaea
cursor-color = #eaeaea
selection-background = #eaeaea
selection-foreground = #3d3d66
search-background = #ffd700
search-foreground = #2e2e42
search-selected-background = #ffb347
search-selected-foreground = #2e2e42

# Set `macos-icon = custom-style` in your main configuration file to enable theming of the app icon.
#
# Set the ghost color to the lightest foreground:
macos-icon-ghost-color = #ffffff
# Replace the official icon's blue background with the designated bright blue color:
macos-icon-screen-color = #d873f1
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
