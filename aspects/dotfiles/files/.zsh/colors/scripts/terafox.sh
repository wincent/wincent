#!/usr/bin/env sh
# tinted-shell (https://github.com/tinted-theming/tinted-shell)
# Scheme name: terafox
# Scheme author: EdenEast (https://github.com/EdenEast)
# Template author: Tinted Theming (https://github.com/tinted-theming)
export BASE24_THEME="terafox"

color00="15/25/28" # Base 00 - Black
color01="e8/5c/51" # Base 08 - Red
color02="7a/a4/a1" # Base 0B - Green
color03="fd/a4/7f" # Base 0A - Yellow
color04="5a/93/aa" # Base 0D - Blue
color05="ad/5c/7c" # Base 0E - Magenta
color06="a1/cd/d8" # Base 0C - Cyan
color07="e6/ea/ea" # Base 05 - White
color08="4e/51/57" # Base 03 - Bright Black
color09="e8/5c/51" # Base 12 - Bright Red
color10="7a/a4/a1" # Base 14 - Bright Green
color11="fd/a4/7f" # Base 13 - Bright Yellow
color12="5a/93/aa" # Base 16 - Bright Blue
color13="ad/5c/7c" # Base 17 - Bright Magenta
color14="a1/cd/d8" # Base 15 - Bright Cyan
color15="ee/ee/ee" # Base 07 - Bright White
color16="ff/83/49" # Base 09
color17="cb/79/85" # Base 0F
color18="1d/33/37" # Base 01
color19="25/41/47" # Base 02
color20="58/7b/7b" # Base 04
color21="cb/d9/d8" # Base 06
color_foreground="e6/ea/ea" # Base 05
color_background="15/25/28" # Base 00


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
  put_template_custom Pg e6eaea # foreground
  put_template_custom Ph 152528 # background
  put_template_custom Pi e6eaea # bold color
  put_template_custom Pj 254147 # selection color
  put_template_custom Pk e6eaea # selected text color
  put_template_custom Pl e6eaea # cursor
  put_template_custom Pm 152528 # cursor text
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
  export BASE24_COLOR_00_HEX="152528"
  export BASE24_COLOR_01_HEX="1d3337"
  export BASE24_COLOR_02_HEX="254147"
  export BASE24_COLOR_03_HEX="4e5157"
  export BASE24_COLOR_04_HEX="587b7b"
  export BASE24_COLOR_05_HEX="e6eaea"
  export BASE24_COLOR_06_HEX="cbd9d8"
  export BASE24_COLOR_07_HEX="eeeeee"
  export BASE24_COLOR_08_HEX="e85c51"
  export BASE24_COLOR_09_HEX="ff8349"
  export BASE24_COLOR_0A_HEX="fda47f"
  export BASE24_COLOR_0B_HEX="7aa4a1"
  export BASE24_COLOR_0C_HEX="a1cdd8"
  export BASE24_COLOR_0D_HEX="5a93aa"
  export BASE24_COLOR_0E_HEX="ad5c7c"
  export BASE24_COLOR_0F_HEX="cb7985"
  export BASE24_COLOR_10_HEX="152528"
  export BASE24_COLOR_11_HEX="152528"
  export BASE24_COLOR_12_HEX="e85c51"
  export BASE24_COLOR_13_HEX="fda47f"
  export BASE24_COLOR_14_HEX="7aa4a1"
  export BASE24_COLOR_15_HEX="a1cdd8"
  export BASE24_COLOR_16_HEX="5a93aa"
  export BASE24_COLOR_17_HEX="ad5c7c"
fi
