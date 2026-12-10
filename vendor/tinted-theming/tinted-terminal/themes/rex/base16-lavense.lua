-- vim: ft=lua
-- Lavense theme for Rex
-- Scheme Author: Madeline Hashcube &lt;hashcube.dev&gt;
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

local name = "base16-lavense"
local variant = "dark"

-- This must match themes/ghostty/base16-lavense exactly. CI checks that it does.
local theme = [==[
# vim: ft=ghostty
# Lavense theme for Ghostty
# Scheme Author: Madeline Hashcube &lt;hashcube.dev&gt;
# Scheme System: base16
# Template Author: Tinted Terminal (https://github.com/tinted-theming/tinted-terminal)

# Color palette
palette = 0=#4c143e
palette = 1=#f49ab6
palette = 2=#80d16e
palette = 3=#deb250
palette = 4=#a3b7f3
palette = 5=#d0a4f0
palette = 6=#54d1bc
palette = 7=#bca3b2
palette = 8=#773764
palette = 9=#f49ab6
palette = 10=#80d16e
palette = 11=#deb250
palette = 12=#a3b7f3
palette = 13=#d0a4f0
palette = 14=#54d1bc
palette = 15=#cdc4c9
palette = 16=#f3a286
palette = 17=#ec9ad1
palette = 18=#5b1f4b
palette = 19=#6a2b58
palette = 20=#834570
palette = 21=#c4b4be

# Foreground & background colors
background = #4c143e
foreground = #bca3b2
cursor-color = #bca3b2
selection-background = #bca3b2
selection-foreground = #6a2b58
search-background = #deb250
search-foreground = #5b1f4b
search-selected-background = #f3a286
search-selected-foreground = #5b1f4b

# Set `macos-icon = custom-style` in your main configuration file to enable theming of the app icon.
#
# Set the ghost color to the lightest foreground:
macos-icon-ghost-color = #cdc4c9
# Replace the official icon's blue background with the designated bright blue color:
macos-icon-screen-color = #a3b7f3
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
