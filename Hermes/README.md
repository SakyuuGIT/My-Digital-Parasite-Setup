# Hermes — Digital Parasite

A [Hermes Agent](https://hermes-agent.nousresearch.com/docs) skin based on the Digital Parasite palette.

## Installation

1. Copy `digital-parasite.yaml` into your Hermes skins folder:
   - Default: `~/.hermes/skins/`
   - Custom `HERMES_HOME`: `$HERMES_HOME/skins/`
2. Activate the skin:
   - CLI: `/skin digital-parasite`
   - Or set `display.skin: digital-parasite` in `config.yaml`.

## Notes

- The skin is single-mode (dark). Missing values inherit from the default Hermes skin.
- The `customCSS` block injects Digital Parasite colors into the Hermes Desktop GUI (chat background and sidebar) and forces square corners (`--radius-scalar: 0`, `border-radius: 0`).
- Includes a custom spinner with faces `(✨)`, `(🎀)`, `(⚡)` and thinking verbs (pulsing, infecting, glitching, parasiting, morphing, clinking).
- Hermes 1.0 redesign ("portal" shell): the `customCSS` block also re-points the shell's own palette primitives (`--portal-raw-*`) at the Digital Parasite colors and sets its corner radii to 0 (`--portal-radius-*`), because the redesigned UI ignores the skin's accent on its own. Apply with `hermes skin use <name>`; the change is live within about a second.
- Two details the global `border-radius: 0` cannot reach are handled explicitly: the pink outline of the open agent card in the sidebar (an SVG rectangle, squared through its `rx` / `ry` properties) and the composer's **Send**, **Talk to Hermes** and **Stop** buttons (the shell forces them round with an `!important` rule, so the skin matches its selector with more weight).

Based on the Hermes skin system — see [CONTRIBUTING.md](https://github.com/NousResearch/hermes-agent/blob/main/CONTRIBUTING.md#adding-a-skin--theme).

---

Adapted and maintained by **Sakyuu**. Original work by the respective authors credited above.
