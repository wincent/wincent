(*
    base16 nightfox
    Scheme author: EdenEast (https://github.com/EdenEast)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {6425, 8995, 12336}
        set foreground color to {52685, 52942, 53199}

        -- Set ANSI Colors
        set ANSI black color to {6425, 8995, 12336}
        set ANSI red color to {51657, 20303, 28013}
        set ANSI green color to {33153, 45746, 39578}
        set ANSI yellow color to {56283, 49344, 29812}
        set ANSI blue color to {29041, 40092, 54998}
        set ANSI magenta color to {40349, 31097, 54998}
        set ANSI cyan color to {25443, 52685, 53199}
        set ANSI white color to {52685, 52942, 53199}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {22359, 22616, 24672}
        set ANSI bright red color to {51657, 20303, 28013}
        set ANSI bright green color to {33153, 45746, 39578}
        set ANSI bright yellow color to {56283, 49344, 29812}
        set ANSI bright blue color to {29041, 40092, 54998}
        set ANSI bright magenta color to {40349, 31097, 54998}
        set ANSI bright cyan color to {25443, 52685, 53199}
        set ANSI bright white color to {58596, 58596, 58853}
    end tell
end tell
