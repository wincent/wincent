-- Switch to plaintext mode with: `:lua require('wincent.nvim.plaintext')()`
local function plaintext()
  vim.opt_local.concealcursor = 'nc'
  vim.opt_local.listchars = 'trail:•'
  vim.opt_local.textwidth = 0
  vim.opt_local.wrap = true
  vim.opt_local.wrapmargin = 0

  require('wincent.nvim.spell')()

  -- Break undo sequences into chunks (after punctuation); see: `:h i_CTRL-G_u`
  --
  -- From:
  --
  --   https://twitter.com/vimgifs/status/913390282242232320
  --
  -- Via:
  --
  --   https://github.com/ahmedelgabri/dotfiles/blob/f2b74f6cd4d/files/.vim/plugin/mappings.vim#L27-L33
  --
  vim.keymap.set('i', '!', '!<C-g>u', { buf = 0 })
  vim.keymap.set('i', ',', ',<C-g>u', { buf = 0 })
  vim.keymap.set('i', '.', '.<C-g>u', { buf = 0 })
  vim.keymap.set('i', ':', ':<C-g>u', { buf = 0 })
  vim.keymap.set('i', ';', ';<C-g>u', { buf = 0 })
  vim.keymap.set('i', '?', '?<C-g>u', { buf = 0 })

  vim.keymap.set('n', 'j', 'gj', { buf = 0 })
  vim.keymap.set('n', 'k', 'gk', { buf = 0 })
end

return plaintext
