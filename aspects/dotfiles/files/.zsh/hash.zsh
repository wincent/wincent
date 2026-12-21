# Shortcuts for paths.
# (eg. cd ~www; but also, `jump www`/`j www`)
# For a full list, run `hash -d` (alias `d`).

() {
  # local SOME_DIR=...
  # test -d $SOME_DIR && hash -d $SHORTCUT=$SOME_DIR

  # Source private shortcuts from overlay if present.
  local PRIVATE="$HOME/.zsh.private/hash.zsh"
  test -e "$PRIVATE" && source "$PRIVATE"
}
