#!/usr/bin/env sh
# tinted-shell (https://github.com/tinted-theming/tinted-shell)
# Scheme name: Stranger Theme The Lab
# Scheme author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
# Template author: Tinted Theming (https://github.com/tinted-theming)
export BASE24_THEME="stranger-theme-the-lab"

color00="1a/1d/26" # Base 00 - Black
color01="ff/41/36" # Base 08 - Red
color02="2e/cc/40" # Base 0B - Green
color03="ff/dc/00" # Base 0A - Yellow
color04="7f/db/ff" # Base 0D - Blue
color05="b1/0d/c9" # Base 0E - Magenta
color06="39/cc/cc" # Base 0C - Cyan
color07="e0/e5/ec" # Base 05 - White
color08="73/87/9c" # Base 03 - Bright Black
color09="ff/5f/54" # Base 12 - Bright Red
color10="4c/ea/5e" # Base 14 - Bright Green
color11="ff/fa/1e" # Base 13 - Bright Yellow
color12="9d/f9/ff" # Base 16 - Bright Blue
color13="cf/2b/e7" # Base 17 - Bright Magenta
color14="57/ea/ea" # Base 15 - Bright Cyan
color15="ff/ff/ff" # Base 07 - Bright White
color16="ff/85/1b" # Base 09
color17="d7/5d/00" # Base 0F
color18="2e/31/3a" # Base 01
color19="3c/3f/48" # Base 02
color20="b0/b5/bc" # Base 04
color21="ec/f1/f8" # Base 06
color_foreground="e0/e5/ec" # Base 05
color_background="1a/1d/26" # Base 00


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
  put_template_custom Pg e0e5ec # foreground
  put_template_custom Ph 1a1d26 # background
  put_template_custom Pi e0e5ec # bold color
  put_template_custom Pj 3c3f48 # selection color
  put_template_custom Pk e0e5ec # selected text color
  put_template_custom Pl e0e5ec # cursor
  put_template_custom Pm 1a1d26 # cursor text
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
  export BASE24_COLOR_00_HEX="1a1d26"
  export BASE24_COLOR_01_HEX="2e313a"
  export BASE24_COLOR_02_HEX="3c3f48"
  export BASE24_COLOR_03_HEX="73879c"
  export BASE24_COLOR_04_HEX="b0b5bc"
  export BASE24_COLOR_05_HEX="e0e5ec"
  export BASE24_COLOR_06_HEX="ecf1f8"
  export BASE24_COLOR_07_HEX="ffffff"
  export BASE24_COLOR_08_HEX="ff4136"
  export BASE24_COLOR_09_HEX="ff851b"
  export BASE24_COLOR_0A_HEX="ffdc00"
  export BASE24_COLOR_0B_HEX="2ecc40"
  export BASE24_COLOR_0C_HEX="39cccc"
  export BASE24_COLOR_0D_HEX="7fdbff"
  export BASE24_COLOR_0E_HEX="b10dc9"
  export BASE24_COLOR_0F_HEX="d75d00"
  export BASE24_COLOR_10_HEX="10131c"
  export BASE24_COLOR_11_HEX="060912"
  export BASE24_COLOR_12_HEX="ff5f54"
  export BASE24_COLOR_13_HEX="fffa1e"
  export BASE24_COLOR_14_HEX="4cea5e"
  export BASE24_COLOR_15_HEX="57eaea"
  export BASE24_COLOR_16_HEX="9df9ff"
  export BASE24_COLOR_17_HEX="cf2be7"
fi
