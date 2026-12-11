-- Reinstall all configured parsers and queries (like `:TSInstall! [lang]`).
--
-- Run with: `:lua require('wincent.treesitter.install')()`
--
-- Pass `{force = false}` to skip languages already marked as installed.
-- Pass `{wait = true}` to block until installation finishes.
--
local function install(opts)
  opts = opts or {}
  local parsers = require('wincent.treesitter.config').get().parsers
  local task = require('nvim-treesitter').install(parsers, { force = opts.force ~= false })
  if opts.wait then
    task:wait()
  end
end

return install
