-- vim: ft=lua
-- dayfox theme for Rex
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

local name = "base16-dayfox"
local variant = "light"

-- This must match themes/ghostty/base16-dayfox exactly. CI checks that it does.
local theme = [==[
# vim: ft=ghostty
# dayfox theme for Ghostty
# Scheme Author: EdenEast (https://github.com/EdenEast)
# Scheme System: base16
# Template Author: Tinted Terminal (https://github.com/tinted-theming/tinted-terminal)

# Color palette
palette = 0=#f6f2ee
palette = 1=#a5222f
palette = 2=#396847
palette = 3=#ac5402
palette = 4=#2848a9
palette = 5=#6e33ce
palette = 6=#287980
palette = 7=#3d2b5a
palette = 8=#534c45
palette = 9=#a5222f
palette = 10=#396847
palette = 11=#ac5402
palette = 12=#2848a9
palette = 13=#6e33ce
palette = 14=#287980
palette = 15=#f4ece6
palette = 16=#955f61
palette = 17=#a440b5
palette = 18=#dbd1dd
palette = 19=#d3c7bb
palette = 20=#824d5b
palette = 21=#643f61

# Foreground & background colors
background = #f6f2ee
foreground = #3d2b5a
cursor-color = #3d2b5a
selection-background = #3d2b5a
selection-foreground = #d3c7bb
search-background = #ac5402
search-foreground = #f4ece6
search-selected-background = #955f61
search-selected-foreground = #f4ece6

# Set `macos-icon = custom-style` in your main configuration file to enable theming of the app icon.
#
# Set the ghost color to the lightest foreground:
macos-icon-ghost-color = #f4ece6
# Replace the official icon's blue background with the designated bright blue color:
macos-icon-screen-color = #2848a9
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
