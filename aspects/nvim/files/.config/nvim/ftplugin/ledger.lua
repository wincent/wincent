vim.keymap.set('n', '{', ':keeppatterns ?^\\d<CR>', { buf = 0, silent = true })
vim.keymap.set('n', '}', ':keeppatterns /^\\d<CR>', { buf = 0, silent = true })
