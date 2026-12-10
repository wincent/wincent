#!/usr/bin/env fish
# tinted-shell (https://github.com/tinted-theming/tinted-shell)
# Scheme name: Stranger Theme Dimension X
# Scheme author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
# Template author: Tinted Theming (https://github.com/tinted-theming)

set -l color00 "1e/1a/1a" # Base 00 - Black
set -l color01 "ff/6b/6b" # Base 08 - Red
set -l color02 "8f/ae/7e" # Base 0B - Green
set -l color03 "d1/9a/66" # Base 0A - Yellow
set -l color04 "c6/78/dd" # Base 0D - Blue
set -l color05 "ff/55/aa" # Base 0E - Magenta
set -l color06 "7f/b5/b0" # Base 0C - Cyan
set -l color07 "e8/d5/d5" # Base 05 - White
set -l color08 "9a/7c/7c" # Base 03 - Bright Black
set -l color09 "ff/89/89" # Base 12 - Bright Red
set -l color10 "ad/cc/9c" # Base 14 - Bright Green
set -l color11 "ef/b8/84" # Base 13 - Bright Yellow
set -l color12 "e4/96/fb" # Base 16 - Bright Blue
set -l color13 "ff/73/c8" # Base 17 - Bright Magenta
set -l color14 "9d/d3/ce" # Base 15 - Bright Cyan
set -l color15 "ff/ff/ff" # Base 07 - Bright White
set -l color16 "ff/6b/6b" # Base 09
set -l color17 "d7/43/43" # Base 0F
set -l color18 "32/2e/2e" # Base 01
set -l color19 "52/35/35" # Base 02
set -l color20 "b8/a5/a5" # Base 04
set -l color21 "f4/e1/e1" # Base 06
set -l color_foreground "e8/d5/d5" # Base 05
set -l color_background "1e/1a/1a" # Base 00

if test -z "$TTY"
  set -gx TTY (tty)
end
if test -z "$TTY"; or not test -w "$TTY"
  function put_template; true; end
  function put_template_var; true; end
  function put_template_custom; true; end
else if set -q TMUX; or string match -q 'tmux*' $TERM
  # Tell tmux to pass the escape sequences through
  # (Source: http://permalink.gmane.org/gmane.comp.terminal-emulators.tmux.user/1324)
  function put_template; printf '\033Ptmux;\033\033]4;%d;rgb:%s\033\033\\\033\\' $argv > "$TTY"; end
  function put_template_var; printf '\033Ptmux;\033\033]%d;rgb:%s\033\033\\\033\\' $argv > "$TTY"; end
  function put_template_custom; printf '\033Ptmux;\033\033]%s%s\033\033\\\033\\' $argv > "$TTY"; end
else if string match -q 'screen*' $TERM
  # GNU screen (screen, screen-256color, screen-256color-bce)
  function put_template; printf '\033P\033]4;%d;rgb:%s\007\033\\' $argv > "$TTY"; end
  function put_template_var; printf '\033P\033]%d;rgb:%s\007\033\\' $argv > "$TTY"; end
  function put_template_custom; printf '\033P\033]%s%s\007\033\\' $argv > "$TTY"; end
else if string match -q 'linux*' $TERM
  function put_template; test $argv[1] -lt 16 && printf "\e]P%x%s" $argv[1] (echo $argv[2] | sed 's/\///g') > "$TTY"; end
  function put_template_var; true; end
  function put_template_custom; true; end
else
  function put_template; printf '\033]4;%d;rgb:%s\033\\' $argv > "$TTY"; end
  function put_template_var; printf '\033]%d;rgb:%s\033\\' $argv > "$TTY"; end
  function put_template_custom; printf '\033]%s%s\033\\' $argv > "$TTY"; end
end

# 16 color space
put_template 0  $color00
put_template 1  $color01
put_template 2  $color02
put_template 3  $color03
put_template 4  $color04
put_template 5  $color05
put_template 6  $color06
put_template 7  $color07
put_template 8  $color08
put_template 9  $color09
put_template 10 $color10
put_template 11 $color11
put_template 12 $color12
put_template 13 $color13
put_template 14 $color14
put_template 15 $color15

# 256 color space
put_template 16 $color16
put_template 17 $color17
put_template 18 $color18
put_template 19 $color19
put_template 20 $color20
put_template 21 $color21

# foreground / background / cursor color
if test -n "$ITERM_SESSION_ID"
  put_template_custom Pg e8d5d5 # foreground
  put_template_custom Ph 1e1a1a # background
  put_template_custom Pi e8d5d5 # bold color
  put_template_custom Pj 523535 # selection color
  put_template_custom Pk e8d5d5 # selected text color
  put_template_custom Pl e8d5d5 # cursor
  put_template_custom Pm 1e1a1a # cursor text
else
  put_template_var 10 $color_foreground
  if test "$BASE24_SHELL_SET_BACKGROUND" != false
    put_template_var 11 $color_background
    if string match -q 'rxvt*' $TERM
      put_template_var 708 $color_background # internal border (rxvt)
    end
  end
  put_template_custom 12 ";7" # cursor (reverse video)
end

set -U fish_color_normal normal
set -U fish_color_command blue
set -U fish_color_keyword magenta
set -U fish_color_quote green
set -U fish_color_redirection brblue
set -U fish_color_end normal
set -U fish_color_error brred
set -U fish_color_param brcyan
set -U fish_color_valid_path --underline
set -U fish_color_option brcyan --italics
set -U fish_color_comment 9a7c7c
set -U fish_color_selection f4e1e1 --background=523535
set -U fish_color_operator magenta
set -U fish_color_escape ff6b6b
set -U fish_color_autosuggestion 9a7c7c
set -U fish_color_cwd green
set -U fish_color_cwd_root red
set -U fish_color_user brgreen
set -U fish_color_host normal
set -U fish_color_host_remote normal
set -U fish_color_status red
set -U fish_color_cancel -r
set -U fish_color_search_match yellow --background=523535
set -U fish_color_history_current --underline=curly
set -U fish_pager_color_progress 322e2e --background=b8a5a5
set -U fish_pager_color_background --background=1e1a1a
set -U fish_pager_color_prefix --bold --italics
set -U fish_pager_color_completion normal
set -U fish_pager_color_description ff6b6b
set -U fish_pager_color_selected_background --background=523535
set -U fish_pager_color_selected_prefix --bold --italics --background=523535
set -U fish_pager_color_selected_completion normal
set -U fish_pager_color_description ff6b6b

# clean up
set -e color00
set -e color01
set -e color02
set -e color03
set -e color04
set -e color05
set -e color06
set -e color07
set -e color08
set -e color09
set -e color10
set -e color11
set -e color12
set -e color13
set -e color14
set -e color15
set -e color16
set -e color17
set -e color18
set -e color19
set -e color20
set -e color21
set -e color_foreground
set -e color_background
functions -e put_template put_template_var put_template_custom
set -l legacy_env (string match -r '^(BASE16|BASE24|TINTED8)_(THEME|COLOR_).*' (set -xn))
test -n "$legacy_env"; and set -e $legacy_env
set -l legacy_env (string match -r '^(BASE16|BASE24|TINTED8)_THEME' (set -Uxn))
test -n "$legacy_env"; and set -Ue $legacy_env
set -e legacy_env

# Set theme
set -Ux BASE24_THEME stranger-theme-dimension-x

# Optionally export variables
if test -n "$TINTED_SHELL_ENABLE_BASE24_VARS"; or test -n "$BASE24_SHELL_ENABLE_VARS"
  set -gx BASE24_COLOR_00_HEX "1e1a1a"
  set -gx BASE24_COLOR_01_HEX "322e2e"
  set -gx BASE24_COLOR_02_HEX "523535"
  set -gx BASE24_COLOR_03_HEX "9a7c7c"
  set -gx BASE24_COLOR_04_HEX "b8a5a5"
  set -gx BASE24_COLOR_05_HEX "e8d5d5"
  set -gx BASE24_COLOR_06_HEX "f4e1e1"
  set -gx BASE24_COLOR_07_HEX "ffffff"
  set -gx BASE24_COLOR_08_HEX "ff6b6b"
  set -gx BASE24_COLOR_09_HEX "ff6b6b"
  set -gx BASE24_COLOR_0A_HEX "d19a66"
  set -gx BASE24_COLOR_0B_HEX "8fae7e"
  set -gx BASE24_COLOR_0C_HEX "7fb5b0"
  set -gx BASE24_COLOR_0D_HEX "c678dd"
  set -gx BASE24_COLOR_0E_HEX "ff55aa"
  set -gx BASE24_COLOR_0F_HEX "d74343"
end
