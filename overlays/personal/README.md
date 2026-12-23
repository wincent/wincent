# Personal overlay

Public [Fig](https://github.com/wincent/fig) sub-overlay for personal machines.

In a sense, everything in this repo is "personal" to me (because these are my dotfiles), but having this overlay makes it easy for me to separate out settings that I _only_ want to apply to my non-work machines (Fig merges the overlays together, based on the machine-specific overlays list in `~/.config/fig/config.json`). As described in the main [README](../../README.md), the overlays get applied in this order:

- On personal machines:
  - `~/code/wincent`: My public dotfiles, used everywhere.
  - `~/code/wincent-private`: Private stuff which can't go into a public dotfiles repository, but which I want to use everywhere.
  - `~/code/wincent/overlays/personal`: Public stuff which I only want on my personal machines, not my work machines.
  - `~/code/fig`: [Fig](https://github.com/wincent/fig) itself (a non-essential overlay itself, which I include for testing purposes).
- On work machines:
  - `~/code/wincent`: My public dotfiles, used everywhere.
  - `~/code/wincent-private`: Private stuff which can't go into a public dotfiles repository, but which I want to use everywhere.
  - `~/dd/wincent`: Private stuff that is corp-related, so goes in private, corp-owned repo.
  - `~/code/fig`: [Fig](https://github.com/wincent/fig) itself (a non-essential overlay itself, which I include for testing purposes).

## Usage

Include `~/code/wincent/overlays/personal` in `~/.config/fig/config.json` on personal machines:

```json
{
  "overlays": [
    "~/code/wincent",
    "~/code/wincent-private",
    "~/code/wincent/overlays/personal",
    "~/code/fig"
  ]
}
```
