> **Fork notice (Sakyuu).** This folder is a copy of [slnnzmtl/soundcloud-ui-toolkit](https://github.com/slnnzmtl/soundcloud-ui-toolkit) (MIT, upstream commit `eb6c02d`, v1.5.4).
> The only changes are two colour presets added to the theme catalog: **Trachyte Capricorn** and **Digital Parasite** (`shared/tokens.css`, `shared/settings/catalogs.js`, plus the preset count in `scripts/settings.test.mjs`). No layout, rounding or behaviour rule was touched. The upstream test suite passes (62/62).
> Install: `chrome://extensions` → Developer mode → **Load unpacked** → select this folder, then pick the preset in the popup under *Appearance* (Style / Accent groups).

# SoundCloud UI Toolkit

A dependency-free Chromium Manifest V3 extension that customizes SoundCloud's
layout, queue, listen-page hero, appearance, and rounding. Settings live in a
toolbar popup control center; every feature defaults on after install. Supported
browsers: Chrome, Edge, Opera, and Brave (Chrome 121+ or equivalent). Firefox
and Safari are not supported.

### What’s new in 1.5.4

- **Cover matching** — new Hero background style that tints the hero from the current track

### What’s new in 1.5.2

- **Cover matching** — tints from on-page track artwork, or (after an optional sndcdn permission) playlist/listen-hero CSS artwork fetched in the background worker
- **Theme presets set hero styles** — Classic / Style / Homage use cover matching + accent elements; Accent themes use accent for both
- **SPA and iframe sampling** — cover tint follows the current page on back navigation and when opening a track from a playlist in the iframe player

### What’s new in 1.5.1

- **Hide avatar placeholder** — optional Hero toggle; hides profile header avatars that have no uploaded image (detected via missing inline `background-image`, not placeholder class alone)

### What’s new in 1.5.0

- **Theme catalog** — swatch theme select with more presets (Style + Homage expansions); two-column control center under Chrome’s 800×600 popup cap
- **Hide artist tools** — optional layout toggle to hide credit tracker, alerts, sidebar/header upsells, and quota meter
- **Rounding** — classic select with `small` / `medium` / `large` / `xlarge` (legacy `sm`–`xl` still migrate)
- **Font** — categorized Google Font picker for SoundCloud and popup preview

### What’s new in 1.4.2

- **Hero section** — Background style (Default / Accent / Text / Transparent) replaces the old accent-backdrop toggle
- **Elements style** — tint canvas waveforms, hero title, and player play icon (Default / Accent / Text); bottom progress bar stays theme accent

### What’s new in 1.4.1

- **Player iframe after SPA** — restore layout classes when SoundCloud rewrites `html` on in-app navigation (including Default theme, which has no `scx-theme` class)
- **Statistics unblur** — clears the backdrop blur on track stats cards so plays / likes / reposts stay readable when Enabled is on

### What’s new in 1.4.0

- **Accent hero backdrop** — optional accent gradient and blur on track / listen heroes
- **Enlarged listen hero** — taller artwork band at wide viewports when Enlarged layout is on
- **Master switch hardening** — all SoundCloud overrides require `html.scx-enabled`, so Enabled off restores stock UI even if a feature class leaks
- Feature toggles (Enabled, layout, queue, hero backdrop) default **on** after install

### What’s new in 1.3.0

- **Custom themes** — pick four source colors in the control center; derived tokens apply live on SoundCloud
- **Saved custom presets** — store and rename up to six custom palettes; switch without losing Default / catalog presets
- Live preview in the popup chrome while editing

## Install locally

1. Open the extensions page for your browser:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
   - Brave: `brave://extensions`
   - Opera: `opera://extensions`
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this directory.
5. Open or reload `https://soundcloud.com/`.

## Control center

Click the extension icon in the toolbar to open the **Control center**.

| Setting              | Default | Effect |
| -------------------- | ------- | ------ |
| Enabled              | On      | Master switch — clears all toolkit classes to restore stock SoundCloud (extension stays installed for instant re-enable) |
| Enlarged layout      | On      | Widens the main layout (`.l-container`, player UI) and enlarges listen-page hero at wide viewports (≥1200px) |
| Enlarged queue       | On      | Makes the play-queue panel larger |
| Hide artist tools    | Off     | Hides credit tracker, alerts, sidebar/header upsells, and quota meter |
| Hide avatar placeholder | On      | Hides a profile header avatar that is still the default placeholder |
| Hero background      | Accent  | Listen/track hero: Default (stock), Accent / Text gradient + blur, or Transparent |
| Elements style       | Accent  | Canvas waveforms, hero title, and player play icon: Default (stock orange), Accent, or Text (progress bar stays accent) |
| Font                 | Default | Optional Google Font override for SoundCloud and popup preview |
| Rounding             | Medium  | Corner radius for artwork, buttons, and play (`default` = native; `none` / `small` / `medium` / `large` / `xlarge`; play is circular at `xlarge`) |
| Appearance           | Default | Classic, Accent, Style, and Homage catalog themes via swatch select; saved custom presets supported |

Preferences sync via `chrome.storage.sync` and apply immediately on open
SoundCloud tabs. The control-center chrome follows the selected appearance
preset and rounding scale so you can preview them in the popup.

## Permissions

| Permission / host              | Why it is needed                                                                 |
| ------------------------------ | -------------------------------------------------------------------------------- |
| `storage`                      | Save control-center settings and sync them across browser profiles               |
| `scripting`                    | Inject layout CSS/JS into SoundCloud's same-origin player iframe after SPA loads |
| `webNavigation`                | Detect when that player iframe is created or navigated in-app                    |
| `https://soundcloud.com/*`     | Run only on SoundCloud                                                           |

## Scope

- Runs only on `https://soundcloud.com/*`.
- Layout CSS for the main app shell lives in `styles.css` (features also require
  `html.scx-enabled`).
- Appearance presets live in `shared/tokens.css` (gated by `html.scx-theme-*`).
- Rounding scale lives in `shared/tokens.css` (gated by `html.scx-radius-*`);
  SoundCloud mapping for theme and radius lives in `themes.css` under
  `html.scx-enabled`.
- Player iframe layout lives in `iframe-player.css` (also injected by
  `background.js` when frames appear after the parent page has loaded).
- Uses semantic class names where possible to reduce breakage when SoundCloud
  deploys new asset hashes.

Developer notes: `SELECTORS.md` (selector map) and `snapshots/` (normalized
browser-rendered DOM trees) are for maintenance only and are excluded from the
store package. Refresh route snapshots with `npm install --include=dev` and
`npm run snapshot:dom`. Preset catalog lives in `shared/tokens.css`
and `THEME_GROUPS` / `RADII` in `shared/settings/catalogs.js`. SoundCloud token mapping
lives in `themes.css`.

## Publishing

See [`store/LISTING.md`](store/LISTING.md) for Chrome Web Store listing copy,
privacy answers, screenshots, and packaging steps. Build a store zip with:

```bash
./scripts/pack.sh
```

Privacy policy: [`PRIVACY.md`](PRIVACY.md).
