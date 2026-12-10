(*
    base24 Stranger Theme Tigers
    Scheme author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {6168, 7710, 6168}
        set foreground color to {62965, 62965, 62965}

        -- Set ANSI Colors
        set ANSI black color to {6168, 7710, 6168}
        set ANSI red color to {52428, 26214, 26214}
        set ANSI green color to {46517, 48573, 26728}
        set ANSI yellow color to {61680, 50886, 29812}
        set ANSI blue color to {33153, 41634, 48830}
        set ANSI magenta color to {45746, 38036, 48059}
        set ANSI cyan color to {35466, 48830, 47031}
        set ANSI white color to {62965, 62965, 62965}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {30069, 35209, 30069}
        set ANSI bright red color to {60138, 33924, 33924}
        set ANSI bright green color to {54227, 56283, 34438}
        set ANSI bright yellow color to {65535, 58596, 37522}
        set ANSI bright blue color to {40863, 49344, 56540}
        set ANSI bright magenta color to {53456, 45746, 55769}
        set ANSI bright cyan color to {43176, 56540, 54741}
        set ANSI bright white color to {65535, 65535, 65535}
    end tell
end tell
