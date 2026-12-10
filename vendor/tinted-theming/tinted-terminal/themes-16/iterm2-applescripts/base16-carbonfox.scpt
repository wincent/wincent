(*
    base16 carbonfox
    Scheme author: EdenEast (https://github.com/EdenEast)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {5654, 5654, 5654}
        set foreground color to {62194, 62708, 63736}

        -- Set ANSI Colors
        set ANSI black color to {5654, 5654, 5654}
        set ANSI red color to {61166, 21331, 38550}
        set ANSI green color to {9509, 48830, 27242}
        set ANSI yellow color to {2056, 48573, 47802}
        set ANSI blue color to {30840, 43433, 65535}
        set ANSI magenta color to {48830, 38293, 65535}
        set ANSI cyan color to {13107, 45489, 65535}
        set ANSI white color to {62194, 62708, 63736}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {18504, 18504, 18504}
        set ANSI bright red color to {61166, 21331, 38550}
        set ANSI bright green color to {9509, 48830, 27242}
        set ANSI bright yellow color to {2056, 48573, 47802}
        set ANSI bright blue color to {30840, 43433, 65535}
        set ANSI bright magenta color to {48830, 38293, 65535}
        set ANSI bright cyan color to {13107, 45489, 65535}
        set ANSI bright white color to {58596, 58596, 58853}
    end tell
end tell
