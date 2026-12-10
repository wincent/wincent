(*
    base16 Stranger Theme Upside Down
    Scheme author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {3341, 4369, 5911}
        set foreground color to {63736, 63736, 62194}

        -- Set ANSI Colors
        set ANSI black color to {3341, 4369, 5911}
        set ANSI red color to {57568, 27756, 30069}
        set ANSI green color to {39064, 50115, 31097}
        set ANSI yellow color to {58853, 49344, 31611}
        set ANSI blue color to {24929, 44975, 61423}
        set ANSI magenta color to {50886, 30840, 56797}
        set ANSI cyan color to {22102, 46774, 49858}
        set ANSI white color to {63736, 63736, 62194}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {31354, 33924, 38293}
        set ANSI bright red color to {57568, 27756, 30069}
        set ANSI bright green color to {39064, 50115, 31097}
        set ANSI bright yellow color to {58853, 49344, 31611}
        set ANSI bright blue color to {24929, 44975, 61423}
        set ANSI bright magenta color to {50886, 30840, 56797}
        set ANSI bright cyan color to {22102, 46774, 49858}
        set ANSI bright white color to {65535, 65535, 65535}
    end tell
end tell
