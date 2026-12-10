(*
    base16 Stranger Theme Hawkins
    Scheme author: Stranger Theme (https://github.com/stranger-theme/stranger-theme)
    Template author: Tinted Theming (https://github.com/tinted-theming)
*)
tell application "iTerm2"
    tell current session of current window
        set background color to {11308, 8738, 6168}
        set foreground color to {59624, 56540, 51400}

        -- Set ANSI Colors
        set ANSI black color to {11308, 8738, 6168}
        set ANSI red color to {49087, 24929, 27242}
        set ANSI green color to {41891, 48830, 35980}
        set ANSI yellow color to {60395, 52171, 35723}
        set ANSI blue color to {33153, 41377, 49601}
        set ANSI magenta color to {46260, 36494, 44461}
        set ANSI cyan color to {34952, 49344, 53456}
        set ANSI white color to {59624, 56540, 51400}

        -- Set Bright ANSI Colors
        set ANSI bright black color to {40606, 34695, 26214}
        set ANSI bright red color to {49087, 24929, 27242}
        set ANSI bright green color to {41891, 48830, 35980}
        set ANSI bright yellow color to {60395, 52171, 35723}
        set ANSI bright blue color to {33153, 41377, 49601}
        set ANSI bright magenta color to {46260, 36494, 44461}
        set ANSI bright cyan color to {34952, 49344, 53456}
        set ANSI bright white color to {65535, 65535, 65535}
    end tell
end tell
