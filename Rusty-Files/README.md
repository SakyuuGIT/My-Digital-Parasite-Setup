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
- The folder and file icons are drawn with square corners and mitered joins. A theme cannot change the app's own corner radius, so for a fully square interface (tiles, buttons, tabs, menus, pills) see **Square build** below.
- The Dock (taskbar replacement) is not themed here and is best left off if you stream, since OBS and audio tools rely on the Windows taskbar and tray.

## Square build

Rusty Files draws every rounded corner in its GPU shader, so square corners need a rebuilt app. `Square-Build/square-corners.patch` makes the shader return a radius of zero (one line), which squares every corner at once.

1. Clone [gelenmedya/rustyfiles](https://github.com/gelenmedya/rustyfiles) at the tag you run (tested on `v1.2.2`) and its GPUI fork [gelenmedya/gpui-pre-windows](https://github.com/gelenmedya/gpui-pre-windows) at the revision pinned in the app's `Cargo.toml`.
2. Apply the patch inside the GPUI fork: `git apply --ignore-whitespace square-corners.patch` (the shader file uses CRLF line endings).
3. In the app's `Cargo.toml`, point `gpui-pre-windows` in `[patch.crates-io]` at that local folder.
4. Build with `cargo build --release -p rf-app --bin rustyfiles` (Rust, MSVC Build Tools and the Windows SDK for `fxc.exe`; about 15 minutes).
5. Close Rusty Files, back up `%LOCALAPPDATA%\rustyfiles\current\rustyfiles.exe`, and replace it with the new binary.

An app update (Velopack) replaces the binary and brings the rounded corners back: rebuild after updating.

This is a workaround: a native corner-roundness option is planned upstream (see [issue #3114](https://github.com/gelenmedya/rustyfiles/issues/3114)).

## Credits

- **Rusty Files:** [gelenmedya/rustyfiles](https://github.com/gelenmedya/rustyfiles)

---

Adapted and maintained by **Sakyuu**. Original work by the respective authors credited above.
