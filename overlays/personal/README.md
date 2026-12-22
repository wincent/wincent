# Personal overlay

Public [Fig](https://github.com/wincent/fig) sub-overlay for personal machines.

These overrides are specific to my personal machines (as opposed to corporate machines), but contain no sensitive credentials, private hostnames, or commercially licensed assets — so they live here in the public `wincent` repository rather than in `wincent-private`.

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
