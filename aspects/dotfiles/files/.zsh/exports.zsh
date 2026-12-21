# Run a slow-running command in the background to compute a value and `export`
# it.
#
# Usage:
#
#     async_export NAME '$(expensive command to eval)'
#
# Example:
#
#     async_export GITLAB_TOKEN '$(security find-generic-password -a ${USER} -s gitlab_token -w)'
#
async_export() {
  local NAME="$1"
  local VALUE="$2"
  local ID="${RANDOM}"
  local WORKER="async_worker_${ID}"
  local CALLBACK="async_worker_callback_${ID}"

  if [ -f "$HOME/.zsh/zsh-async/async.zsh" ]; then
    eval "
      $CALLBACK() {
        local STATUS=\$2
        local RESULT=\$3
        if [ \$STATUS = 0 ]; then
          export $NAME=\"\$RESULT\"
        fi
        async_stop_worker $WORKER
        unset -f $CALLBACK
      }
    "

    async_start_worker $WORKER
    async_register_callback $WORKER $CALLBACK
    async_job $WORKER eval "print $VALUE"
  else
    eval "export $NAME=$VALUE"
  fi
}

# Stop (eg.) `git push github` from triggering:
#
#     zsh: correct 'github' to '.github' [yes, no, edit, abort]?
#
# Stop `git co prod` from triggering:
#
#     zsh: correct 'co' to 'ci' [yes, no, edit, abort]?
#
# in repos with a "ci" directory.
#
export CORRECT_IGNORE_FILE='.*|ci'

export PAGER=less

if builtin command -v nvim &> /dev/null; then
  export EDITOR=nvim
else
  export EDITOR=vim
fi

# filename (if known), line number if known, falling back to percent if known,
# falling back to byte offset, falling back to dash
export LESSPROMPT='?f%f .?ltLine %lt:?pt%pt\%:?btByte %bt:-...'

# i = case-insensitive searches, unless uppercase characters in search string
# F = exit immediately if output fits on one screen
# M = verbose prompt
# R = ANSI color support
# X = suppress alternate screen
# -#.25 = scroll horizontally by quarter of screen width (default is half)
export LESS="-iFMRX -#.25"

# Color man pages.
export LESS_TERMCAP_mb=$'\E[01;31m'
export LESS_TERMCAP_md=$'\E[01;38;5;208m'
export LESS_TERMCAP_me=$'\E[0m'
export LESS_TERMCAP_se=$'\E[0m'
export LESS_TERMCAP_ue=$'\E[0m'
export LESS_TERMCAP_us=$'\E[04;38;5;111m'

function () {
  # See: `man ls`
  local BLACK=a
  local RED=b
  local GREEN=c
  local BROWN=d
  local BLUE=e
  local MAGENTA=f
  local CYAN=g
  local LIGHT_GRAY=h
  local BOLD_BLACK=A # dark gray
  local BOLD_RED=B
  local BOLD_BROWN=D # yellow
  local BOLD_BLUE=E
  local BOLD_MAGENTA=F
  local BOLD_CYAN=G
  local BOLD_LIGHT_GRAY=H # bright white
  local DEFAULT=x

  # Default is (11 pairs of fg/bg):
  #
  #   exfxcxdxbxegedabagacad
  #   ^ ^ ^ ^ ^ ^ ^ ^ ^ ^ ^
  #   | | | | | | | | | | \
  #   | | | | | | | | | \  - directory (writable, no sticky): black, brown
  #   | | | | | | | | \  --- directory (writable, sticky bit): black, green
  #   | | | | | | | \  ----- executable (setuid): black, cyan
  #   | | | | | | \  ------- executable (setguid): black, red
  #   | | | | | \  --------- character special: blue, brown
  #   | | | | \  ----------- block special: blue, cyan
  #   | | | \  ------------- executable: red, default
  #   | | \  --------------- pipe: brown, defaut
  #   | \  ----------------- socket: green, default
  #   \  ------------------- symbolic link: magenta, default
  #    --------------------- directory: blue, default
  #

  local DIRECTORY="${BOLD_LIGHT_GRAY}${DEFAULT}"
  local SYMBOLIC_LINK="${MAGENTA}${DEFAULT}"
  local SOCKET="${GREEN}${DEFAULT}"
  local PIPE="${BROWN}${DEFAULT}"
  local EXECUTABLE="${BOLD_RED}${DEFAULT}"
  local BLOCK_SPECIAL="${BLUE}${CYAN}"
  local CHARACTER_SPECIAL="${BLUE}${BROWN}"
  local EXECUTABLE_SETGUID="${BLACK}${RED}"
  local EXECUTABLE_SETUID="${BLACK}${CYAN}"
  local DIRECTORY_STICKY="${BLACK}${GREEN}"
  local DIRECTORY_NO_STICKY="${BLACK}${BROWN}"

  LSCOLORS=$DIRECTORY
  LSCOLORS+=$SYMBOLIC_LINK
  LSCOLORS+=$SOCKET
  LSCOLORS+=$PIPE
  LSCOLORS+=$EXECUTABLE
  LSCOLORS+=$BLOCK_SPECIAL
  LSCOLORS+=$CHARACTER_SPECIAL
  LSCOLORS+=$EXECUTABLE_SETGUID
  LSCOLORS+=$EXECUTABLE_SETUID
  LSCOLORS+=$DIRECTORY_STICKY
  LSCOLORS+=$DIRECTORY_NO_STICKY

  export LSCOLORS
}


# for the benefit of CPAN and potentially others
export FTP_PASSIVE=1

# colour ls listings
export CLICOLOR=true

# https://github.com/muescha/consoledonottrack.com
export DO_NOT_TRACK=1

# https://dprint.dev/cli/#respecting-a-global-.gitignore
export DPRINT_GLOBAL_GITIGNORE=1

if [ -n "$TTY" ]; then
  export GPG_TTY=$TTY
else
  export GPG_TTY=$(tty)
fi

export FAVA_READ_ONLY=1

# See: https://cli.github.com/telemetry
export GH_TELEMETRY=false

# Avoid homedir clutter caused by GOPATH default of "$HOME/go".
export GOPATH=~/code/go

# See: https://docs.brew.sh/Analytics
export HOMEBREW_NO_ANALYTICS=1

if [ -d /opt/homebrew ]; then
  export HOMEBREW_PREFIX="/opt/homebrew"
  export HOMEBREW_CELLAR="/opt/homebrew/Cellar"
  export HOMEBREW_NO_AUTO_UPDATE=1
  export HOMEBREW_REPOSITORY="/opt/homebrew"
  export HOMEBREW_UPDATE_TO_TAG=1
fi

# Bypass the pi/pi-naked wrappers on PATH to invoke the managed runtime.
export PI_REAL_BIN="${PI_REAL_BIN:-$HOME/n/bin/pi}"

# Pi releases multiple times per week, but given that we use min-release-age=7,
# we're pretty much never on the latest release, and it is bothersome to be
# pestered by endless prompts to update at the start of every session. We just
# run the `pi-update` skill manually from time to time.
export PI_SKIP_VERSION_CHECK=1

# So nono can resolve `op://` URIs without having to guess the account.
export OP_ACCOUNT=my.1password.eu

export NONO_GITHUB_SSH_ACCOUNTS="${NONO_GITHUB_SSH_ACCOUNTS-github.com=wincent}"

# Nono prompts to add grants to the profile at each exit, leading to approval
# fatigue. This undocumented env var suppresses the prompts but still lets
# Nono print what was denied. Note that even if it weren't for the approval
# fatigue, we wouldn't want Nono upating the profile because it blows away all
# the comments in the JSONC.
#
# See: https://github.com/nolabs-ai/nono/commit/f1243c75338caeeba9d8e337
export NONO_NO_SAVE_PROMPT=1

export RESTIC_REPOSITORY=/opt/restic/repo

export RIPGREP_CONFIG_PATH=$HOME/.rgrc

export SB_CONFIG_PATH="$HOME/.config/sb/repos"

export WATCHMAN_CONFIG_FILE=$HOME/.config/watchman/config.json

() {
  # Source private exports from overlay if present.
  local PRIVATE="$HOME/.zsh.private/exports.zsh"
  test -e "$PRIVATE" && source "$PRIVATE"
}
