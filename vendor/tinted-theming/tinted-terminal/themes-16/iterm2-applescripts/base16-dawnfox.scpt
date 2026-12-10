(*
    base16 dawnfox
    Scheme author: EdenEast (https://github.com/EdenEast)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {64250, 62708, 60909}
        set foreground color to {22359, 21074, 31097}

        -- Set ANSI Colors
        set ANSI black color to {64250, 62708, 60909}
        set ANSI red color to {46260, 25443, 31354}
        set ANSI green color to {24929, 34695, 29812}
        set ANSI yellow color to {60138, 40349, 13364}
        set ANSI blue color to {10280, 26985, 33667}
        set ANSI magenta color to {37008, 31354, 43433}
        set ANSI cyan color to {22102, 38036, 40863}
        set ANSI white color to {22359, 21074, 31097}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {24415, 22102, 38293}
        set ANSI bright red color to {46260, 25443, 31354}
        set ANSI bright green color to {24929, 34695, 29812}
        set ANSI bright yellow color to {60138, 40349, 13364}
        set ANSI bright blue color to {10280, 26985, 33667}
        set ANSI bright magenta color to {37008, 31354, 43433}
        set ANSI bright cyan color to {22102, 38036, 40863}
        set ANSI bright white color to {59110, 60395, 62451}
    end tell
end tell
