(*
    base16 Stranger Theme Dimension X
    Scheme author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {7710, 6682, 6682}
        set foreground color to {59624, 54741, 54741}

        -- Set ANSI Colors
        set ANSI black color to {7710, 6682, 6682}
        set ANSI red color to {65535, 27499, 27499}
        set ANSI green color to {36751, 44718, 32382}
        set ANSI yellow color to {53713, 39578, 26214}
        set ANSI blue color to {50886, 30840, 56797}
        set ANSI magenta color to {65535, 21845, 43690}
        set ANSI cyan color to {32639, 46517, 45232}
        set ANSI white color to {59624, 54741, 54741}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {39578, 31868, 31868}
        set ANSI bright red color to {65535, 27499, 27499}
        set ANSI bright green color to {36751, 44718, 32382}
        set ANSI bright yellow color to {53713, 39578, 26214}
        set ANSI bright blue color to {50886, 30840, 56797}
        set ANSI bright magenta color to {65535, 21845, 43690}
        set ANSI bright cyan color to {32639, 46517, 45232}
        set ANSI bright white color to {65535, 65535, 65535}
    end tell
end tell
