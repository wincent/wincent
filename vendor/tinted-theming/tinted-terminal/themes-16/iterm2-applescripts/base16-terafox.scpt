(*
    base16 terafox
    Scheme author: EdenEast (https://github.com/EdenEast)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {5397, 9509, 10280}
        set foreground color to {59110, 60138, 60138}

        -- Set ANSI Colors
        set ANSI black color to {5397, 9509, 10280}
        set ANSI red color to {59624, 23644, 20817}
        set ANSI green color to {31354, 42148, 41377}
        set ANSI yellow color to {65021, 42148, 32639}
        set ANSI blue color to {23130, 37779, 43690}
        set ANSI magenta color to {44461, 23644, 31868}
        set ANSI cyan color to {41377, 52685, 55512}
        set ANSI white color to {59110, 60138, 60138}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {20046, 20817, 22359}
        set ANSI bright red color to {59624, 23644, 20817}
        set ANSI bright green color to {31354, 42148, 41377}
        set ANSI bright yellow color to {65021, 42148, 32639}
        set ANSI bright blue color to {23130, 37779, 43690}
        set ANSI bright magenta color to {44461, 23644, 31868}
        set ANSI bright cyan color to {41377, 52685, 55512}
        set ANSI bright white color to {61166, 61166, 61166}
    end tell
end tell
