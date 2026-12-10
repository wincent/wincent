(*
    base16 duskfox
    Scheme author: EdenEast (https://github.com/EdenEast)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {8995, 8481, 13878}
        set foreground color to {57568, 57054, 62708}

        -- Set ANSI Colors
        set ANSI black color to {8995, 8481, 13878}
        set ANSI red color to {60395, 28527, 37522}
        set ANSI green color to {41891, 48830, 35980}
        set ANSI yellow color to {63222, 49601, 30583}
        set ANSI blue color to {22102, 40863, 47802}
        set ANSI magenta color to {50372, 42919, 59367}
        set ANSI cyan color to {40092, 53199, 55512}
        set ANSI white color to {57568, 57054, 62708}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {18247, 16448, 32125}
        set ANSI bright red color to {60395, 28527, 37522}
        set ANSI bright green color to {41891, 48830, 35980}
        set ANSI bright yellow color to {63222, 49601, 30583}
        set ANSI bright blue color to {22102, 40863, 47802}
        set ANSI bright magenta color to {50372, 42919, 59367}
        set ANSI bright cyan color to {40092, 53199, 55512}
        set ANSI bright white color to {58082, 57568, 63479}
    end tell
end tell
