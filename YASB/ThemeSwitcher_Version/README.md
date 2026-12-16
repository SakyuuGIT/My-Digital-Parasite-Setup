# YASB — Okinami — theme switcher variant

A variant of the [YASB (Okinami)](../README.md) bar that adds theme-switcher entries (they call a PowerShell script from the upstream project).

## What is different

- `config.yaml` and `styles.css` are alternatives to the files one level up; use them instead of those, not together with them.
- The switcher entries run a `theme_switcher.ps1` script (they are written for the upstream color schemes, not for Digital Parasite) from the upstream project. That script is **not** included in this repository: take it from the upstream project linked in the parent README and place it in your YASB config folder.

## Installation

Same as the parent folder: copy `config.yaml` and `styles.css` into your YASB config folder (`~/.config/yasb`) and restart YASB. Review the script paths in `config.yaml` before use.

---

Adapted and maintained by **Sakyuu**. Original work by the respective authors credited in the parent README.
