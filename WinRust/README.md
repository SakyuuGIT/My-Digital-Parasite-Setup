# WinRust

Digital Parasite for [WinRust](https://github.com/Lemxy/WinRust) (taskbar, file manager, search and Task Manager written in Rust).

WinRust has no theme files: its look is a style plus seven colours (`bg`, `line`, `hover`, `active`, `accent`, `text`, `dim`) stored in `%ProgramData%\WinRust\`. WinRust re-reads them every second, so nothing needs a rebuild or a restart.

## What you get

- **Digital Parasite**: square corners, monospace (WinRust's *Terminal* style) with the Digital Parasite colours. This is the active one.
- **Digital Parasite Rounded**: the *Ruby* style (rounded) with the same colours.
- A one-pixel accent line on the edge of the bar facing the windows. WinRust already draws that hairline with the `line` colour, so setting `line` to the accent is all it takes.

Both are saved as templates: **Bar settings > Theme** lists them.

## Install

1. Install WinRust and run it once.
2. Copy `palette.example.txt` to `palette.local.txt` and fill in the seven colours as `RRGGBB`. The file is git-ignored: the palette is not published.
3. Run:

```powershell
powershell -ExecutionPolicy Bypass -File .\Apply-DigitalParasite.ps1
```

Add `-Rounded` to activate the rounded variant instead of the square one.

## Undo

Bar settings > Theme > reset colours, then pick the *Normal* style. The script only writes `style.txt`, `colors.txt`, `bar-opacity.txt` and `themes.txt` in `%ProgramData%\WinRust\`.

## Notes

- WinRust changes colours and shapes only, not icons.
- WinRust is unsigned and replaces the Windows shell; read its warnings and try it in a VM first.
