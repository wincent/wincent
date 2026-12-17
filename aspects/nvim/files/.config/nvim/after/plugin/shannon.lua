local has_shannon, shannon = pcall(require, 'wincent.shannon')
if has_shannon then
  shannon.setup({ agents = { 'pi' } })
end
