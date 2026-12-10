(*
    base24 Penumbra Light
    Scheme author: Neal McKee (https://github.com/nealmckee/penumbra)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {61423, 59624, 56797}
        set foreground color to {35723, 35723, 35723}

        -- Set ANSI Colors
        set ANSI black color to {61423, 59624, 56797}
        set ANSI red color to {48059, 25186, 27499}
        set ANSI green color to {20560, 37522, 22873}
        set ANSI yellow color to {38293, 35466, 7196}
        set ANSI blue color to {0, 33410, 46517}
        set ANSI magenta color to {29041, 30583, 45232}
        set ANSI cyan color to {0, 35466, 34695}
        set ANSI white color to {35723, 35723, 35723}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {46260, 45489, 44461}
        set ANSI bright red color to {48059, 25186, 27499}
        set ANSI bright green color to {20560, 37522, 22873}
        set ANSI bright yellow color to {38293, 35466, 7196}
        set ANSI bright blue color to {0, 33410, 46517}
        set ANSI bright magenta color to {40349, 26728, 41634}
        set ANSI bright cyan color to {0, 35466, 34695}
        set ANSI bright white color to {11308, 11822, 12593}
    end tell
end tell
