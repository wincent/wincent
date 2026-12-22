# VM overlay

Public [Fig](https://github.com/wincent/fig) sub-overlay for sandbox VMs provisioned by [`bin/vm`](../../bin/vm).

Activating this overlay sets `vm = true` (driving `is('vm')` instead of inferring VM status from Debian), shadows `~/.npmrc` with VM-safe defaults (`ignore-scripts=true`, `min-release-age=7`, `save-exact=true`), configures Pi's non-work VM default model (`openrouter-zdr-deepinfra/deepseek/deepseek-v4.1-flash-1214`), and schedules the `vm` aspect (`sshd` config, `rustup`, `dprint`, `stylua`, and `tmux` built from source).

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
