-- vim: ft=lua
-- Penumbra Dark theme for Rex
-- Scheme Author: Neal McKee (https://github.com/nealmckee/penumbra)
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

local name = "base16-penumbra-dark"
local variant = "dark"

-- This must match themes/ghostty/base16-penumbra-dark exactly. CI checks that it does.
local theme = [==[
# vim: ft=ghostty
# Penumbra Dark theme for Ghostty
# Scheme Author: Neal McKee (https://github.com/nealmckee/penumbra)
# Scheme System: base16
# Template Author: Tinted Terminal (https://github.com/tinted-theming/tinted-terminal)

# Color palette
palette = 0=#2c2e31
palette = 1=#ba616a
palette = 2=#4f9158
palette = 3=#948a1d
palette = 4=#0081b4
palette = 5=#7176ae
palette = 6=#008986
palette = 7=#8b8b8b
palette = 8=#5e6063
palette = 9=#ba616a
palette = 10=#4f9158
palette = 11=#948a1d
palette = 12=#0081b4
palette = 13=#7176ae
palette = 14=#008986
palette = 15=#efe8dd
palette = 16=#b3763e
palette = 17=#9c67a1
palette = 18=#383a3d
palette = 19=#484a4d
palette = 20=#777879
palette = 21=#b4b1ad

# Foreground & background colors
background = #2c2e31
foreground = #8b8b8b
cursor-color = #8b8b8b
selection-background = #8b8b8b
selection-foreground = #484a4d
search-background = #948a1d
search-foreground = #383a3d
search-selected-background = #b3763e
search-selected-foreground = #383a3d

# Set `macos-icon = custom-style` in your main configuration file to enable theming of the app icon.
#
# Set the ghost color to the lightest foreground:
macos-icon-ghost-color = #efe8dd
# Replace the official icon's blue background with the designated bright blue color:
macos-icon-screen-color = #0081b4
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
