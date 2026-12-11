# Shared setup for the Bash agent launchers. Source this file; don't exec it.

agent_launch_resolve_pi_binary() {
  pi_binary="${PI_REAL_BIN:-$HOME/n/bin/pi}"
  if [[ $pi_binary != /* || ! -f $pi_binary || ! -x $pi_binary ]]; then
    printf '%s: PI_REAL_BIN must name an absolute executable file (default: $HOME/n/bin/pi)\n' "${0##*/}" >&2
    return 1
  fi
}

agent_launch_validate_worker() {
  if [[ $# -lt 3 || $1 != -- ]]; then
    printf '%s: expected -- <node> <worker-entrypoint>\n' "${0##*/}" >&2
    return 2
  fi
  if [[ $2 != /* || $3 != /* || ! -x $2 || ! -f $3 ]]; then
    printf '%s: expected absolute Node and worker paths\n' "${0##*/}" >&2
    return 2
  fi
}

agent_launch_export_worker_entrypoint() {
  export PI_SUBAGENT_PI_ENTRYPOINT="$HOME/n/pi/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js"
}

agent_launch_prepare_socket_root() {
  # nono resolves socket grants before launch. Match the pi profile and leave
  # socket_root set for callers that also need to export it explicitly.
  TMPDIR="${TMPDIR:-/tmp}"
  if [[ $TMPDIR != /* || ! -d $TMPDIR ]]; then
    printf '%s: TMPDIR must be an existing absolute directory\n' "${0##*/}" >&2
    return 1
  fi
  export TMPDIR
  socket_root="${TMPDIR%/}/pi-sockets"
  (umask 077; mkdir -p "$socket_root") || return $?
  if [[ -L $socket_root || ! -d $socket_root || ! -O $socket_root ]]; then
    printf '%s: subagent socket root must be an owned directory, not a symlink\n' "${0##*/}" >&2
    return 1
  fi
  chmod 700 "$socket_root"
}

# Read a regular, non-symlink file that contains exactly one non-empty line
# (with optional trailing LF or CRLF) into `single_line`.
agent_launch_read_single_line() {
  local file="$1" line extra
  single_line=
  [[ ! -L $file && -f $file && -r $file ]] || return 1
  {
    if ! IFS= read -r -n 4096 line && [[ -z $line ]]; then
      return 1
    fi
    if IFS= read -r -n 1 extra || [[ -n $extra ]]; then
      return 1
    fi
  } 2>/dev/null < "$file" || return 1
  line="${line%$'\r'}"
  [[ -n $line ]] || return 1
  single_line="$line"
}

agent_launch_valid_git_head() {
  local single_line
  agent_launch_read_single_line "$1" || return 1
  if [[ $single_line == "ref: refs/"* ]]; then
    return 0
  fi
  [[ $single_line =~ ^[0-9a-fA-F]{40}$ || $single_line =~ ^[0-9a-fA-F]{64}$ ]]
}

# Resolve the physical path of an existing non-symlink directory into `resolved_dir`.
agent_launch_resolve_dir() {
  local candidate="$1"
  resolved_dir=
  while [[ $candidate == */ && $candidate != / ]]; do
    candidate="${candidate%/}"
  done
  [[ ! -L $candidate && -d $candidate ]] || return 1
  resolved_dir="$(cd -P -- "$candidate" 2>/dev/null && pwd -P)" || return 1
  [[ $resolved_dir == /* ]]
}

# If $PWD is inside a linked Git worktree (at its root or any subdirectory),
# validate the .git pointer without invoking git and set `worktree_common_dir`
# to the physical path of the shared Git common directory. Normal checkouts
# (both at root and in subdirectories) and invalid/hostile pointers leave
# `worktree_common_dir` empty.
agent_launch_worktree_common_dir() {
  worktree_common_dir=
  local cwd_real home_real search worktree_root="" dot_git
  local single_line resolved_dir
  local gitdir_raw gitdir_candidate gitdir_real
  local common_raw common_candidate common_real
  local back_raw back_candidate back_parent back_worktree_real
  local wt_parent wt_name

  cwd_real="$(pwd -P 2>/dev/null)" || return 0
  [[ $cwd_real == /* && $cwd_real != / ]] || return 0

  search="$cwd_real"
  while :; do
    if [[ -e "$search/.git" || -L "$search/.git" ]]; then
      worktree_root="$search"
      break
    fi
    if [[ $search == / || -z $search ]]; then
      return 0
    fi
    search="${search%/*}"
    [[ -n $search ]] || search=/
  done

  dot_git="$worktree_root/.git"
  agent_launch_read_single_line "$dot_git" || return 0
  [[ $single_line == "gitdir: "* ]] || return 0
  gitdir_raw="${single_line#gitdir: }"
  [[ -n $gitdir_raw ]] || return 0

  if [[ $gitdir_raw == /* ]]; then
    gitdir_candidate="$gitdir_raw"
  else
    gitdir_candidate="$worktree_root/$gitdir_raw"
  fi
  agent_launch_resolve_dir "$gitdir_candidate" || return 0
  gitdir_real="$resolved_dir"

  agent_launch_valid_git_head "$gitdir_real/HEAD" || return 0

  agent_launch_read_single_line "$gitdir_real/commondir" || return 0
  common_raw="$single_line"
  if [[ $common_raw == /* ]]; then
    common_candidate="$common_raw"
  else
    common_candidate="$gitdir_real/$common_raw"
  fi
  agent_launch_resolve_dir "$common_candidate" || return 0
  common_real="$resolved_dir"

  [[ $common_real != / ]] || return 0
  wt_parent="${gitdir_real%/*}"
  wt_name="${gitdir_real##*/}"
  [[ -n $wt_name && $wt_parent == "$common_real/worktrees" ]] || return 0

  agent_launch_read_single_line "$gitdir_real/gitdir" || return 0
  back_raw="$single_line"
  if [[ $back_raw == /* ]]; then
    back_candidate="$back_raw"
  else
    back_candidate="$gitdir_real/$back_raw"
  fi
  [[ ${back_candidate##*/} == .git ]] || return 0
  back_parent="${back_candidate%/*}"
  [[ -n $back_parent ]] || back_parent=/
  [[ -d $back_parent ]] || return 0
  back_worktree_real="$(cd -P -- "$back_parent" 2>/dev/null && pwd -P)" || return 0
  [[ $back_worktree_real == "$worktree_root" ]] || return 0

  agent_launch_valid_git_head "$common_real/HEAD" || return 0
  [[ ! -L "$common_real/objects" && -d "$common_real/objects" ]] || return 0

  if [[ $common_real == "$cwd_real" || $common_real == "$cwd_real/"* ]]; then
    return 0
  fi

  if [[ -n ${HOME:-} && -d $HOME ]]; then
    home_real="$(cd -P -- "$HOME" 2>/dev/null && pwd -P)" || return 0
    if [[ $common_real == "$home_real" || $home_real == "$common_real/"* ]]; then
      return 0
    fi
  fi

  worktree_common_dir="$common_real"
}

agent_launch_exec_sandbox() {
  local nono="$1" log_kind="$2" profile=pi github_profile worktree_common_dir
  local extra_args=()
  shift 2

  agent_launch_worktree_common_dir
  if [ -n "$worktree_common_dir" ]; then
    extra_args=(--allow "$worktree_common_dir")
  fi

  # Keep nono's stderr logs off the TUI. $$ becomes nono's PID after exec.
  export NONO_LOG_FILE="${NONO_LOG_FILE:-${TMPDIR%/}/nono-$log_kind-$$.log}"
  if [ -n "${NONO_GITHUB_SSH_ACCOUNTS:-}" ]; then
    github_profile="$("$HOME/.zsh/bin/github-proxy-layer" --file "$PWD")" || return $?
    if [ -n "$github_profile" ]; then
      unset GH_TOKEN GITHUB_TOKEN
      profile="$github_profile"
    fi
  fi
  exec "$nono" run --profile "$profile" --allow-cwd \
    ${extra_args[@]+"${extra_args[@]}"} \
    "$@"
}

agent_launch_apply_proxy_env() {
  local helper="$1" github_layer generation proxy_env
  local github_args=()
  proxy_generation=
  if [ -n "${NONO_GITHUB_SSH_ACCOUNTS:-}" ]; then
    github_layer="$("$HOME/.zsh/bin/github-proxy-layer" "$PWD")" || return $?
    if [ -n "$github_layer" ]; then
      github_args=(--github-layer "$github_layer")
    fi
  fi
  # Lease for the launcher PID, which the runtime inherits through exec.
  generation="$("$helper" ${github_args[@]+"${github_args[@]}"} acquire "$$")" || return $?
  if [ -z "$generation" ]; then
    printf '%s: nono-proxy did not return a generation\n' "${0##*/}" >&2
    return 1
  fi
  proxy_env="$("$helper" --generation "$generation" env)" || return $?
  eval "$proxy_env" || return $?
  proxy_generation="$generation"
}

agent_launch_exec_proxied_sandbox() {
  local nono="$1" log_kind="$2" helper=nono-proxy proxy_port worktree_common_dir
  local extra_args=()
  shift 2

  agent_launch_worktree_common_dir
  if [ -n "$worktree_common_dir" ]; then
    extra_args=(--allow "$worktree_common_dir")
  fi

  agent_launch_apply_proxy_env "$helper" || return $?
  proxy_port="$("$helper" --generation "$proxy_generation" port)" || return $?
  if [[ ! $proxy_port =~ ^[1-9][0-9]{0,4}$ ]] || (( proxy_port > 65535 )); then
    printf '%s: invalid nono-proxy port\n' "${0##*/}" >&2
    return 1
  fi
  if [[ ${NODE_EXTRA_CA_CERTS:-} != /* || ${SSL_CERT_FILE:-} != /* ]]; then
    printf '%s: nono-proxy CA certificate paths must be absolute\n' "${0##*/}" >&2
    return 1
  fi

  # Keep nono's stderr logs off the TUI. Export after nono-proxy calls so the
  # per-PID log path neither perturbs generation hashing nor redirects the
  # host proxy's own log output. $$ becomes nono's PID after exec.
  export NONO_LOG_FILE="${NONO_LOG_FILE:-${TMPDIR%/}/nono-$log_kind-$$.log}"
  exec "$nono" run --profile pi-sandbox --allow-cwd \
    ${extra_args[@]+"${extra_args[@]}"} \
    --block-net --open-port "$proxy_port" \
    --read-file "$NODE_EXTRA_CA_CERTS" \
    --read-file "$SSL_CERT_FILE" \
    "$@"
}
