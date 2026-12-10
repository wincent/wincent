(*
    base24 Stranger Theme The Lab
    Scheme author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {6682, 7453, 9766}
        set foreground color to {57568, 58853, 60652}

        -- Set ANSI Colors
        set ANSI black color to {6682, 7453, 9766}
        set ANSI red color to {65535, 16705, 13878}
        set ANSI green color to {11822, 52428, 16448}
        set ANSI yellow color to {65535, 56540, 0}
        set ANSI blue color to {32639, 56283, 65535}
        set ANSI magenta color to {45489, 3341, 51657}
        set ANSI cyan color to {14649, 52428, 52428}
        set ANSI white color to {57568, 58853, 60652}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {29555, 34695, 40092}
        set ANSI bright red color to {65535, 24415, 21588}
        set ANSI bright green color to {19532, 60138, 24158}
        set ANSI bright yellow color to {65535, 64250, 7710}
        set ANSI bright blue color to {40349, 63993, 65535}
        set ANSI bright magenta color to {53199, 11051, 59367}
        set ANSI bright cyan color to {22359, 60138, 60138}
        set ANSI bright white color to {65535, 65535, 65535}
    end tell
end tell
