(*
    base16 dayfox
    Scheme author: EdenEast (https://github.com/EdenEast)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {63222, 62194, 61166}
        set foreground color to {15677, 11051, 23130}

        -- Set ANSI Colors
        set ANSI black color to {63222, 62194, 61166}
        set ANSI red color to {42405, 8738, 12079}
        set ANSI green color to {14649, 26728, 18247}
        set ANSI yellow color to {44204, 21588, 514}
        set ANSI blue color to {10280, 18504, 43433}
        set ANSI magenta color to {28270, 13107, 52942}
        set ANSI cyan color to {10280, 31097, 32896}
        set ANSI white color to {15677, 11051, 23130}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {21331, 19532, 17733}
        set ANSI bright red color to {42405, 8738, 12079}
        set ANSI bright green color to {14649, 26728, 18247}
        set ANSI bright yellow color to {44204, 21588, 514}
        set ANSI bright blue color to {10280, 18504, 43433}
        set ANSI bright magenta color to {28270, 13107, 52942}
        set ANSI bright cyan color to {10280, 31097, 32896}
        set ANSI bright white color to {62708, 60652, 59110}
    end tell
end tell
