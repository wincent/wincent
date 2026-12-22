Configures [Homebrew](https://brew.sh).

## Adding a formula, cask, or tap

You can run `brew install` as normal and later regenerate the task lists as described in the section below, or do an incremental update as follows.

For a **common or personal** item (in `~/code/wincent`):

```shell
# Confirm the cask exists and copy its description.
brew info orion

# Add the cask to support/common.json or support/personal.json.
vim aspects/homebrew/support/common.json

# Regenerate common.ts and personal.ts from the JSON manifests.
bin/brew-bundle-dump
bin/format

# Check the resulting diff and confirm the task works.
jj diff
fig install homebrew --start orion --step
```

For a **work-only** item (in `~/dd/wincent`):

```shell
# Add the item to the work manifest.
vim ~/dd/wincent/aspects/homebrew/support/work.json

# Regenerate ~/dd/wincent/aspects/homebrew/index.ts (running from inside
# ~/dd/wincent infers --work-dir automatically; or pass --work-dir=~/dd/wincent
# from ~/code/wincent).
(cd ~/dd/wincent && ~/code/wincent/bin/brew-bundle-dump && bin/format)

# Check the diff in ~/dd/wincent and confirm the task works.
git -C ~/dd/wincent diff
fig install homebrew --start <name> --step
```

## Regenerating the common, personal, and work task lists

The per-profile task modules (`common.ts`, `personal.ts`, and `aspects/homebrew/index.ts` in the work overlay) and their corresponding metadata files (`support/common.json`, `support/personal.json`, and `aspects/homebrew/support/work.json` in the work overlay) are generated from `brew bundle dump` output.

To regenerate after installing/removing packages:

1. On the work machine: `brew bundle dump --file=- > /tmp/work.dump`
2. On the personal machine: `brew bundle dump --file=- > /tmp/personal.dump`
3. Copy both dumps onto the work machine (where `~/dd/wincent` is checked out), then run (either passing `--work-dir` from `~/code/wincent` or running from inside `~/dd/wincent`):

   ```sh
   bin/brew-bundle-dump \
     --work-dir=~/dd/wincent \
     --work-dump=/tmp/work.dump \
     --personal-dump=/tmp/personal.dump
   ```

4. Review the regenerated files in both `~/code/wincent` (`aspects/homebrew/{common,personal}.ts`, `aspects/homebrew/support/{common,personal}.json`) and `~/dd/wincent` (`aspects/homebrew/index.ts`, `aspects/homebrew/support/work.json`). Human-supplied `note` annotations, `trust` overrides, and `binary` overrides in the `support/*.json` files are preserved.
5. Run `bin/format` in both repositories (the generator emits unwrapped source; this fixes any formatter drift) and commit the changes in each repo.

If you only want to regenerate the `.ts` files from the current JSON metadata (eg. after hand-editing a `note` or adding a package as described above), run `bin/brew-bundle-dump` with no arguments (for `common.ts` and `personal.ts`), or with `--work-dir=~/dd/wincent` / from inside `~/dd/wincent` to also regenerate the work overlay.

## Annotations

The `support/*.json` files are the source of truth. Each item may carry an optional `note` field that will appear as a comment next to the generated task. For example, to record why a dependency tap is needed:

```json
{
  "name": "dart-lang/dart",
  "url": null,
  "note": "Dependency of the `sass` formula"
}
```

For non-official taps (anything other than `homebrew/core`/`homebrew/cask`), the generator also emits an idempotent `brew trust` task next to each `brew tap` task, so that Homebrew keeps loading the tap's formulae and casks once tap trust becomes mandatory (see [Tap Trust](https://docs.brew.sh/Tap-Trust)). By default it trusts at the formula/cask level (the recommended granularity) for every item we install from the tap, falling back to whole-tap trust for taps that use a custom remote (Homebrew ignores per-item trust for those). Per-item trust only covers the exact items we install: if one of those items references a _sibling_ formula/cask in the same tap, whether as a dependency (eg. `openai/tools/tart` pulls in `openai/tools/softnet`) or via `conflicts_with` (eg. `dart-lang/dart/dart` conflicts with `dart-lang/dart/dart-beta`), that sibling is **not** trusted, and `brew upgrade` will refuse to load it. Switch such taps to whole-tap trust with an explicit `trust` annotation of `["tap"]`. Likewise, when a tap is only present as a transitive dependency, or when its formula lives in a different profile, there is nothing to derive a target from, so add an explicit `trust` array. Each entry is either `"tap"` (whole-tap trust) or `"<type>:<name>"` where `<type>` is `formula`, `cask`, or `command`:

```json
{
  "name": "dart-lang/dart",
  "url": null,
  "note": "needed by sass/sass/sass; dart conflicts with its sibling dart-beta, so trust the whole tap",
  "trust": ["tap"]
}
```

For cargo crates where the binary name differs from the crate name (eg. `diesel_cli` installs a binary called `diesel`), edit the `binary` field:

```json
{
  "name": "diesel_cli",
  "binary": "diesel",
  "description": null,
  "note": null
}
```

Annotations are preserved across regeneration (keyed on `name`).

# Notes on specific formulae

The `syncthing` package is installed but not started because it comes with some bad defaults.

## Initial set-up

After installing, set up a config file:

```
syncthing generate --gui-user $USER --gui-password -
```

Supply a strong passphrase via standard input, and record it — along with the device ID — in 1Password.

Then harden the config file:

```
perl -pi -e '
  s{<listenAddress>default</listenAddress>}{<listenAddress>tcp://0.0.0.0:22000</listenAddress>};
  s{<globalAnnounceEnabled>true<}{<globalAnnounceEnabled>false<};
  s{<announceLANAddresses>true<}{<announceLANAddresses>false<};
  s{<relaysEnabled>true<}{<relaysEnabled>false<};
  s{<natEnabled>true<}{<natEnabled>false<};
  s{<crashReportingEnabled>true<}{<crashReportingEnabled>false<};
  s{<urAccepted>0<}{<urAccepted>-1<};
  s{<stunServer>default</stunServer>}{<stunServer></stunServer>};
  s{<startBrowser>true<}{<startBrowser>false<};
' ~/Library/Application\ Support/Syncthing/config.xml
```

Then start the service:

```
brew services start syncthing
```

And inspect the web UI at http://127.0.0.1:8384

## Migrating to a new machine

Not sure when this will come up, but I'll have to evaluate at that time whether I want to move the config onto the name machine (same device ID, same key etc) or set it up as a new peer. File under "Problem for future Greg".
