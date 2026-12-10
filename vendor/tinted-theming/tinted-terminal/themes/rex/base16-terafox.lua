-- vim: ft=lua
-- terafox theme for Rex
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

local name = "base16-terafox"
local variant = "dark"

-- This must match themes/ghostty/base16-terafox exactly. CI checks that it does.
local theme = [==[
# vim: ft=ghostty
# terafox theme for Ghostty
# Scheme Author: EdenEast (https://github.com/EdenEast)
# Scheme System: base16
# Template Author: Tinted Terminal (https://github.com/tinted-theming/tinted-terminal)

# Color palette
palette = 0=#152528
palette = 1=#e85c51
palette = 2=#7aa4a1
palette = 3=#fda47f
palette = 4=#5a93aa
palette = 5=#ad5c7c
palette = 6=#a1cdd8
palette = 7=#e6eaea
palette = 8=#4e5157
palette = 9=#e85c51
palette = 10=#7aa4a1
palette = 11=#fda47f
palette = 12=#5a93aa
palette = 13=#ad5c7c
palette = 14=#a1cdd8
palette = 15=#eeeeee
palette = 16=#ff8349
palette = 17=#cb7985
palette = 18=#1d3337
palette = 19=#254147
palette = 20=#587b7b
palette = 21=#cbd9d8

# Foreground & background colors
background = #152528
foreground = #e6eaea
cursor-color = #e6eaea
selection-background = #e6eaea
selection-foreground = #254147
search-background = #fda47f
search-foreground = #1d3337
search-selected-background = #ff8349
search-selected-foreground = #1d3337

# Set `macos-icon = custom-style` in your main configuration file to enable theming of the app icon.
#
# Set the ghost color to the lightest foreground:
macos-icon-ghost-color = #eeeeee
# Replace the official icon's blue background with the designated bright blue color:
macos-icon-screen-color = #5a93aa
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
