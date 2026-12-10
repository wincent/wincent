(*
    base24 Penumbra Dark Contrast Plus Plus
    Scheme author: Neal McKee (https://github.com/nealmckee/penumbra)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {4112, 4883, 5911}
        set foreground color to {43433, 43433, 43433}

        -- Set ANSI Colors
        set ANSI black color to {4112, 4883, 5911}
        set ANSI red color to {57825, 30583, 33410}
        set ANSI green color to {25186, 45232, 27756}
        set ANSI yellow color to {46260, 42919, 9252}
        set ANSI blue color to {0, 40606, 56283}
        set ANSI magenta color to {35466, 37008, 54484}
        set ANSI cyan color to {0, 43176, 42148}
        set ANSI white color to {43433, 43433, 43433}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {22359, 23387, 25186}
        set ANSI bright red color to {57825, 30583, 33410}
        set ANSI bright green color to {25186, 45232, 27756}
        set ANSI bright yellow color to {46260, 42919, 9252}
        set ANSI bright blue color to {0, 40606, 56283}
        set ANSI bright magenta color to {48830, 32639, 50372}
        set ANSI bright cyan color to {0, 43176, 42148}
        set ANSI bright white color to {61166, 59624, 56797}
    end tell
end tell
