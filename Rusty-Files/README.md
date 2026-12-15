# Rusty Files — Digital Parasite

A Digital Parasite theme folder for [Rusty Files](https://github.com/gelenmedya/rustyfiles), the Windows file manager. It recolors the window, sidebar, tabs, selection and context menus, and ships neon rose folder and file icons.

## Installation

1. Copy the `Digital Parasite` folder into `%APPDATA%\rustyfiles\themes\`.
2. In Rusty Files, go to **Settings → Appearance → Theme folder** and select **Digital Parasite**.
3. Set **Background material** to **Solid**, otherwise Mica / HyperGlass keep parts of the background see-through.
4. For context menus that follow the theme, set `menu_material = "solid"` in `%APPDATA%\rustyfiles\settings.toml` (the default `automatic` draws a fixed grey blur the theme cannot colour), then restart Rusty Files.

## Notes

- Dark mode only (`[dark]` table in `theme.toml`). Keys that are not set keep the app's own values.
- `icons/folder.svg` and `icons/file.svg` replace the default folder and file icons. Executable and shortcut icons are left untouched.
- The folder and file icons are drawn with square corners and mitered joins. A Rusty Files theme cannot change the app's own corner radius (cards, tiles, menus and buttons use fixed radii built into the app), so those stay slightly rounded; the same theme folder serves both the square and the rounded variants.
- The Dock (taskbar replacement) is not themed here and is best left off if you stream, since OBS and audio tools rely on the Windows taskbar and tray.

## Credits

- **Rusty Files:** [gelenmedya/rustyfiles](https://github.com/gelenmedya/rustyfiles)

---

Adapted and maintained by **Sakyuu**. Original work by the respective authors credited above.
