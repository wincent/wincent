(*
    base24 Penumbra Dark
    Scheme author: Neal McKee (https://github.com/nealmckee/penumbra)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {11308, 11822, 12593}
        set foreground color to {35723, 35723, 35723}

        -- Set ANSI Colors
        set ANSI black color to {11308, 11822, 12593}
        set ANSI red color to {47802, 24929, 27242}
        set ANSI green color to {20303, 37265, 22616}
        set ANSI yellow color to {38036, 35466, 7453}
        set ANSI blue color to {0, 33153, 46260}
        set ANSI magenta color to {29041, 30326, 44718}
        set ANSI cyan color to {0, 35209, 34438}
        set ANSI white color to {35723, 35723, 35723}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {24158, 24672, 25443}
        set ANSI bright red color to {47802, 24929, 27242}
        set ANSI bright green color to {20303, 37265, 22616}
        set ANSI bright yellow color to {38036, 35466, 7453}
        set ANSI bright blue color to {0, 33153, 46260}
        set ANSI bright magenta color to {40092, 26471, 41377}
        set ANSI bright cyan color to {0, 35209, 34438}
        set ANSI bright white color to {61423, 59624, 56797}
    end tell
end tell
