-- vim: ft=lua
-- Stranger Theme Dimension X theme for Rex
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

local name = "base24-stranger-theme-dimension-x"
local variant = "dark"

-- This must match themes/ghostty/base24-stranger-theme-dimension-x exactly. CI checks that it does.
local theme = [==[
# vim: ft=ghostty
# Stranger Theme Dimension X theme for Ghostty
# Scheme Author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
# Scheme System: base24
# Template Author: Tinted Terminal (https://github.com/tinted-theming/tinted-terminal)

# Color palette
palette = 0=#1e1a1a
palette = 1=#ff6b6b
palette = 2=#8fae7e
palette = 3=#d19a66
palette = 4=#c678dd
palette = 5=#ff55aa
palette = 6=#7fb5b0
palette = 7=#e8d5d5
palette = 8=#9a7c7c
palette = 9=#ff8989
palette = 10=#adcc9c
palette = 11=#efb884
palette = 12=#e496fb
palette = 13=#ff73c8
palette = 14=#9dd3ce
palette = 15=#ffffff
palette = 16=#ff6b6b
palette = 17=#d74343
palette = 18=#322e2e
palette = 19=#523535
palette = 20=#b8a5a5
palette = 21=#f4e1e1

# Foreground & background colors
background = #1e1a1a
foreground = #e8d5d5
cursor-color = #e8d5d5
selection-background = #e8d5d5
selection-foreground = #523535
search-background = #d19a66
search-foreground = #322e2e
search-selected-background = #ff6b6b
search-selected-foreground = #322e2e

# Set `macos-icon = custom-style` in your main configuration file to enable theming of the app icon.
#
# Set the ghost color to the lightest foreground:
macos-icon-ghost-color = #ffffff
# Replace the official icon's blue background with the designated bright blue color:
macos-icon-screen-color = #e496fb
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
