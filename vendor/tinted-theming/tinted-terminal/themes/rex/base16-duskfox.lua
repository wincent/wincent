-- vim: ft=lua
-- duskfox theme for Rex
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

local name = "base16-duskfox"
local variant = "dark"

-- This must match themes/ghostty/base16-duskfox exactly. CI checks that it does.
local theme = [==[
# vim: ft=ghostty
# duskfox theme for Ghostty
# Scheme Author: EdenEast (https://github.com/EdenEast)
# Scheme System: base16
# Template Author: Tinted Terminal (https://github.com/tinted-theming/tinted-terminal)

# Color palette
palette = 0=#232136
palette = 1=#eb6f92
palette = 2=#a3be8c
palette = 3=#f6c177
palette = 4=#569fba
palette = 5=#c4a7e7
palette = 6=#9ccfd8
palette = 7=#e0def4
palette = 8=#47407d
palette = 9=#eb6f92
palette = 10=#a3be8c
palette = 11=#f6c177
palette = 12=#569fba
palette = 13=#c4a7e7
palette = 14=#9ccfd8
palette = 15=#e2e0f7
palette = 16=#ea9a97
palette = 17=#eb98c3
palette = 18=#2d2a45
palette = 19=#373354
palette = 20=#6e6a86
palette = 21=#cdcbe0

# Foreground & background colors
background = #232136
foreground = #e0def4
cursor-color = #e0def4
selection-background = #e0def4
selection-foreground = #373354
search-background = #f6c177
search-foreground = #2d2a45
search-selected-background = #ea9a97
search-selected-foreground = #2d2a45

# Set `macos-icon = custom-style` in your main configuration file to enable theming of the app icon.
#
# Set the ghost color to the lightest foreground:
macos-icon-ghost-color = #e2e0f7
# Replace the official icon's blue background with the designated bright blue color:
macos-icon-screen-color = #569fba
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
