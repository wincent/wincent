# wincent/wincent

This dotfiles and system configuration repo uses [Fig](https://github.com/wincent/fig), a standalone TypeScript configuration framework (`@wincent/fig`). Configuration is organized into [`aspects/`](aspects/), such as `dotfiles`, `nvim`, and `homebrew`.

## Checks

- [`bin/check-format`](bin/check-format): check formatting with dprint; use [`bin/format`](bin/format) to fix it.
- [`bin/test`](bin/test): run the test suite.
- [`bin/tsc`](bin/tsc): type-check TypeScript.

## Version control

Use Jujutsu (`jj`). See the `jj-version-control` skill for workflows and `jj-commit` before creating a commit or drafting a commit message. Use Conventional Commits; prefer an aspect scope when the change is confined to one aspect.

Do not hard-wrap Markdown paragraphs or list items.
