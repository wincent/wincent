#!/usr/bin/env sh
# tinted-shell (https://github.com/tinted-theming/tinted-shell)
# Scheme name: Stranger Theme Dimension X
# Scheme author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
# Template author: Tinted Theming (https://github.com/tinted-theming)
export BASE24_THEME="stranger-theme-dimension-x"

color00="1e/1a/1a" # Base 00 - Black
color01="ff/6b/6b" # Base 08 - Red
color02="8f/ae/7e" # Base 0B - Green
color03="d1/9a/66" # Base 0A - Yellow
color04="c6/78/dd" # Base 0D - Blue
color05="ff/55/aa" # Base 0E - Magenta
color06="7f/b5/b0" # Base 0C - Cyan
color07="e8/d5/d5" # Base 05 - White
color08="9a/7c/7c" # Base 03 - Bright Black
color09="ff/89/89" # Base 12 - Bright Red
color10="ad/cc/9c" # Base 14 - Bright Green
color11="ef/b8/84" # Base 13 - Bright Yellow
color12="e4/96/fb" # Base 16 - Bright Blue
color13="ff/73/c8" # Base 17 - Bright Magenta
color14="9d/d3/ce" # Base 15 - Bright Cyan
color15="ff/ff/ff" # Base 07 - Bright White
color16="ff/6b/6b" # Base 09
color17="d7/43/43" # Base 0F
color18="32/2e/2e" # Base 01
color19="52/35/35" # Base 02
color20="b8/a5/a5" # Base 04
color21="f4/e1/e1" # Base 06
color_foreground="e8/d5/d5" # Base 05
color_background="1e/1a/1a" # Base 00


if [ -z "$TTY" ] && ! TTY=$(tty) || [ ! -w "$TTY" ]; then
  put_template() { true; }
  put_template_var() { true; }
  put_template_custom() { true; }
elif [ -n "$TMUX" ] || [ "${TERM%%[-.]*}" = "tmux" ]; then
  # Tell tmux to pass the escape sequences through
  # (Source: http://permalink.gmane.org/gmane.comp.terminal-emulators.tmux.user/1324)
  put_template() { printf '\033Ptmux;\033\033]4;%d;rgb:%s\033\033\\\033\\' "$@" > "$TTY"; }
  put_template_var() { printf '\033Ptmux;\033\033]%d;rgb:%s\033\033\\\033\\' "$@" > "$TTY"; }
  put_template_custom() { printf '\033Ptmux;\033\033]%s%s\033\033\\\033\\' "$@" > "$TTY"; }
elif [ "${TERM%%[-.]*}" = "screen" ]; then
  # GNU screen (screen, screen-256color, screen-256color-bce)
  put_template() { printf '\033P\033]4;%d;rgb:%s\007\033\\' "$@" > "$TTY"; }
  put_template_var() { printf '\033P\033]%d;rgb:%s\007\033\\' "$@" > "$TTY"; }
  put_template_custom() { printf '\033P\033]%s%s\007\033\\' "$@" > "$TTY"; }
elif [ "${TERM%%-*}" = "linux" ]; then
  put_template() { [ "$1" -lt 16 ] && printf "\e]P%x%s" "$1" "$(echo "$2" | sed 's/\///g')" > "$TTY"; }
  put_template_var() { true; }
  put_template_custom() { true; }
else
  put_template() { printf '\033]4;%d;rgb:%s\033\\' "$@" > "$TTY"; }
  put_template_var() { printf '\033]%d;rgb:%s\033\\' "$@" > "$TTY"; }
  put_template_custom() { printf '\033]%s%s\033\\' "$@" > "$TTY"; }
fi

# 16 color space
put_template 0  "$color00"
put_template 1  "$color01"
put_template 2  "$color02"
put_template 3  "$color03"
put_template 4  "$color04"
put_template 5  "$color05"
put_template 6  "$color06"
put_template 7  "$color07"
put_template 8  "$color08"
put_template 9  "$color09"
put_template 10 "$color10"
put_template 11 "$color11"
put_template 12 "$color12"
put_template 13 "$color13"
put_template 14 "$color14"
put_template 15 "$color15"

# 256 color space
put_template 16 "$color16"
put_template 17 "$color17"
put_template 18 "$color18"
put_template 19 "$color19"
put_template 20 "$color20"
put_template 21 "$color21"

# foreground / background / cursor color
if [ -n "$ITERM_SESSION_ID" ]; then
  # iTerm2 proprietary escape codes
  put_template_custom Pg e8d5d5 # foreground
  put_template_custom Ph 1e1a1a # background
  put_template_custom Pi e8d5d5 # bold color
  put_template_custom Pj 523535 # selection color
  put_template_custom Pk e8d5d5 # selected text color
  put_template_custom Pl e8d5d5 # cursor
  put_template_custom Pm 1e1a1a # cursor text
else
  put_template_var 10 "$color_foreground"
  if [ "$BASE24_SHELL_SET_BACKGROUND" != false ]; then
    put_template_var 11 "$color_background"
    if [ "${TERM%%-*}" = "rxvt" ]; then
      put_template_var 708 "$color_background" # internal border (rxvt)
    fi
  fi
  put_template_custom 12 ";7" # cursor (reverse video)
fi

# clean up
unset put_template
unset put_template_var
unset put_template_custom
unset color00
unset color01
unset color02
unset color03
unset color04
unset color05
unset color06
unset color07
unset color08
unset color09
unset color10
unset color11
unset color12
unset color13
unset color14
unset color15
unset color16
unset color17
unset color18
unset color19
unset color20
unset color21
unset color_foreground
unset color_background

# Optionally export variables
if [ -n "$TINTED_SHELL_ENABLE_BASE24_VARS" ]; then
  export BASE24_COLOR_00_HEX="1e1a1a"
  export BASE24_COLOR_01_HEX="322e2e"
  export BASE24_COLOR_02_HEX="523535"
  export BASE24_COLOR_03_HEX="9a7c7c"
  export BASE24_COLOR_04_HEX="b8a5a5"
  export BASE24_COLOR_05_HEX="e8d5d5"
  export BASE24_COLOR_06_HEX="f4e1e1"
  export BASE24_COLOR_07_HEX="ffffff"
  export BASE24_COLOR_08_HEX="ff6b6b"
  export BASE24_COLOR_09_HEX="ff6b6b"
  export BASE24_COLOR_0A_HEX="d19a66"
  export BASE24_COLOR_0B_HEX="8fae7e"
  export BASE24_COLOR_0C_HEX="7fb5b0"
  export BASE24_COLOR_0D_HEX="c678dd"
  export BASE24_COLOR_0E_HEX="ff55aa"
  export BASE24_COLOR_0F_HEX="d74343"
  export BASE24_COLOR_10_HEX="141010"
  export BASE24_COLOR_11_HEX="0a0606"
  export BASE24_COLOR_12_HEX="ff8989"
  export BASE24_COLOR_13_HEX="efb884"
  export BASE24_COLOR_14_HEX="adcc9c"
  export BASE24_COLOR_15_HEX="9dd3ce"
  export BASE24_COLOR_16_HEX="e496fb"
  export BASE24_COLOR_17_HEX="ff73c8"
fi
