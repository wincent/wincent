-- vim: ft=lua
-- Stranger Theme Tigers theme for Rex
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

local name = "base24-stranger-theme-tigers"
local variant = "dark"

-- This must match themes/ghostty/base24-stranger-theme-tigers exactly. CI checks that it does.
local theme = [==[
# vim: ft=ghostty
# Stranger Theme Tigers theme for Ghostty
# Scheme Author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
# Scheme System: base24
# Template Author: Tinted Terminal (https://github.com/tinted-theming/tinted-terminal)

# Color palette
palette = 0=#181e18
palette = 1=#cc6666
palette = 2=#b5bd68
palette = 3=#f0c674
palette = 4=#81a2be
palette = 5=#b294bb
palette = 6=#8abeb7
palette = 7=#f5f5f5
palette = 8=#758975
palette = 9=#ea8484
palette = 10=#d3db86
palette = 11=#ffe492
palette = 12=#9fc0dc
palette = 13=#d0b2d9
palette = 14=#a8dcd5
palette = 15=#ffffff
palette = 16=#de935f
palette = 17=#b66b37
palette = 18=#2c322c
palette = 19=#38463a
palette = 20=#c5c5c5
palette = 21=#ffffff

# Foreground & background colors
background = #181e18
foreground = #f5f5f5
cursor-color = #f5f5f5
selection-background = #f5f5f5
selection-foreground = #38463a
search-background = #f0c674
search-foreground = #2c322c
search-selected-background = #de935f
search-selected-foreground = #2c322c

# Set `macos-icon = custom-style` in your main configuration file to enable theming of the app icon.
#
# Set the ghost color to the lightest foreground:
macos-icon-ghost-color = #ffffff
# Replace the official icon's blue background with the designated bright blue color:
macos-icon-screen-color = #9fc0dc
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
