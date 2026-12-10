(*
    base24 Stranger Theme Starcourt
    Scheme author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {6682, 6682, 11822}
        set foreground color to {60138, 60138, 60138}

        -- Set ANSI Colors
        set ANSI black color to {6682, 6682, 11822}
        set ANSI red color to {65535, 27499, 27499}
        set ANSI green color to {0, 64250, 39578}
        set ANSI yellow color to {65535, 55255, 0}
        set ANSI blue color to {47802, 21845, 54227}
        set ANSI magenta color to {65535, 5140, 37779}
        set ANSI cyan color to {0, 52942, 53713}
        set ANSI white color to {60138, 60138, 60138}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {35980, 30583, 50115}
        set ANSI bright red color to {65535, 35209, 35209}
        set ANSI bright green color to {7710, 65535, 47288}
        set ANSI bright yellow color to {65535, 62965, 7710}
        set ANSI bright blue color to {55512, 29555, 61937}
        set ANSI bright magenta color to {65535, 12850, 45489}
        set ANSI bright cyan color to {7710, 60652, 61423}
        set ANSI bright white color to {65535, 65535, 65535}
    end tell
end tell
