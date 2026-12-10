-- See also: after/ftplugin/mail.lua.

vim.opt_local.list = false
vim.opt_local.synmaxcol = 0

vim.keymap.set('n', 'j', 'gj', { buf = 0 })
vim.keymap.set('n', 'k', 'gk', { buf = 0 })

require('wincent.nvim.spell')()
