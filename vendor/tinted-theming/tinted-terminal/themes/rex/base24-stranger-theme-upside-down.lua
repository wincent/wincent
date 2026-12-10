-- vim: ft=lua
-- Stranger Theme Upside Down theme for Rex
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

local name = "base24-stranger-theme-upside-down"
local variant = "dark"

-- This must match themes/ghostty/base24-stranger-theme-upside-down exactly. CI checks that it does.
local theme = [==[
# vim: ft=ghostty
# Stranger Theme Upside Down theme for Ghostty
# Scheme Author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
# Scheme System: base24
# Template Author: Tinted Terminal (https://github.com/tinted-theming/tinted-terminal)

# Color palette
palette = 0=#0d1117
palette = 1=#e06c75
palette = 2=#98c379
palette = 3=#e5c07b
palette = 4=#61afef
palette = 5=#c678dd
palette = 6=#56b6c2
palette = 7=#f8f8f2
palette = 8=#7a8495
palette = 9=#fe8a93
palette = 10=#b6e197
palette = 11=#ffde99
palette = 12=#7fcdff
palette = 13=#e496fb
palette = 14=#74d4e0
palette = 15=#ffffff
palette = 16=#d19a66
palette = 17=#a9723e
palette = 18=#21252b
palette = 19=#2a3c4a
palette = 20=#c8c8c2
palette = 21=#fffffe

# Foreground & background colors
background = #0d1117
foreground = #f8f8f2
cursor-color = #f8f8f2
selection-background = #f8f8f2
selection-foreground = #2a3c4a
search-background = #e5c07b
search-foreground = #21252b
search-selected-background = #d19a66
search-selected-foreground = #21252b

# Set `macos-icon = custom-style` in your main configuration file to enable theming of the app icon.
#
# Set the ghost color to the lightest foreground:
macos-icon-ghost-color = #ffffff
# Replace the official icon's blue background with the designated bright blue color:
macos-icon-screen-color = #7fcdff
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
