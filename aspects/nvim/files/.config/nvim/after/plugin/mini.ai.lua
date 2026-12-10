local has_mini, mini = pcall(require, 'mini.ai')
if has_mini then
  local config = {
    mappings = {
      -- Disable next/last prefixes so Neovim's built-in `an`/`in` (treesitter
      -- incremental selection) and `al`/`il` (buffer/line) textobjects work.
      around_next = '',
      inside_next = '',
      around_last = '',
      inside_last = '',
    },
  }

  local has_extra, extra = pcall(require, 'mini.extra')
  if has_extra then
    config.custom_textobjects = {
      i = extra.gen_ai_spec.indent(),
    }
  end

  mini.setup(config)
end
