(*
    base16 Penumbra Dark Contrast Plus
    Scheme author: Neal McKee (https://github.com/nealmckee/penumbra)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {7453, 8224, 9252}
        set foreground color to {39321, 39321, 39321}

        -- Set ANSI Colors
        set ANSI black color to {7453, 8224, 9252}
        set ANSI red color to {52685, 27499, 30326}
        set ANSI green color to {22616, 41120, 24929}
        set ANSI yellow color to {41891, 38807, 8224}
        set ANSI blue color to {0, 36751, 50886}
        set ANSI magenta color to {32125, 33410, 49344}
        set ANSI cyan color to {0, 39064, 38036}
        set ANSI white color to {39321, 39321, 39321}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {23387, 23901, 25186}
        set ANSI bright red color to {52685, 27499, 30326}
        set ANSI bright green color to {22616, 41120, 24929}
        set ANSI bright yellow color to {41891, 38807, 8224}
        set ANSI bright blue color to {0, 36751, 50886}
        set ANSI bright magenta color to {32125, 33410, 49344}
        set ANSI bright cyan color to {0, 39064, 38036}
        set ANSI bright white color to {61423, 59624, 56797}
    end tell
end tell
