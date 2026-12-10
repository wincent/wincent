local undotree = {
  custom_map = function()
    -- Normally j, k just move and J, K actually revert;
    -- let's make j, k revert too.
    vim.keymap.set('n', 'j', '<Plug>UndotreePreviousState', { buf = 0 })
    vim.keymap.set('n', 'k', '<Plug>UndotreeNextState', { buf = 0 })

    -- Equivalent to `g:gundo_close_on_revert=1`:
    vim.keymap.set('n', '<Return>', '<Plug>UndotreeClose', { buf = 0 })
  end,
}

return undotree
