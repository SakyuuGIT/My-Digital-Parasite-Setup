# Visual Studio Code — Digital Parasite

Instructions for using the Digital Parasite color customizations in Visual Studio Code.

## Installation (manual)

This repository provides a `settings.json` with the Digital Parasite color customizations. To apply them:

1. Open VS Code.
2. Open the Command Palette (`Ctrl + Shift + P`) and select **Preferences: Open User Settings (JSON)**.
3. Merge the contents of `settings.json` from this folder into your `settings.json`.
4. Reload VS Code if needed.

## Manual setup

Alternatively, add the following to your `settings.json`:

```json
{
  "editor.fontFamily": "JetBrains Mono, Consolas, monospace",
  "editor.fontSize": 13
}
```

## Notes

This is not a standalone color theme: the customizations apply on top of whichever
theme is active.

---

Adapted and maintained by **Sakyuu**. Original work by the respective authors credited above.
