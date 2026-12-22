# VM overlay

Public [Fig](https://github.com/wincent/fig) sub-overlay for sandbox VMs provisioned by [`bin/vm`](../../bin/vm).

Activating this overlay sets `vm = true` (driving `is('vm')`), and provides us with a convenient way to override and apply settings that are only relevant to VMs (Fig merges the overlays together, based on a machine-specific overlays list in `~/.config/fig/config.json`).

## Usage

`bin/vm create` configures `~/.config/fig/config.json` inside the VM to include `~/code/wincent/overlays/vm`:

```json
{
  "overlays": [
    "~/code/wincent",
    "~/code/wincent/overlays/vm"
  ]
}
```
