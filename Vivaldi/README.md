# Vivaldi — Digital Parasite

A square Digital Parasite setup for [Vivaldi](https://vivaldi.com/): a CSS modification that removes every rounded corner of the browser interface, plus a settings recipe for a lean Vivaldi (no mail, calendar, feeds, workspaces, status bar or side-panel clutter). Vivaldi's interface is built with web technology, so it can be styled the way Zen and Firefox are, which is not possible in other Chromium browsers.

## Installation

1. Install Vivaldi (for example `winget install --id Vivaldi.Vivaldi`).
2. Open `vivaldi://experiments`, enable **Allow for using CSS modifications**, and restart Vivaldi.
3. Open **Settings → Appearance → Custom UI Modifications**, select this folder, and restart again.
4. Create a theme in **Settings → Themes** (dark, flat, no background image, **Corner Rounding** set to 0) using the Digital Parasite colors, and turn **Theme Schedule** off, otherwise the system dark theme replaces yours.
5. Turn off the extras you do not want: **Settings → General → Productivity Features** (Mail, Calendar and Feeds), the status bar, and the panel toolbar items.

## Notes

- `digital-parasite.css` sets Vivaldi's `--radius` variables to 0 and forces `border-radius: 0` on every interface element. It styles the interface only, not web pages.
- Operating-system menus and the window frame are drawn by Windows; use the Windhawk mod that disables rounded corners for those.
- The side panel strip is shown and hidden with Vivaldi's own **Toggle Side Panel** command (`F4`). To also use `Ctrl+Shift+S`, open **Settings → Keyboard → Shortcuts**, add it to *Toggle Side Panel*, and remove it from *Toggle Status Bar*, which uses it by default.
- Vivaldi keeps the CSS folder path in its profile, so updates keep the modification.

---

Adapted and maintained by **Sakyuu**. Original work by the respective authors credited above.
