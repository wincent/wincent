local M = {}

local default_agents = { 'pi', 'claude' }
local agents = default_agents

function M.set_agents(list)
  if type(list) == 'table' and #list > 0 then
    agents = list
  else
    agents = default_agents
  end
end

local uv = vim.uv or vim.loop

local function normalize_path(path)
  if not path or path == '' then
    return nil
  end
  local resolved = uv.fs_realpath(path) or path
  if resolved ~= '/' then
    resolved = resolved:gsub('/+$', '')
  end
  return resolved
end

local function cwd_match_score(nvim_cwd, pane_cwd)
  if not nvim_cwd or not pane_cwd then
    return 0, 0
  end
  if nvim_cwd == pane_cwd then
    return 2, #pane_cwd
  end
  if pane_cwd ~= '/' and nvim_cwd:sub(1, #pane_cwd + 1) == pane_cwd .. '/' then
    return 1, #pane_cwd
  end
  if nvim_cwd ~= '/' and pane_cwd:sub(1, #nvim_cwd + 1) == nvim_cwd .. '/' then
    return 1, #nvim_cwd
  end
  return 0, 0
end

local function candidate_is_better(a, b)
  if a.cwd_tier ~= b.cwd_tier then
    return a.cwd_tier > b.cwd_tier
  end
  if a.cwd_prefix_len ~= b.cwd_prefix_len then
    return a.cwd_prefix_len > b.cwd_prefix_len
  end
  if a.last ~= b.last then
    return a.last
  end
  return a.depth < b.depth
end

local function parse_process_table(ps_output)
  local procs = {}
  for line in ps_output:gmatch('[^\r\n]+') do
    local pid_s, ppid_s, stat, tty = line:match('^%s*(%d+)%s+(%d+)%s+(%S+)%s+(%S+)')
    if pid_s then
      procs[tonumber(pid_s)] = {
        ppid = tonumber(ppid_s),
        stat = stat,
        tty = tty,
      }
    end
  end
  return procs
end

local function is_foreground_tty(proc)
  return proc ~= nil
    and proc.tty ~= '?'
    and proc.tty ~= '??'
    and proc.tty ~= '-'
    and proc.stat:find('+', 1, true) ~= nil
end

local function find_pane_for_pid(pid, pane_pids, procs)
  local current = pid
  for depth = 0, 9 do
    local proc = procs[current]
    if not is_foreground_tty(proc) then
      return nil
    end
    if pane_pids[current] then
      return pane_pids[current], depth
    end
    local ppid = proc.ppid
    if not ppid or ppid <= 1 then
      return nil
    end
    if pane_pids[ppid] then
      return pane_pids[ppid], depth + 1
    end
    current = ppid
  end
  return nil
end

local function find_agent_pane()
  local current_pane = vim.env.TMUX_PANE
  if not current_pane then
    return nil
  end

  local pane_pids = {}
  local pane_output = vim.fn.system({
    'tmux',
    'list-panes',
    '-F',
    '#{pane_id}\t#{pane_pid}\t#{pane_last}\t#{pane_current_path}',
  })
  for line in pane_output:gmatch('[^\r\n]+') do
    local pane_id, pane_pid, pane_last, pane_cwd =
      line:match('^(%%[%d]+)\t(%d+)\t([01])\t(.*)$')
    if pane_id and pane_id ~= current_pane then
      pane_pids[tonumber(pane_pid)] = {
        id = pane_id,
        last = pane_last == '1',
        cwd = normalize_path(pane_cwd),
      }
    end
  end

  if next(pane_pids) == nil then
    return nil
  end

  local procs = parse_process_table(
    vim.fn.system({ 'ps', '-eo', 'pid=,ppid=,stat=,tty=' })
  )
  local nvim_cwd = normalize_path(vim.fn.getcwd())

  for _, agent in ipairs(agents) do
    local best = nil
    local agent_pids = vim.fn.system({ 'pgrep', '-x', agent })
    for pid_str in agent_pids:gmatch('%d+') do
      local pane, depth = find_pane_for_pid(tonumber(pid_str), pane_pids, procs)
      if pane then
        local cwd_tier, cwd_prefix_len = cwd_match_score(nvim_cwd, pane.cwd)
        local candidate = {
          id = pane.id,
          cwd_tier = cwd_tier,
          cwd_prefix_len = cwd_prefix_len,
          last = pane.last,
          depth = depth,
        }
        if not best or candidate_is_better(candidate, best) then
          best = candidate
        end
      end
    end
    if best then
      return best.id
    end
  end

  return nil
end

function M.get_pane()
  return find_agent_pane()
end

function M.prompt(opts)
  local file = vim.fn.expand('%:.')
  local line_start, line_end

  if opts.range == 2 then
    line_start = opts.line1
    line_end = opts.line2
  else
    line_start = vim.fn.line('.')
    line_end = line_start
  end

  local context = {
    file = file,
    line_start = line_start,
    line_end = line_end,
  }

  local visual_mode = opts.range == 2 and vim.fn.visualmode() or nil

  if visual_mode == 'v' then
    local start_col = vim.fn.getpos("'<")[3]
    local end_col = vim.fn.getpos("'>")[3]
    local lines = vim.api.nvim_buf_get_lines(0, line_start - 1, line_end, false)
    if #lines == 1 then
      lines[1] = lines[1]:sub(start_col, end_col)
    else
      lines[1] = lines[1]:sub(start_col)
      lines[#lines] = lines[#lines]:sub(1, end_col)
    end
    context.lines = lines
    context.col_start = start_col
    context.col_end = end_col
  elseif visual_mode == '\22' then
    local start_col = vim.fn.getpos("'<")[3]
    local end_col = vim.fn.getpos("'>")[3]
    local lines = vim.api.nvim_buf_get_lines(0, line_start - 1, line_end, false)
    for i, line in ipairs(lines) do
      lines[i] = line:sub(start_col, end_col)
    end
    context.lines = lines
    context.col_start = start_col
    context.col_end = end_col
  end

  M.open(context)
end

function M.open(context)
  local parent_win = vim.api.nvim_get_current_win()

  local height = 8
  local editor_width = vim.o.columns
  local min_width = math.min(math.max(80, math.floor(editor_width * 0.6)), editor_width - 2)
  local cursor_col = vim.fn.screencol() - 1

  local width, float_col
  local space_right = editor_width - cursor_col - 2
  if space_right >= min_width then
    width = space_right
    float_col = cursor_col
  else
    width = min_width
    float_col = math.max(0, editor_width - width - 2)
  end

  local screen_pos = vim.fn.screenpos(0, context.line_end, 1)
  local float_row
  if screen_pos.row == 0 then
    float_row = math.floor((vim.o.lines - height) / 2)
  else
    float_row = screen_pos.row
    if float_row + height + 2 > vim.o.lines then
      local start_pos = vim.fn.screenpos(0, context.line_start, 1)
      float_row = (start_pos.row > 0 and start_pos.row or screen_pos.row) - height - 2
      if float_row < 0 then
        float_row = 0
      end
    end
  end

  local buf = vim.api.nvim_create_buf(false, true)

  local title
  if context.line_start == context.line_end then
    title = string.format(' %s:%d ', context.file, context.line_start)
  else
    title = string.format(' %s:%d-%d ', context.file, context.line_start, context.line_end)
  end

  local _win = vim.api.nvim_open_win(buf, true, {
    relative = 'editor',
    width = width,
    height = height,
    row = float_row,
    col = float_col,
    style = 'minimal',
    border = 'rounded',
    title = title,
    title_pos = 'center',
  })

  vim.api.nvim_set_option_value('buftype', 'acwrite', { buf = buf })
  vim.api.nvim_set_option_value('bufhidden', 'wipe', { buf = buf })
  vim.api.nvim_set_option_value('filetype', 'markdown', { buf = buf })
  vim.api.nvim_buf_set_name(buf, 'shannon://prompt')

  vim.cmd('startinsert')

  local autocmd_buf_key = vim.fn.has('nvim-0.13') == 1 and 'buf' or 'buffer'
  local keymap_buf_key = vim.fn.has('nvim-0.12') == 1 and 'buf' or 'buffer'

  vim.api.nvim_create_autocmd('BufWriteCmd', {
    [autocmd_buf_key] = buf,
    callback = function()
      local lines = vim.api.nvim_buf_get_lines(buf, 0, -1, false)
      local text = table.concat(lines, '\n')
      if vim.trim(text) ~= '' then
        M.send(context, text)
      end
      vim.api.nvim_set_option_value('modified', false, { buf = buf })
    end,
  })

  vim.keymap.set({ 'n', 'i' }, '<C-y>', function()
    local view = vim.api.nvim_win_call(parent_win, function()
      return vim.fn.winsaveview()
    end)
    if view.topline > 1 then
      view.topline = view.topline - 1
      vim.api.nvim_win_call(parent_win, function()
        vim.fn.winrestview(view)
      end)
    end
  end, { [keymap_buf_key] = buf })

  vim.keymap.set({ 'n', 'i' }, '<C-e>', function()
    local view = vim.api.nvim_win_call(parent_win, function()
      return vim.fn.winsaveview()
    end)
    view.topline = view.topline + 1
    vim.api.nvim_win_call(parent_win, function()
      vim.fn.winrestview(view)
    end)
  end, { [keymap_buf_key] = buf })
end

function M.send(context, text)
  local location
  if context.col_start and context.col_end then
    if context.line_start == context.line_end then
      location = string.format(
        '%s:%d:%d-%d',
        context.file, context.line_start, context.col_start, context.col_end
      )
    else
      location = string.format(
        '%s:%d:%d-%d:%d',
        context.file, context.line_start, context.col_start, context.line_end, context.col_end
      )
    end
  elseif context.line_start == context.line_end then
    location = string.format('%s:%d', context.file, context.line_start)
  else
    location = string.format('%s:%d-%d', context.file, context.line_start, context.line_end)
  end

  local context_line
  if context.lines then
    local snippet = table.concat(context.lines, '\n')
    context_line = string.format('Context: %s: %s', location, snippet)
  else
    context_line = string.format('Context: %s', location)
  end

  local servername = vim.v.servername
  local footer = string.format('(Shannon prompt via Neovim server %s)', servername)

  local prompt
  if text:match('^/btw') then
    prompt = string.format('%s\n\n%s\n\n%s', text, context_line, footer)
  else
    prompt = string.format('%s\n\n%s\n\n%s', context_line, text, footer)
  end

  local tmpfile = os.tmpname()
  local f = io.open(tmpfile, 'w')
  if not f then
    vim.api.nvim_err_writeln('shannon: failed to open temp file')
    return
  end
  f:write(prompt)
  f:close()

  local pane = M.get_pane()
  if not pane then
    vim.api.nvim_err_writeln(
      'shannon: no agent session (' .. table.concat(agents, ', ')
        .. ') found in tmux (prompt saved to ' .. tmpfile .. ')'
    )
    return
  end
  -- Use a unique, named buffer so concurrent Shannon invocations can't race
  -- on tmux's anonymous-buffer stack (paste-buffer without -b always targets
  -- the most-recently-created buffer, not the one we just loaded).
  local buffer_name = string.format('shannon-%d-%d', vim.fn.getpid(), vim.uv.hrtime())
  vim.fn.system({ 'tmux', 'load-buffer', '-b', buffer_name, tmpfile })
  -- Use bracketed paste (-p) so agent TUIs (pi, claude) treat embedded
  -- newlines as literal newlines (like Shift+Enter) instead of submitting
  -- on the first LF. -r disables tmux's default LF->CR replacement so real
  -- newlines reach the application. -d deletes our named buffer afterwards
  -- so we don't leak onto the stack and eventually evict the user's own
  -- buffers when buffer-limit (default 50) is hit. The trailing send-keys
  -- Enter is sent outside the bracketed paste and triggers the actual submit.
  vim.fn.system({ 'tmux', 'paste-buffer', '-d', '-p', '-r', '-b', buffer_name, '-t', pane })
  vim.fn.system({ 'tmux', 'send-keys', '-t', pane, 'Enter' })
  os.remove(tmpfile)
end

return M
