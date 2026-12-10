#!/usr/bin/env sh
# tinted-shell (https://github.com/tinted-theming/tinted-shell)
# Scheme name: Stranger Theme Upside Down
# Scheme author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
# Template author: Tinted Theming (https://github.com/tinted-theming)
export BASE24_THEME="stranger-theme-upside-down"

color00="0d/11/17" # Base 00 - Black
color01="e0/6c/75" # Base 08 - Red
color02="98/c3/79" # Base 0B - Green
color03="e5/c0/7b" # Base 0A - Yellow
color04="61/af/ef" # Base 0D - Blue
color05="c6/78/dd" # Base 0E - Magenta
color06="56/b6/c2" # Base 0C - Cyan
color07="f8/f8/f2" # Base 05 - White
color08="7a/84/95" # Base 03 - Bright Black
color09="fe/8a/93" # Base 12 - Bright Red
color10="b6/e1/97" # Base 14 - Bright Green
color11="ff/de/99" # Base 13 - Bright Yellow
color12="7f/cd/ff" # Base 16 - Bright Blue
color13="e4/96/fb" # Base 17 - Bright Magenta
color14="74/d4/e0" # Base 15 - Bright Cyan
color15="ff/ff/ff" # Base 07 - Bright White
color16="d1/9a/66" # Base 09
color17="a9/72/3e" # Base 0F
color18="21/25/2b" # Base 01
color19="2a/3c/4a" # Base 02
color20="c8/c8/c2" # Base 04
color21="ff/ff/fe" # Base 06
color_foreground="f8/f8/f2" # Base 05
color_background="0d/11/17" # Base 00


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
  put_template_custom Pg f8f8f2 # foreground
  put_template_custom Ph 0d1117 # background
  put_template_custom Pi f8f8f2 # bold color
  put_template_custom Pj 2a3c4a # selection color
  put_template_custom Pk f8f8f2 # selected text color
  put_template_custom Pl f8f8f2 # cursor
  put_template_custom Pm 0d1117 # cursor text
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
  export BASE24_COLOR_00_HEX="0d1117"
  export BASE24_COLOR_01_HEX="21252b"
  export BASE24_COLOR_02_HEX="2a3c4a"
  export BASE24_COLOR_03_HEX="7a8495"
  export BASE24_COLOR_04_HEX="c8c8c2"
  export BASE24_COLOR_05_HEX="f8f8f2"
  export BASE24_COLOR_06_HEX="fffffe"
  export BASE24_COLOR_07_HEX="ffffff"
  export BASE24_COLOR_08_HEX="e06c75"
  export BASE24_COLOR_09_HEX="d19a66"
  export BASE24_COLOR_0A_HEX="e5c07b"
  export BASE24_COLOR_0B_HEX="98c379"
  export BASE24_COLOR_0C_HEX="56b6c2"
  export BASE24_COLOR_0D_HEX="61afef"
  export BASE24_COLOR_0E_HEX="c678dd"
  export BASE24_COLOR_0F_HEX="a9723e"
  export BASE24_COLOR_10_HEX="03070d"
  export BASE24_COLOR_11_HEX="000003"
  export BASE24_COLOR_12_HEX="fe8a93"
  export BASE24_COLOR_13_HEX="ffde99"
  export BASE24_COLOR_14_HEX="b6e197"
  export BASE24_COLOR_15_HEX="74d4e0"
  export BASE24_COLOR_16_HEX="7fcdff"
  export BASE24_COLOR_17_HEX="e496fb"
fi
