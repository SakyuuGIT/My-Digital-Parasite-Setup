import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readContentSources() {
  return [
    "content/hero-cover.js",
    "content.js",
  ]
    .map((file) => fs.readFileSync(path.join(ROOT, file), "utf8"))
    .join("\n");
}

function createClassList(initial = []) {
  const set = new Set(initial);
  return {
    add(...tokens) {
      for (const token of tokens) {
        set.add(token);
      }
    },
    remove(...tokens) {
      for (const token of tokens) {
        set.delete(token);
      }
    },
    contains(token) {
      return set.has(token);
    },
    toggle(token, force) {
      if (force === true) {
        set.add(token);
        return true;
      }
      if (force === false) {
        set.delete(token);
        return false;
      }
      if (set.has(token)) {
        set.delete(token);
        return false;
      }
      set.add(token);
      return true;
    },
    toArray() {
      return [...set].sort();
    },
    forEach(callback) {
      for (const token of set) {
        callback(token);
      }
    },
    [Symbol.iterator]() {
      return set[Symbol.iterator]();
    },
  };
}

function loadScxSettings(options = {}) {
  const classList = createClassList();
  const documentElement = { classList };
  const store = options.store ?? {};
  const pageCache = options.pageCache ?? { value: null };

  const computedVars = options.computedVars ?? {};
  const context = {
    globalThis: undefined,
    self: undefined,
    document: { documentElement },
    getComputedStyle() {
      return {
        getPropertyValue(name) {
          return computedVars[name] || "";
        },
      };
    },
    localStorage: {
      getItem(key) {
        if (key !== "scxSettingsCache") {
          return null;
        }
        return pageCache.value;
      },
      setItem(key, value) {
        if (key === "scxSettingsCache") {
          pageCache.value = value;
        }
      },
    },
    chrome: {
      storage: {
        sync: {
          get(key, cb) {
            cb({ [key]: store[key] });
          },
          set(obj, cb) {
            Object.assign(store, obj);
            if (typeof cb === "function") {
              cb();
            }
          },
        },
        onChanged: {
          addListener() {},
        },
      },
    },
  };
  context.globalThis = context;
  context.self = context;

  const settingsFiles = [
    "shared/settings/catalogs.js",
    "shared/settings/apply.js",
    "shared/settings.js",
  ];
  for (const file of settingsFiles) {
    const source = fs.readFileSync(path.join(ROOT, file), "utf8");
    vm.runInNewContext(source, context, { filename: file });
  }

  return {
    ScxSettings: context.ScxSettings,
    classList,
    documentElement,
    store,
    pageCache,
  };
}

test("getSettings migrates legacy theme aliases into sync storage", async () => {
  const { ScxSettings, store } = loadScxSettings({
    store: {
      scxSettings: {
        enabled: true,
        fullWidth: true,
        enlargedQueue: true,
        hideArtistTools: false,
        hideAvatarPlaceholder: true,
        heroBackgroundStyle: "accent",
        heroWaveformStyle: "accent",
        theme: "spotify",
        radius: "large",
      },
    },
  });

  const settings = await ScxSettings.getSettings();
  assert.equal(settings.theme, "grove");
  assert.equal(store.scxSettings.theme, "grove");
  assert.equal(store.scxSettings.radius, "large");
});

test("getSettings does not rewrite storage when already canonical", async () => {
  const canonical = {
    enabled: true,
    fullWidth: true,
    enlargedQueue: true,
    hideArtistTools: false,
    hideAvatarPlaceholder: true,
    heroBackgroundStyle: "accent",
    heroWaveformStyle: "accent",
    theme: "midnight",
    radius: "medium",
    font: "default",
  };
  const { ScxSettings, store } = loadScxSettings({
    store: { scxSettings: { ...canonical } },
  });

  const before = store.scxSettings;
  await ScxSettings.getSettings();
  assert.equal(store.scxSettings, before);
  assert.deepEqual(store.scxSettings, canonical);
});

test("readPageCache rewrites local cache when theme was aliased", () => {
  const { ScxSettings, pageCache } = loadScxSettings({
    pageCache: {
      value: JSON.stringify({
        enabled: true,
        fullWidth: true,
        enlargedQueue: true,
        hideArtistTools: false,
        heroBackgroundStyle: "accent",
        heroWaveformStyle: "accent",
        theme: "lifeinvader",
        radius: "small",
      }),
    },
  });

  const settings = ScxSettings.readPageCache();
  assert.equal(settings.theme, "blood");
  assert.equal(JSON.parse(pageCache.value).theme, "blood");
});

test("sanitizeTheme maps aliases and rejects unknown ids", () => {
  const { ScxSettings } = loadScxSettings();
  assert.equal(ScxSettings.sanitizeTheme("lifeinvader"), "blood");
  assert.equal(ScxSettings.sanitizeTheme("paper"), "default");
  assert.equal(ScxSettings.sanitizeTheme("terminal"), "matrix");
  assert.equal(ScxSettings.sanitizeTheme("teal"), "tide");
  assert.equal(ScxSettings.sanitizeTheme("liquid"), "frost");
  assert.equal(ScxSettings.sanitizeTheme("spotify"), "grove");
  assert.equal(ScxSettings.sanitizeTheme("mimi"), "blush");
  assert.equal(ScxSettings.sanitizeTheme("midnight"), "midnight");
  assert.equal(ScxSettings.sanitizeTheme("custom"), "custom");
  assert.equal(ScxSettings.sanitizeTheme("not-a-theme"), "default");
  assert.equal(ScxSettings.sanitizeTheme(undefined), "default");
  assert.equal(ScxSettings.sanitizeTheme("c_abc123"), "default");
  assert.equal(
    ScxSettings.sanitizeTheme("c_abc123", [
      {
        id: "c_abc123",
        label: "Custom 1",
        palette: ScxSettings.DEFAULT_CUSTOM_PALETTE,
      },
    ]),
    "c_abc123"
  );
});

test("normalizeHexColor accepts common forms and rejects invalid input", () => {
  const { ScxSettings } = loadScxSettings();
  assert.equal(ScxSettings.normalizeHexColor("#abc"), "#aabbcc");
  assert.equal(ScxSettings.normalizeHexColor("ABC"), "#aabbcc");
  assert.equal(ScxSettings.normalizeHexColor("#0b0d12"), "#0b0d12");
  assert.equal(ScxSettings.normalizeHexColor("#0b0d12ff"), "#0b0d12");
  assert.equal(ScxSettings.normalizeHexColor("not-a-color"), null);
  assert.equal(ScxSettings.normalizeHexColor(""), null);
});

test("derivePalette builds deterministic supporting tokens", () => {
  const { ScxSettings } = loadScxSettings();
  const palette = ScxSettings.derivePalette({
    background: "#0b0d12",
    surface: "#141821",
    text: "#f5f7fb",
    accent: "#ff5500",
  });
  assert.equal(palette["--scx-background"], "#0b0d12");
  assert.equal(palette["--scx-accent"], "#ff5500");
  assert.equal(palette["--scx-color-scheme"], "dark");
  assert.match(palette["--scx-surface-rgb"], /^\d+, \d+, \d+$/);
  assert.match(palette["--scx-overlay"], /^rgb\(/);
  assert.match(palette["--scx-scrollbar"], /^rgb\(/);
  assert.equal(palette["--scx-waveform-filter"], "none");
  assert.match(palette["--scx-waveform-filter-text"], /hue-rotate/);
});

test("derivePalette sets waveform filter from accent", () => {
  const { ScxSettings } = loadScxSettings();
  const stock = ScxSettings.derivePalette({
    background: "#0b0d12",
    surface: "#141821",
    text: "#f5f7fb",
    accent: "#ff5500",
  });
  assert.equal(stock["--scx-waveform-filter"], "none");
  assert.match(stock["--scx-waveform-filter-text"], /hue-rotate/);

  const matrix = ScxSettings.derivePalette({
    background: "#000000",
    surface: "#050505",
    text: "#00bb2f",
    accent: "#00ff41",
  });
  assert.equal(
    matrix["--scx-waveform-filter"],
    "hue-rotate(115deg) saturate(1) brightness(1)"
  );
  assert.equal(
    matrix["--scx-waveform-filter-text"],
    "hue-rotate(115deg) saturate(1) brightness(0.73)"
  );

  const cyber = ScxSettings.derivePalette({
    background: "#050505",
    surface: "#0d0d0d",
    text: "#00ff9f",
    accent: "#bc13fe",
  });
  assert.match(cyber["--scx-waveform-filter"], /hue-rotate\(263deg\)/);
  assert.match(cyber["--scx-waveform-filter-text"], /hue-rotate\(137deg\)/);
});

test("derivePalette sets light color-scheme for bright backgrounds", () => {
  const { ScxSettings } = loadScxSettings();
  const light = ScxSettings.derivePalette({
    background: "#f2f2f2",
    surface: "#ffffff",
    text: "#121212",
    accent: "#ff5500",
  });
  assert.equal(light["--scx-color-scheme"], "light");
  const dark = ScxSettings.derivePalette({
    background: "#0b0d12",
    surface: "#141821",
    text: "#f5f7fb",
    accent: "#ff5500",
  });
  assert.equal(dark["--scx-color-scheme"], "dark");
});

test("persistableSettings keeps customPalette only for custom theme", () => {
  const { ScxSettings } = loadScxSettings();
  const preset = ScxSettings.persistableSettings({
    enabled: true,
    fullWidth: true,
    enlargedQueue: true,
    hideArtistTools: false,
    heroBackgroundStyle: "accent",
    heroWaveformStyle: "accent",
    theme: "midnight",
    radius: "medium",
    customPalette: ScxSettings.DEFAULT_CUSTOM_PALETTE,
  });
  assert.equal(preset.customPalette, undefined);

  const custom = ScxSettings.persistableSettings({
    enabled: true,
    fullWidth: true,
    enlargedQueue: true,
    hideArtistTools: false,
    heroBackgroundStyle: "accent",
    heroWaveformStyle: "accent",
    theme: "custom",
    radius: "medium",
    customPalette: ScxSettings.DEFAULT_CUSTOM_PALETTE,
  });
  assert.equal(custom.customPalette.background, "#111111");
  assert.equal(custom.customPalette.accent, "#ff5500");
});

test("sanitizeCustomPresets keeps valid unique presets and drops junk", () => {
  const { ScxSettings } = loadScxSettings();
  const palette = { ...ScxSettings.DEFAULT_CUSTOM_PALETTE };
  const cleaned = ScxSettings.sanitizeCustomPresets([
    { id: "midnight", label: "Nope", palette },
    { id: "c_abc123", label: "  My theme  ", palette },
    { id: "c_abc123", label: "Duplicate id", palette },
    { id: "c_def456", label: "", palette: { background: "bad" } },
    { id: "c_def456", label: "", palette },
  ]);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0].id, "c_abc123");
  assert.equal(cleaned[0].label, "My theme");
  assert.equal(cleaned[1].id, "c_def456");
  assert.equal(cleaned[1].label, "Custom 1");
});

test("sanitizeCustomPresets caps at MAX_CUSTOM_PRESETS", () => {
  const { ScxSettings } = loadScxSettings();
  assert.equal(ScxSettings.MAX_CUSTOM_PRESETS, 6);
  const palette = { ...ScxSettings.DEFAULT_CUSTOM_PALETTE };
  const tooMany = Array.from({ length: 8 }, (_item, index) => ({
    id: `c_abc${index.toString().padStart(3, "0")}`,
    label: `Custom ${index + 1}`,
    palette,
  }));
  const cleaned = ScxSettings.sanitizeCustomPresets(tooMany);
  assert.equal(cleaned.length, 6);
  assert.equal(cleaned[5].id, "c_abc005");
});

test("persistableSettings omits customPalette for saved custom theme ids", () => {
  const { ScxSettings } = loadScxSettings();
  const out = ScxSettings.persistableSettings({
    enabled: true,
    fullWidth: true,
    enlargedQueue: true,
    hideArtistTools: false,
    heroBackgroundStyle: "accent",
    heroWaveformStyle: "accent",
    theme: "c_abc123",
    radius: "medium",
    customPalette: ScxSettings.DEFAULT_CUSTOM_PALETTE,
    customPresets: [
      {
        id: "c_abc123",
        label: "Custom 1",
        palette: {
          background: "#0b0d12",
          surface: "#141821",
          text: "#f5f7fb",
          accent: "#ff5a1f",
        },
      },
    ],
  });
  assert.equal(out.customPalette, undefined);
  assert.equal(out.customPresets.length, 1);
});

test("persistableSettings keeps customPresets for built-in themes", () => {
  const { ScxSettings } = loadScxSettings();
  const preset = {
    id: "c_abc123",
    label: "Custom 1",
    palette: { ...ScxSettings.DEFAULT_CUSTOM_PALETTE },
  };
  const out = ScxSettings.persistableSettings({
    enabled: true,
    fullWidth: true,
    enlargedQueue: true,
    hideArtistTools: false,
    heroBackgroundStyle: "accent",
    heroWaveformStyle: "accent",
    theme: "midnight",
    radius: "medium",
    customPalette: ScxSettings.DEFAULT_CUSTOM_PALETTE,
    customPresets: [preset],
  });
  assert.equal(out.theme, "midnight");
  assert.equal(out.customPalette, undefined);
  assert.equal(out.customPresets.length, 1);
  assert.equal(out.customPresets[0].id, "c_abc123");
});

test("resolveCustomPalette uses saved preset over leftover editor palette", () => {
  const { ScxSettings } = loadScxSettings();
  const saved = {
    background: "#0b0d12",
    surface: "#141821",
    text: "#f5f7fb",
    accent: "#ff5a1f",
  };
  const palette = ScxSettings.resolveCustomPalette({
    theme: "c_abc123",
    customPalette: ScxSettings.DEFAULT_CUSTOM_PALETTE,
    customPresets: [
      { id: "c_abc123", label: "Custom 1", palette: saved },
    ],
  });
  assert.equal(palette.background, "#0b0d12");
  assert.equal(palette.accent, "#ff5a1f");

  const live = ScxSettings.resolveCustomPalette({
    theme: "custom",
    customPalette: saved,
    customPresets: [],
  });
  assert.equal(live.background, "#0b0d12");
});

test("applyDocumentTheme maps saved custom ids to scx-theme-custom", () => {
  const { ScxSettings, classList } = loadScxSettings();
  ScxSettings.applyDocumentTheme("c_abc123");
  assert.deepEqual(classList.toArray(), ["scx-theme", "scx-theme-custom"]);
  assert.ok(ScxSettings.isCustomThemeId("c_abc123"));
  assert.ok(ScxSettings.isCustomThemeId("custom"));
  assert.equal(ScxSettings.isCustomThemeId("midnight"), false);
});

test("mergeWithDefaults drops unknown saved theme ids", () => {
  const { ScxSettings } = loadScxSettings();
  const merged = ScxSettings.mergeWithDefaults({
    theme: "c_missing",
    customPresets: [],
  });
  assert.equal(merged.theme, "default");
});

test("createCustomPreset assigns Custom N labels and c_ ids", () => {
  const { ScxSettings } = loadScxSettings();
  const first = ScxSettings.createCustomPreset(
    ScxSettings.DEFAULT_CUSTOM_PALETTE,
    []
  );
  assert.match(first.id, /^c_[a-z0-9]+$/);
  assert.equal(first.label, "Custom 1");
  const second = ScxSettings.createCustomPreset(
    ScxSettings.DEFAULT_CUSTOM_PALETTE,
    [first]
  );
  assert.equal(second.label, "Custom 2");
  assert.notEqual(second.id, first.id);
});

test("getSettings does not persist default customPalette for preset-only storage", async () => {
  const canonical = {
    enabled: true,
    fullWidth: true,
    enlargedQueue: true,
    hideArtistTools: false,
    hideAvatarPlaceholder: true,
    heroBackgroundStyle: "accent",
    heroWaveformStyle: "accent",
    theme: "midnight",
    radius: "medium",
    font: "default",
  };
  const { ScxSettings, store } = loadScxSettings({
    store: { scxSettings: { ...canonical } },
  });
  const before = store.scxSettings;
  const settings = await ScxSettings.getSettings();
  assert.equal(settings.theme, "midnight");
  assert.equal(store.scxSettings, before);
  assert.deepEqual(settings.customPalette, ScxSettings.DEFAULT_CUSTOM_PALETTE);
});

test("applyCustomThemeVariables sets and clearCustomThemeVariables removes style tag vars", () => {
  const { ScxSettings, documentElement } = loadScxSettings();
  const styleNodes = [];
  const document = {
    documentElement,
    head: { appendChild(node) { styleNodes.push(node); } },
    getElementById(id) {
      return styleNodes.find((node) => node.id === id) || null;
    },
    createElement() {
      return { id: "", textContent: "" };
    },
  };
  documentElement.ownerDocument = document;
  documentElement.style = {
    props: {},
    removeProperty(name) {
      delete this.props[name];
    },
  };

  ScxSettings.applyCustomThemeVariables(documentElement, {
    customPalette: ScxSettings.DEFAULT_CUSTOM_PALETTE,
  });
  const styleEl = document.getElementById(ScxSettings.CUSTOM_THEME_STYLE_ID);
  assert.ok(styleEl);
  assert.match(styleEl.textContent, /--scx-background:\s*#111111/);
  assert.match(styleEl.textContent, /--scx-border:/);

  ScxSettings.clearCustomThemeVariables(documentElement);
  assert.equal(styleEl.textContent, "");
});

test("applyDocumentTheme applies custom class like other non-default themes", () => {
  const { ScxSettings, classList } = loadScxSettings();
  ScxSettings.applyDocumentTheme("custom");
  assert.deepEqual(classList.toArray(), ["scx-theme", "scx-theme-custom"]);
  ScxSettings.applyDocumentTheme("default");
  assert.deepEqual(classList.toArray(), []);
});

test("switching from custom to preset clears custom theme style tag", () => {
  const { ScxSettings, documentElement, classList } = loadScxSettings();
  const styleNodes = [];
  const document = {
    documentElement,
    head: { appendChild(node) { styleNodes.push(node); } },
    getElementById(id) {
      return styleNodes.find((node) => node.id === id) || null;
    },
    createElement() {
      return { id: "", textContent: "" };
    },
  };
  documentElement.ownerDocument = document;
  documentElement.style = {
    props: {},
    removeProperty(name) {
      delete this.props[name];
    },
  };
  ScxSettings.applyDocumentTheme("custom");
  ScxSettings.applyCustomThemeVariables(documentElement, {
    customPalette: ScxSettings.DEFAULT_CUSTOM_PALETTE,
  });
  const styleEl = document.getElementById(ScxSettings.CUSTOM_THEME_STYLE_ID);
  assert.ok(styleEl && styleEl.textContent);
  ScxSettings.applyDocumentTheme("midnight");
  ScxSettings.clearCustomThemeVariables(documentElement);
  assert.deepEqual(classList.toArray(), ["scx-theme", "scx-theme-midnight"]);
  assert.equal(styleEl.textContent, "");
});

test("readPresetSourcePalette applies scx-native-dark for default + dark scheme", () => {
  const { ScxSettings, documentElement, classList } = loadScxSettings();
  ScxSettings.readPresetSourcePalette("default", documentElement, {
    nativeScheme: "dark",
  });
  assert.ok(classList.contains("scx-theme-default"));
  assert.ok(classList.contains("scx-native-dark"));
});

test("readPresetSourcePalette maps computed preset tokens to source colors", () => {
  const { ScxSettings, documentElement } = loadScxSettings({
    computedVars: {
      "--scx-background": "#0b0d12",
      "--scx-surface": "#141821",
      "--scx-text": "#f5f7fb",
      "--scx-accent": "#ff5a1f",
    },
  });
  const palette = ScxSettings.readPresetSourcePalette("midnight", documentElement);
  assert.equal(palette.background, "#0b0d12");
  assert.equal(palette.surface, "#141821");
  assert.equal(palette.text, "#f5f7fb");
  assert.equal(palette.accent, "#ff5a1f");
});

test("sanitizeRadius accepts catalog values and falls back", () => {
  const { ScxSettings } = loadScxSettings();
  assert.equal(ScxSettings.sanitizeRadius("xlarge"), "xlarge");
  assert.equal(ScxSettings.sanitizeRadius("xl"), "xlarge");
  assert.equal(ScxSettings.sanitizeRadius("md"), "medium");
  assert.equal(ScxSettings.sanitizeRadius("default"), "default");
  assert.equal(ScxSettings.sanitizeRadius("huge"), "medium");
  assert.equal(ScxSettings.sanitizeRadius(null), "medium");
});

test("sanitizeFont accepts catalog values and falls back", () => {
  const { ScxSettings } = loadScxSettings();
  assert.equal(ScxSettings.sanitizeFont("pixelify"), "pixelify");
  assert.equal(ScxSettings.sanitizeFont("roboto-mono"), "roboto-mono");
  assert.equal(ScxSettings.sanitizeFont("default"), "default");
  assert.equal(ScxSettings.sanitizeFont("comic-sans"), "default");
  assert.equal(ScxSettings.sanitizeFont(null), "default");
});

test("DEFAULTS enable all feature toggles after install", () => {
  const { ScxSettings } = loadScxSettings();
  assert.equal(ScxSettings.DEFAULTS.enabled, true);
  assert.equal(ScxSettings.DEFAULTS.fullWidth, true);
  assert.equal(ScxSettings.DEFAULTS.enlargedQueue, true);
  assert.equal(ScxSettings.DEFAULTS.hideArtistTools, false);
  assert.equal(ScxSettings.DEFAULTS.hideAvatarPlaceholder, true);
  assert.equal(ScxSettings.DEFAULTS.heroBackgroundStyle, "default");
  assert.equal(ScxSettings.DEFAULTS.heroWaveformStyle, "default");
  assert.equal(ScxSettings.DEFAULTS.font, "default");
  const html = fs.readFileSync(path.join(ROOT, "popup/popup.html"), "utf8");
  for (const id of [
    "extension-enabled",
    "full-width",
    "enlarged-queue",
    "hide-avatar-placeholder",
  ]) {
    assert.match(
      html,
      new RegExp(`id="${id}"[\\s\\S]*?checked`),
      `${id} checked by default in popup`
    );
  }
  assert.match(
    html,
    /id="hide-artist-tools"\s+class="switch-row__input"\s+type="checkbox"\s+role="switch"\s*\/>/,
    "hide-artist-tools unchecked by default in popup"
  );
  assert.match(html, /id="hero-background-style"/);
  assert.match(html, /id="hero-waveform-style"/);
  assert.match(html, /id="ui-font"/);
  assert.match(
    html,
    /id="hero-background-style"[\s\S]*?<option value="default" selected>/
  );
});

test("mergeWithDefaults fills missing keys and sanitizes", () => {
  const { ScxSettings } = loadScxSettings();
  const fromNull = ScxSettings.mergeWithDefaults(null);
  assert.equal(fromNull.enabled, true);
  assert.equal(fromNull.fullWidth, true);
  assert.equal(fromNull.enlargedQueue, true);
  assert.equal(fromNull.hideArtistTools, false);
  assert.equal(fromNull.hideAvatarPlaceholder, true);
  assert.equal(fromNull.heroBackgroundStyle, "default");
  assert.equal(fromNull.heroWaveformStyle, "default");
  assert.equal(fromNull.theme, "default");
  assert.equal(fromNull.radius, "medium");
  assert.equal(fromNull.font, "default");

  const merged = ScxSettings.mergeWithDefaults({
    enabled: 0,
    fullWidth: 1,
    theme: "spotify",
    radius: "nope",
    font: "nope",
  });
  assert.equal(merged.enabled, false);
  assert.equal(merged.fullWidth, true);
  assert.equal(merged.enlargedQueue, true);
  assert.equal(merged.hideArtistTools, false);
  assert.equal(merged.hideAvatarPlaceholder, true);
  assert.equal(merged.heroBackgroundStyle, "default");
  assert.equal(merged.heroWaveformStyle, "default");
  assert.equal(merged.theme, "grove");
  assert.equal(merged.radius, "medium");
  assert.equal(merged.font, "default");
});

test("mergeWithDefaults migrates legacy heroBackdrop boolean", () => {
  const { ScxSettings } = loadScxSettings();
  const off = ScxSettings.mergeWithDefaults({
    enabled: true,
    heroBackdrop: false,
  });
  assert.equal(off.heroBackgroundStyle, "default");
  assert.equal(off.heroBackdrop, undefined);

  const on = ScxSettings.mergeWithDefaults({
    enabled: true,
    heroBackdrop: true,
  });
  assert.equal(on.heroBackgroundStyle, "accent");
  assert.equal(on.heroBackdrop, undefined);

  const keep = ScxSettings.mergeWithDefaults({
    heroBackdrop: false,
    heroBackgroundStyle: "text",
  });
  assert.equal(keep.heroBackgroundStyle, "text");
});

test("applyDocumentTheme omits default on SoundCloud; includeDefault keeps it", () => {
  const { ScxSettings, classList } = loadScxSettings();

  ScxSettings.applyDocumentTheme("midnight");
  assert.deepEqual(classList.toArray(), ["scx-theme", "scx-theme-midnight"]);

  ScxSettings.applyDocumentTheme("default");
  assert.deepEqual(classList.toArray(), []);

  ScxSettings.applyDocumentTheme("default", { includeDefault: true });
  assert.deepEqual(classList.toArray(), ["scx-theme-default"]);

  ScxSettings.applyDocumentTheme("lifeinvader");
  assert.ok(!classList.contains("scx-theme-lifeinvader"));
  assert.deepEqual(classList.toArray(), ["scx-theme", "scx-theme-blood"]);

  const other = createClassList();
  ScxSettings.applyDocumentTheme("purple", { root: { classList: other } });
  assert.deepEqual(other.toArray(), ["scx-theme", "scx-theme-purple"]);
});

test("applyDocumentFeatureClasses gates layout classes on enabled", () => {
  const { ScxSettings, classList, documentElement } = loadScxSettings();

  ScxSettings.applyDocumentFeatureClasses({
    enabled: true,
    fullWidth: true,
    enlargedQueue: false,
    hideArtistTools: true,
    hideAvatarPlaceholder: true,
  });
  assert.deepEqual(classList.toArray().sort(), [
    "scx-enabled",
    "scx-full-width",
    "scx-hide-artist-tools",
    "scx-hide-avatar-placeholder",
  ]);
  assert.equal(
    ScxSettings.featureClassesNeedPaint(documentElement, {
      enabled: true,
      fullWidth: true,
      enlargedQueue: false,
      hideArtistTools: true,
      hideAvatarPlaceholder: true,
    }),
    false
  );
  assert.equal(
    ScxSettings.featureClassesNeedPaint(documentElement, {
      enabled: true,
      fullWidth: true,
      enlargedQueue: true,
      hideArtistTools: true,
      hideAvatarPlaceholder: true,
    }),
    true
  );

  ScxSettings.applyDocumentFeatureClasses({
    enabled: false,
    fullWidth: true,
    enlargedQueue: true,
    hideArtistTools: true,
    hideAvatarPlaceholder: true,
  });
  assert.deepEqual(classList.toArray(), []);
});

test("applyDocumentRadius clears when inactive", () => {
  const { ScxSettings, classList } = loadScxSettings();

  ScxSettings.applyDocumentRadius("large");
  assert.deepEqual(classList.toArray(), ["scx-radius-large"]);

  ScxSettings.applyDocumentRadius("xlarge", { active: false });
  assert.deepEqual(classList.toArray(), []);
});

test("applyDocumentRadius skips class for default", () => {
  const { ScxSettings, classList } = loadScxSettings();

  ScxSettings.applyDocumentRadius("large");
  assert.deepEqual(classList.toArray(), ["scx-radius-large"]);

  ScxSettings.applyDocumentRadius("default");
  assert.deepEqual(classList.toArray(), []);
});

test("applyDocumentFont sets override CSS and clears for Default", () => {
  const { ScxSettings, documentElement, classList } = loadScxSettings();
  const styleNodes = [];
  const document = {
    documentElement,
    head: {
      appendChild(node) {
        styleNodes.push(node);
      },
    },
    getElementById(id) {
      return styleNodes.find((node) => node.id === id) || null;
    },
    createElement() {
      return { id: "", textContent: "" };
    },
  };
  documentElement.ownerDocument = document;

  ScxSettings.applyDocumentFont(documentElement, {
    enabled: true,
    font: "pixelify",
  });
  assert.ok(classList.contains("scx-font"));
  assert.ok(classList.contains("scx-font-pixelify"));
  const styleEl = document.getElementById(ScxSettings.FONT_STYLE_ID);
  assert.ok(styleEl);
  assert.equal(document.getElementById("scx-font-link"), null);
  assert.doesNotMatch(styleEl.textContent, /@import/);
  assert.doesNotMatch(styleEl.textContent, /fonts\.googleapis\.com/);
  assert.match(styleEl.textContent, /--font-inter:\s*"Pixelify Sans"/);
  assert.match(styleEl.textContent, /html\.scx-enabled\.scx-font/);

  ScxSettings.applyDocumentFont(documentElement, {
    enabled: true,
    font: "roboto-mono",
  });
  assert.ok(classList.contains("scx-font-roboto-mono"));
  assert.ok(!classList.contains("scx-font-pixelify"));
  assert.match(styleEl.textContent, /--font-inter:\s*"Roboto Mono"/);

  ScxSettings.applyDocumentFont(
    documentElement,
    { enabled: true, font: "poppins" },
    "@font-face{font-family:'Poppins';src:url(data:font/woff2;base64,AA)}"
  );
  assert.ok(classList.contains("scx-font-poppins"));
  assert.match(styleEl.textContent, /@font-face\{font-family:'Poppins'/);
  assert.match(styleEl.textContent, /--font-inter:\s*"Poppins"/);

  ScxSettings.applyDocumentFont(documentElement, {
    enabled: true,
    font: "default",
  });
  assert.deepEqual(classList.toArray(), []);
  assert.equal(styleEl.textContent, "");

  ScxSettings.applyDocumentFont(documentElement, {
    enabled: false,
    font: "montserrat",
  });
  assert.deepEqual(classList.toArray(), []);
  assert.equal(styleEl.textContent, "");
});

test("persistableSettings includes sanitized font", () => {
  const { ScxSettings } = loadScxSettings();
  const out = ScxSettings.persistableSettings({
    enabled: true,
    fullWidth: true,
    enlargedQueue: true,
    hideArtistTools: false,
    heroBackgroundStyle: "accent",
    heroWaveformStyle: "accent",
    theme: "midnight",
    radius: "medium",
    font: "roboto",
  });
  assert.equal(out.font, "roboto");
  const bad = ScxSettings.persistableSettings({
    enabled: true,
    fullWidth: true,
    enlargedQueue: true,
    hideArtistTools: false,
    heroBackgroundStyle: "accent",
    heroWaveformStyle: "accent",
    theme: "midnight",
    radius: "medium",
    font: "nope",
  });
  assert.equal(bad.font, "default");
});

test("applyDocumentTheme adds scx-native-dark for default + dark scheme", () => {
  const { ScxSettings, classList } = loadScxSettings();

  ScxSettings.applyDocumentTheme("default", {
    includeDefault: true,
    nativeScheme: "dark",
  });
  assert.deepEqual(classList.toArray().sort(), [
    "scx-native-dark",
    "scx-theme-default",
  ]);

  ScxSettings.applyDocumentTheme("midnight", {
    includeDefault: true,
    nativeScheme: "dark",
  });
  assert.deepEqual(classList.toArray(), ["scx-theme-midnight"]);

  ScxSettings.applyDocumentTheme("default", {
    includeDefault: true,
    nativeScheme: "light",
  });
  assert.deepEqual(classList.toArray(), ["scx-theme-default"]);
});

test("ScxSettings export matches content + popup usage", () => {
  const { ScxSettings } = loadScxSettings();
  assert.deepEqual(
    Object.keys(ScxSettings).sort(),
    [
      "CUSTOM_PALETTE_KEYS",
      "DEFAULTS",
      "DEFAULT_CUSTOM_PALETTE",
      "MAX_CUSTOM_PRESETS",
      "CUSTOM_PRESET_LABEL_MAX_LENGTH",
      "createCustomPreset",
      "findCatalogTheme",
      "findCustomPreset",
      "isCustomThemeId",
      "isSavedCustomThemeId",
      "resolveCustomPalette",
      "sanitizeCustomPresets",
      "BOOLEAN_SETTING_KEYS",
      "FEATURE_CLASS_BY_SETTING",
      "CUSTOM_THEME_STYLE_ID",
      "applyDocumentFeatureClasses",
      "featureClassesNeedPaint",
      "FONTS",
      "FONT_CATEGORIES",
      "FONT_CLASS",
      "FONT_STYLE_ID",
      "HERO_BACKGROUND_STYLES",
      "HERO_BG_CLASS",
      "HERO_COVER_CSS_VAR",
      "HERO_WAVEFORM_CLASS",
      "HERO_WAVEFORM_STYLES",
      "NATIVE_DARK_CLASS",
      "NATIVE_SCHEME_KEY",
      "RADII",
      "RADIUS_CLASS",
      "RADIUS_LABELS",
      "STORAGE_KEY",
      "THEME_ALIASES",
      "THEME_CLASS",
      "THEME_GROUPS",
      "THEMES",
      "applyCustomThemeVariables",
      "averageRgbFromCoverPixels",
      "applyDocumentFont",
      "applyDocumentHero",
      "applyDocumentRadius",
      "applyDocumentTheme",
      "clearCustomThemeVariables",
      "customPalettesEqual",
      "derivePalette",
      "desiredHeroClasses",
      "getSettings",
      "heroBackgroundClass",
      "heroStylesForTheme",
      "heroWaveformClass",
      "isCompleteCustomPaletteInput",
      "mergeWithDefaults",
      "normalizeHexColor",
      "onSettingsChanged",
      "paintDocumentFont",
      "persistableSettings",
      "radiusClass",
      "readPageCache",
      "readPresetSourcePalette",
      "sanitizeCustomPalette",
      "sanitizeFont",
      "sanitizeHeroBackgroundStyle",
      "sanitizeHeroWaveformStyle",
      "sanitizeRadius",
      "sanitizeTheme",
      "setSettings",
      "themeClass",
      "writePageCache",
    ].sort()
  );
  assert.deepEqual(
    [...ScxSettings.RADII],
    ["default", "none", "small", "medium", "large", "xlarge"]
  );
  assert.equal(ScxSettings.NATIVE_SCHEME_KEY, "scxNativeScheme");
  assert.equal(ScxSettings.NATIVE_DARK_CLASS, "scx-native-dark");
});

test("CSS aliases borderRadiuses to tokens; theme rules do not set radius", () => {
  const themes = fs.readFileSync(path.join(ROOT, "themes.css"), "utf8");

  assert.match(
    themes,
    /html\.scx-enabled\[class\*="scx-radius-"\]/
  );
  assert.match(
    themes,
    /--borderRadiuses-4:\s*var\(--scx-radius-small\)/
  );
  assert.match(
    themes,
    /--borderRadiuses-8:\s*var\(--scx-radius-medium\)/
  );
  assert.match(
    themes,
    /--borderRadiuses-10:\s*var\(--scx-radius-medium\)/
  );
  assert.doesNotMatch(themes, /--borderRadiuses-4:\s*\d+px/);

  // Theme color rules must not set border-radius (radius scale owns that).
  const themeRadiusDecls = [
    ...themes.matchAll(
      /html\.scx-enabled\.scx-theme[^{]*\{([^}]*)\}/g
    ),
  ].filter((m) => /border-radius\s*:/.test(m[1]));
  assert.equal(
    themeRadiusDecls.length,
    0,
    "html.scx-enabled.scx-theme rules must not set border-radius"
  );
  assert.match(
    themes,
    /html\.scx-enabled\[class\*="scx-radius-"\] \.queue__panel,\s*\nhtml\.scx-enabled\[class\*="scx-radius-"\] \.playControlsPanel__inner \{\s*\n\s*border-radius:\s*0/
  );
});

test("player iframe tags use theme chips; layout CSS stays unthemed", () => {
  const themes = fs.readFileSync(path.join(ROOT, "themes.css"), "utf8");
  const iframe = fs.readFileSync(
    path.join(ROOT, "iframe-player.css"),
    "utf8"
  );

  assert.match(
    themes,
    /html\.scx-enabled\.scx-theme \.sc-tag,\s*\nhtml\.scx-enabled\.scx-theme \.MuiChip-root/
  );
  assert.match(
    themes,
    /html\.scx-enabled\.scx-theme \.MuiChip-root \{[\s\S]*?background-color:\s*var\(--scx-surface-raised\)/
  );
  assert.match(
    themes,
    /html\.scx-enabled\[class\*="scx-radius-"\] \.MuiChip-root/
  );
  assert.doesNotMatch(iframe, /\.MuiChip-root/);
  assert.doesNotMatch(iframe, /\.sc-tag/);
});

test("popup builds radius select from RADII; tokens.css is the palette source", () => {
  const html = fs.readFileSync(path.join(ROOT, "popup/popup.html"), "utf8");
  const popupCss = fs.readFileSync(path.join(ROOT, "popup/popup.css"), "utf8");
  const popupJs = fs.readFileSync(path.join(ROOT, "popup/popup.js"), "utf8");

  assert.match(html, /id="ui-radius"/);
  assert.doesNotMatch(html, /id="radius-list"/);
  assert.doesNotMatch(popupCss, /\.radius-option/);
  assert.match(popupJs, /function renderRadiusSelect/);
  assert.match(popupJs, /id: "ui-radius"/);
  assert.match(popupJs, /RADII\.forEach/);
  assert.match(html, /href="\.\.\/shared\/tokens\.css"/);
  assert.match(popupCss, /^:root\s*\{/m);
  assert.match(popupJs, /NATIVE_SCHEME_KEY/);
});

test("pack.sh lists only runtime paths", () => {
  const pack = fs.readFileSync(path.join(ROOT, "scripts/pack.sh"), "utf8");
  const expected = [
    "manifest.json",
    "background.js",
    "content.js",
    "content",
    "styles.css",
    "themes.css",
    "iframe-player.css",
    "shared",
    "popup",
    "icons",
  ];
  for (const entry of expected) {
    assert.match(pack, new RegExp(`\\b${entry}\\b`));
  }
  assert.doesNotMatch(pack, /\bTHEME\.md\b/);
  assert.doesNotMatch(pack, /\bSELECTORS\.md\b/);
  assert.doesNotMatch(pack, /\bsnapshots\b/);
});

test("content scripts inject JS only; CSS loads once via content.js", () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8")
  );
  assert.equal(manifest.content_scripts.length, 1);
  const script = manifest.content_scripts[0];
  assert.deepEqual(script.matches, ["https://soundcloud.com/*"]);
  assert.equal(script.all_frames, true);
  assert.equal(script.match_about_blank, true);
  assert.equal(script.match_origin_as_fallback, true);
  assert.equal(script.run_at, "document_start");
  assert.equal(script.css, undefined);

  const war = manifest.web_accessible_resources;
  assert.ok(Array.isArray(war) && war.length === 1);
  assert.deepEqual(war[0].matches, ["https://soundcloud.com/*"]);
  assert.deepEqual(war[0].resources, [
    "styles.css",
    "iframe-player.css",
    "shared/tokens.css",
    "themes.css",
  ]);

  const content = readContentSources();
  const filesMatch = content.match(/const STYLE_FILES = (\[[\s\S]*?\])/);
  assert.ok(filesMatch, "STYLE_FILES present");
  const files = Function(`"use strict"; return ${filesMatch[1]}`)();
  assert.deepEqual(files, war[0].resources);
  assert.match(content, /STYLE_ID = "scx-extension-css"/);
  assert.match(content, /function ensureExtensionStyles/);
  assert.match(content, /function installStyle/);
  assert.match(content, /function inheritStyleFromParent/);
  assert.match(content, /installStyle\(doc, css\)/);
  assert.match(content, /css: readStyleText\(\)/);

  const background = fs.readFileSync(
    path.join(ROOT, "background.js"),
    "utf8"
  );
  const jsMatch = background.match(/const PLAYER_FRAME_JS = (\[[^\]]+\])/);
  assert.ok(jsMatch, "PLAYER_FRAME_JS present");
  const js = Function(`"use strict"; return ${jsMatch[1]}`)();
  assert.deepEqual(js, script.js);

  assert.doesNotMatch(background, /insertCSS\(/);
  assert.match(background, /removeCSS\(/);
  const legacyMatch = background.match(
    /const LEGACY_CSS_FILES = (\[[\s\S]*?\])/
  );
  assert.ok(legacyMatch, "LEGACY_CSS_FILES present");
  const legacy = Function(`"use strict"; return ${legacyMatch[1]}`)();
  assert.deepEqual(legacy, war[0].resources);
  assert.match(background, /onInstalled/);
  assert.match(background, /onStartup/);
  assert.match(background, /about:blank/);
  assert.match(background, /onCompleted/);
});

test("scrollbar color is themed once; styles.css keeps size only on *", () => {
  const styles = fs.readFileSync(path.join(ROOT, "styles.css"), "utf8");
  const themes = fs.readFileSync(path.join(ROOT, "themes.css"), "utf8");

  assert.match(styles, /html\.scx-enabled\s*\{[\s\S]*?scrollbar-width:\s*thin/);
  assert.match(
    styles,
    /html\.scx-enabled\s*\{[\s\S]*?scrollbar-color:\s*rgb\(255 255 255 \/ 28%\)/
  );
  assert.doesNotMatch(
    styles,
    /html\.scx-enabled,\s*\nhtml\.scx-enabled \*\s*\{[\s\S]*?scrollbar-color/
  );
  assert.match(
    themes,
    /html\.scx-enabled\.scx-theme,\s*\nhtml\.scx-enabled\.scx-theme \*\s*\{[\s\S]*?scrollbar-color:\s*var\(--scx-scrollbar/
  );
  assert.match(
    themes,
    /color-scheme:\s*var\(--scx-color-scheme,\s*dark\)/
  );
});

test("hero background styles and enlarged hero layout are class-gated", () => {
  const styles = fs.readFileSync(path.join(ROOT, "styles.css"), "utf8");
  const content = readContentSources();
  const html = fs.readFileSync(path.join(ROOT, "popup/popup.html"), "utf8");

  assert.match(styles, /html\.scx-enabled\.scx-hero-bg-accent/);
  assert.match(styles, /html\.scx-enabled\.scx-hero-bg-text/);
  assert.match(styles, /html\.scx-enabled\.scx-hero-bg-transparent/);
  assert.match(styles, /html\.scx-enabled\.scx-hero-bg-cover/);
  assert.match(styles, /--scx-hero-cover/);
  assert.match(styles, /@property --scx-hero-cover/);
  assert.match(
    styles,
    /html\.scx-enabled\.scx-hero-bg-cover\s*\{[\s\S]*?--scx-hero-cover:\s*transparent/
  );
  assert.match(styles, /--scx-hero-bg-transition/);
  assert.match(styles, /--scx-hero-mix/);
  assert.match(
    styles,
    /html\.scx-enabled\.scx-full-width\s+\.fullHero,\s*\n\s*html\.scx-enabled\.scx-full-width\s+\.fullListenHero/
  );
  assert.match(styles, /--scx-hero-band-height/);
  assert.doesNotMatch(
    styles,
    /scx-hero-bg-accent[\s\S]{0,200}--mui-palette-contrast-contrastText/
  );
  assert.match(content, /applyDocumentHero\(root, settings\)/);
  assert.match(content, /syncHeroCover\(root, settings\)/);
  assert.match(content, /scheduleHeroCoverRetries\(root\)/);
  assert.match(content, /requestHeroCoverSample\(root\)/);
  assert.match(content, /stopHeroCoverSampling\(root\)/);
  assert.match(content, /applyHeroCoverSample\(root\)/);
  assert.match(content, /findListenHeroCoverSource\(doc\)/);
  assert.match(content, /function coverFromTrackHeader/);
  assert.match(content, /__scxScheduleFramePaint/);
  assert.match(content, /function watchSpaNavigation/);
  assert.match(content, /lastMatchingCover\(heroes/);
  assert.match(content, /isDisplayedElement\(/);
  assert.match(content, /COVER_FETCH_MESSAGE = "scx-fetch-cover"/);
  assert.match(content, /fetchCoverViaBackground\(/);
  assert.match(content, /Number\.isFinite\(response\.r\)/);
  assert.doesNotMatch(content, /response\.buffer/);
  assert.match(content, /kind: "url"/);
  assert.match(content, /classicCoverFromHero\(hero, doc\)/);
  assert.doesNotMatch(content, /crossOrigin = "anonymous"/);
  assert.doesNotMatch(content, /loadCoverImageElement/);
  assert.match(content, /watchIframeCoverResize\(/);
  assert.match(content, /FRAME_PAINT_DELAYS_MS = \[0, 50, 150, 400, 800, 1600, 3200\]/);
  assert.match(content, /coverLocationKey\(doc\)/);
  assert.match(content, /lastCoverPageKeyByRoot/);
  assert.match(content, /addEventListener\("popstate"/);
  assert.match(content, /pushState", "replaceState"/);
  assert.match(content, /getElementById\("content"\)/);
  assert.match(content, /docFromRoot\(root\)/);
  assert.match(content, /COVER_ARTWORK_URL_RE = \/artworks\[-_\/\]\/i/);
  assert.doesNotMatch(content, /seedHeroCoverFromAccent/);
  assert.match(
    styles,
    /section\[aria-label="Track header"\]:not\([\s\S]*section\[aria-label="Track header"\] \+ section\[aria-label="Track header"\]/
  );
  assert.match(
    styles,
    /section\[aria-label="Track header"\]:not\([\s\S]*backdrop-filter:\s*blur/
  );
  assert.match(content, /desiredHeroClasses/);
  assert.match(html, /id="hero-background-style"/);
  assert.match(html, /id="hero-waveform-style"/);
  assert.match(html, />Hero</);
});

test("SoundCloud overrides co-gate under html.scx-enabled; paintRoot disables features", () => {
  const styles = fs.readFileSync(path.join(ROOT, "styles.css"), "utf8");
  const themes = fs.readFileSync(path.join(ROOT, "themes.css"), "utf8");
  const iframe = fs.readFileSync(
    path.join(ROOT, "iframe-player.css"),
    "utf8"
  );
  const content = readContentSources();

  assert.match(styles, /html\.scx-enabled\.scx-full-width/);
  assert.match(styles, /html\.scx-enabled\.scx-enlarged-queue/);
  assert.match(styles, /html\.scx-enabled\.scx-hide-artist-tools/);
  assert.match(styles, /html\.scx-enabled\.scx-hide-avatar-placeholder/);
  assert.match(
    styles,
    /html\.scx-enabled\.scx-hide-avatar-placeholder[\s\S]*\.profileHeaderInfo__avatar:not\(:has\(\[style\*="background-image"\]\)\)/
  );
  assert.doesNotMatch(
    styles,
    /scx-hero-bg-(?:accent|text)[\s\S]{0,120}\.profileHeaderInfo__avatar/
  );
  assert.match(styles, /\.homeCreditTracker/);
  assert.match(styles, /\.quotaMeterWrapper/);
  assert.match(
    styles,
    /\.announcement-wrapper__alert:has\(a\[href\*="checkout\.soundcloud\.com\/artist"\]\)/
  );
  assert.match(
    styles,
    /\.l-user-sidebar-right[\s\S]*\.sidebarModule:has\(\[src\*="credit-tracker"\],\s*\[href\*="credit-tracker"\]\)/
  );
  assert.match(styles, /\.header__creatorUpsell/);
  assert.match(styles, /\.header__forArtistsButton/);
  assert.match(iframe, /html\.scx-enabled\.scx-full-width/);
  assert.match(themes, /html\.scx-enabled\.scx-theme/);
  assert.match(themes, /html\.scx-enabled\[class\*="scx-radius-"\]/);

  // No bare feature/theme/radius selectors that could leak when Enabled is off.
  assert.doesNotMatch(styles, /(?:^|[^.\w-])html\.scx-full-width\b/);
  assert.doesNotMatch(styles, /(?:^|[^.\w-])html\.scx-enlarged-queue\b/);
  assert.doesNotMatch(styles, /(?:^|[^.\w-])html\.scx-hide-artist-tools\b/);
  assert.doesNotMatch(styles, /(?:^|[^.\w-])html\.scx-hide-avatar-placeholder\b/);
  assert.doesNotMatch(iframe, /(?:^|[^.\w-])html\.scx-full-width\b/);
  assert.doesNotMatch(themes, /(?:^|[^.\w-])html\.scx-theme\b(?!\w)/);
  assert.doesNotMatch(themes, /(?:^|[^.\w-])html\[class\*="scx-radius-"\]/);

  assert.match(content, /featureClassesNeedPaint\(root, settings\)/);
  assert.match(content, /applyDocumentFeatureClasses\(settings, \{ root \}\)/);
  assert.match(content, /applyDocumentHero\(root, settings\)/);
  assert.doesNotMatch(content, /FEATURE_CLASS_TOGGLES/);
  assert.match(content, /const theme = active \? settings\.theme : "default"/);
  assert.match(
    content,
    /applyDocumentRadius\(settings\.radius, \{ active, root \}\)/
  );
  assert.match(content, /paintDocumentFont\(root, settings/);
  assert.doesNotMatch(content, /ensureFontFaceCss/);
  assert.doesNotMatch(content, /inlineGoogleFontCss/);
});

test("popup uses shared custom theme helpers for chrome preview", () => {
  const popupJs = fs.readFileSync(path.join(ROOT, "popup/popup.js"), "utf8");
  const popupCss = fs.readFileSync(path.join(ROOT, "popup/popup.css"), "utf8");
  const html = fs.readFileSync(path.join(ROOT, "popup/popup.html"), "utf8");
  assert.match(popupJs, /applyCustomThemeVariables/);
  assert.match(popupJs, /clearCustomThemeVariables/);
  assert.match(popupJs, /commitCustomPalette/);
  assert.match(popupJs, /readPresetSourcePalette/);
  assert.match(html, /id="custom-theme-panel"/);
  assert.match(html, /name="theme-mode"/);
  assert.match(html, /id="custom-save"/);
  assert.match(html, /Save preset/);
  assert.match(popupJs, /createCustomPreset/);
  assert.match(popupJs, /custom-preset-list/);
  assert.match(popupJs, /renderSavedPresetList/);
  assert.match(popupJs, /lastPresetTheme = preset\.id/);
  assert.match(popupJs, /function applyThemeChoice\(/);
  assert.match(popupJs, /heroStylesForTheme\(next\)/);
  assert.match(popupJs, /function themeChangePlan/);
  assert.match(popupJs, /function rememberInitialHeroStyles/);
  assert.match(popupJs, /initialHeroBackgroundStyle === "default"/);
  assert.match(popupJs, /initialHeroWaveformStyle === "default"/);
  assert.match(popupJs, /rememberInitialHeroStyles\(settings\)/);
  assert.match(popupJs, /applyThemeChoice\(option\.dataset\.themeId\)/);
  assert.match(popupJs, /applyThemeChoice\(input\.value\)/);
  assert.doesNotMatch(popupJs, /catalogThemeIds/);
  assert.doesNotMatch(popupJs, /\bheroSelects\b/);
  assert.match(popupJs, /appearanceSelects/);
  assert.match(popupJs, /themeSelectRoot = root/);
  assert.match(popupJs, /themeSelectTrigger = trigger/);
  assert.match(popupJs, /themeSelectPanel = panel/);
  assert.match(popupJs, /themeSelectTriggerSwatches = triggerSwatches/);
  assert.match(popupJs, /group\.column === "right"/);
  assert.match(popupJs, /theme-select__trigger/);
  assert.match(popupJs, /role", "listbox"/);
  assert.match(popupJs, /role", "option"/);
  assert.match(popupJs, /broadcastLiveSettings\(\)/);
  assert.match(popupJs, /function syncAppearanceSelects\(/);
  assert.match(popupJs, /broadcastLiveSettings\(currentSettings\)/);
  assert.match(popupJs, /addEventListener\("dblclick"/);
  assert.match(popupJs, /renameCustomPreset/);
  assert.match(popupJs, /theme-row__name--editing/);
  assert.match(popupJs, /resolveCustomPalette/);
  assert.match(popupCss, /\.theme-select__trigger/);
  assert.match(popupCss, /\.theme-select__option/);
  assert.match(
    popupCss,
    /html \{\s*width:\s*800px;\s*max-height:\s*600px;\s*overflow:\s*hidden;/
  );
  assert.match(popupCss, /width:\s*800px;\s*min-width:\s*800px;/);
  assert.match(
    popupCss,
    /grid-template-columns:\s*minmax\(0,\s*360px\)\s*minmax\(0,\s*1fr\)/
  );
  assert.match(popupCss, /\.theme-select__column/);
  assert.match(popupJs, /theme-select__column/);
  assert.match(
    popupCss,
    /\.theme-select__panel \{[\s\S]*?max-height:\s*280px;[\s\S]*?overflow-y:\s*auto;/
  );
  assert.match(html, /control-center__column--layout/);
  assert.match(html, /control-center__column--appearance/);
  assert.doesNotMatch(
    popupCss,
    /\.custom-theme__presets \.theme-group__rows \{[\s\S]*?max-height/
  );
  assert.match(
    html,
    /id="theme-list"\s+class="theme-list"\s+aria-labelledby="appearance-heading"/
  );
  assert.doesNotMatch(
    html,
    /id="theme-list"[^>]*role="radiogroup"/
  );
});

test("content paintRoot applies and clears custom variables", () => {
  const content = readContentSources();
  assert.match(content, /applyCustomThemeVariables\(root, settings\)/);
  assert.match(content, /clearCustomThemeVariables\(root\)/);
  assert.match(content, /applyDocumentHero\(root, settings\)/);
  assert.match(content, /paintDocumentFont\(root, settings/);
  assert.match(content, /isCustomThemeId\(theme\)/);
});

test("manifest allows Google Fonts host permissions", () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8")
  );
  const popupJs = fs.readFileSync(path.join(ROOT, "popup/popup.js"), "utf8");
  const popupHtml = fs.readFileSync(path.join(ROOT, "popup/popup.html"), "utf8");
  const background = fs.readFileSync(
    path.join(ROOT, "background.js"),
    "utf8"
  );
  const coverOrigin = "https://*.sndcdn.com/*";
  assert.ok(manifest.host_permissions.includes("https://fonts.googleapis.com/*"));
  assert.ok(manifest.host_permissions.includes("https://fonts.gstatic.com/*"));
  assert.ok(!manifest.host_permissions.includes(coverOrigin));
  assert.deepEqual(manifest.optional_host_permissions, [coverOrigin]);
  assert.match(popupJs, /COVER_PERMISSION_PENDING_KEY = "scxCoverPermissionPending"/);
  assert.match(popupJs, /COVER_HOST_DECLINED_KEY = "scxCoverHostDeclined"/);
  assert.match(popupJs, /function beginCoverHostPermission/);
  assert.match(popupJs, /function resumeCoverHostPermission/);
  assert.match(popupJs, /function showCoverPermissionPrompt/);
  assert.match(popupJs, /function settleCoverHostPermission/);
  assert.match(popupJs, /chrome\.permissions\.request\(/);
  assert.match(popupJs, /type: COVER_HOST_SETTLED_MESSAGE/);
  assert.match(popupJs, /result\[COVER_HOST_DECLINED_KEY\]/);
  assert.match(popupJs, /heroBackgroundStyle: "accent"/);
  assert.match(popupJs, /heroBackgroundStyle: "cover"/);
  assert.match(popupJs, /function previewThemePatch/);
  assert.match(popupJs, /clearsPending/);
  assert.doesNotMatch(popupJs, /scx-request-cover-host/);
  assert.doesNotMatch(popupJs, /openCoverPermissionWindow/);
  assert.doesNotMatch(popupJs, /chrome\.windows\.create\(/);
  assert.doesNotMatch(popupJs, /chrome\.tabs\.create\(/);
  assert.doesNotMatch(popupJs, /denyCoverHostPermission/);
  assert.doesNotMatch(popupJs, /applyCoverRequestPatch/);
  assert.doesNotMatch(popupJs, /scx-cover-host-granted/);
  assert.match(
    popupJs,
    /beginCoverHostPermission\(null, \{ heroBackgroundStyle: "cover" \}\)/
  );
  assert.match(popupJs, /beginCoverHostPermission\("accent", plan\.persistPatch\)/);
  assert.match(popupJs, /select\.value = sanitize\(previousHero\)/);
  assert.match(popupJs, /initialHeroBackgroundStyle === "default"/);
  assert.match(popupJs, /initialHeroWaveformStyle === "default"/);
  assert.doesNotMatch(popupJs, /ensureCoverHostPermission/);
  assert.doesNotMatch(popupJs, /revertHeroBackgroundStyle/);
  assert.match(popupHtml, /id="cover-permission-prompt"/);
  assert.match(popupHtml, /id="cover-permission-allow"/);
  assert.match(popupHtml, /id="cover-permission-cancel"/);
  assert.ok(!fs.existsSync(path.join(ROOT, "popup/cover-permission.html")));
  assert.ok(!fs.existsSync(path.join(ROOT, "popup/cover-permission.js")));
  assert.ok(!fs.existsSync(path.join(ROOT, "popup/cover-permission.css")));
  assert.match(background, /COVER_HOST_PERMISSION = "https:\/\/\*\.sndcdn\.com\/\*"/);
  assert.match(background, /COVER_HOST_DECLINED_KEY = "scxCoverHostDeclined"/);
  assert.match(background, /function rememberCoverHostDecline/);
  assert.match(background, /chrome\.storage\.local\.remove\(COVER_HOST_DECLINED_KEY\)/);
  assert.match(background, /rememberCoverHostDecline\(\)/);
  assert.match(background, /alreadyKnown/);
  assert.match(background, /chrome\.permissions\.contains\(\{ origins: \[COVER_HOST_PERMISSION\] \}/);
  assert.doesNotMatch(background, /chrome\.permissions\.request\(/);
  assert.doesNotMatch(background, /scx-request-cover-host/);
  assert.doesNotMatch(background, /chrome\.windows\.create\(/);
  assert.match(background, /COVER_HOST_GRANTED_MESSAGE = "scx-cover-host-granted"/);
  assert.match(background, /COVER_HOST_SETTLED_MESSAGE = "scx-cover-host-settled"/);
  assert.match(background, /COVER_PERMISSION_PENDING_KEY = "scxCoverPermissionPending"/);
  assert.match(background, /function completeCoverHostRequest/);
  assert.match(background, /function mergeHeroPatchFromPending/);
  assert.match(background, /function patchSettings/);
  assert.doesNotMatch(background, /function requestCoverHostPermissionFromPending/);
  assert.doesNotMatch(background, /function finishCoverHostRequest/);
  assert.doesNotMatch(background, /function commitPendingCoverThenNotify/);
  assert.doesNotMatch(background, /function settingsFromCoverRequest/);
  assert.doesNotMatch(background, /function coverRequestPatch/);
  assert.doesNotMatch(background, /COVER_HOST_GRANTED_MESSAGE\)/);
  assert.match(background, /heroWaveformStyle/);
  assert.match(background, /permissions\.onAdded/);
  assert.match(background, /OffscreenCanvas/);
  assert.match(background, /coverHostGranted/);
  assert.match(background, /sendResponse\(\{ ok: true, r:/);
});

test("whats-new dialog shows once per version after upgrade", () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8")
  );
  const popupJs = fs.readFileSync(path.join(ROOT, "popup/popup.js"), "utf8");
  const popupHtml = fs.readFileSync(path.join(ROOT, "popup/popup.html"), "utf8");
  const whatsNewJs = fs.readFileSync(
    path.join(ROOT, "popup/whats-new.js"),
    "utf8"
  );
  const privacy = fs.readFileSync(path.join(ROOT, "PRIVACY.md"), "utf8");
  assert.equal(manifest.version, "1.5.4");
  assert.match(popupHtml, /id="whats-new-prompt"/);
  assert.match(popupHtml, /id="whats-new-dismiss"/);
  assert.match(popupHtml, /Got it/);
  assert.match(popupHtml, /src="whats-new\.js"/);
  assert.match(whatsNewJs, /WHATS_NEW_SEEN_KEY = "scxWhatsNewSeen"/);
  assert.match(whatsNewJs, /"1\.5\.4"/);
  assert.match(
    whatsNewJs,
    /Added a new Hero background style: Cover matching tints the hero from the current track\./
  );
  assert.match(whatsNewJs, /globalThis\.__scxMaybeShowWhatsNew/);
  assert.match(popupJs, /__scxMaybeShowWhatsNew\(\)/);
  assert.match(
    popupJs,
    /__scxMaybeShowWhatsNew\(\)[\s\S]*__scxMaybeShowReviewPrompt\(\)/
  );
  assert.match(privacy, /scxWhatsNewSeen/);
});

test("popup wires font select like hero selects", () => {
  const { ScxSettings } = loadScxSettings();
  const popupJs = fs.readFileSync(path.join(ROOT, "popup/popup.js"), "utf8");
  const html = fs.readFileSync(path.join(ROOT, "popup/popup.html"), "utf8");
  assert.match(popupJs, /sanitizeFont/);
  assert.match(popupJs, /id:\s*"ui-font"/);
  assert.match(popupJs, /key:\s*"font"/);
  assert.match(popupJs, /renderFontSelect/);
  assert.match(popupJs, /\bFONTS\b/);
  assert.match(popupJs, /\bFONT_CATEGORIES\b/);
  assert.match(popupJs, /optgroup/);
  assert.match(popupJs, /paintDocumentFont/);
  assert.match(popupJs, /preview:\s*true/);
  assert.doesNotMatch(popupJs, /ensureFontFaceCss/);
  assert.doesNotMatch(popupJs, /inlineGoogleFontCss/);
  assert.match(html, /class="[^"]*\bscx-enabled\b/);
  assert.match(html, /id="ui-font"/);
  const ids = ScxSettings.FONTS.map((font) => font.id);
  assert.ok(!ids.includes("press-start-2p"));
  assert.ok(ids.includes("poppins"));
  assert.ok(ids.includes("tiny5"));
  assert.ok(ids.includes("caveat"));
  assert.ok(ids.includes("oswald"));
  assert.ok(ids.includes("playfair-display"));
  assert.ok(ids.includes("russo-one"));
  assert.ok(ids.includes("unbounded"));
  assert.ok(ids.includes("jetbrains-mono"));
  assert.ok(ids.includes("fira-code"));
  assert.ok(ids.includes("ibm-plex-mono"));
  assert.equal(ScxSettings.FONTS.length, 39);
  const displayLabels = ScxSettings.FONTS.filter((f) => f.category === "display")
    .map((f) => f.label)
    .join(",");
  assert.equal(
    displayLabels,
    "Dela Gothic One,Forum,Oswald,Playfair Display,Poiret One,Prata,Russo One,Tektur,Unbounded,Yanone Kaffeesatz,Yeseva One"
  );
  const monoLabels = ScxSettings.FONTS.filter((f) => f.category === "mono")
    .map((f) => f.label)
    .join(",");
  assert.equal(
    monoLabels,
    "Anonymous Pro,Cousine,Fira Code,Fira Mono,IBM Plex Mono,JetBrains Mono,Noto Sans Mono,Overpass Mono,PT Mono,Roboto Mono,Source Code Pro,Ubuntu Mono"
  );
  assert.equal(
    ScxSettings.FONT_CATEGORIES.map((c) => c.id).join(","),
    "default,sans,mono,pixel,display,script"
  );
  assert.ok(ScxSettings.FONTS.every((font) => font.category));
  const pixelLabels = ScxSettings.FONTS.filter((f) => f.category === "pixel")
    .map((f) => f.label)
    .join(",");
  assert.equal(pixelLabels, "Handjet,Jersey 10,Pixelify,Tiny5,VT323");
});

test("google font axes produce valid catalog entries", () => {
  const { ScxSettings } = loadScxSettings();
  const jersey = ScxSettings.FONTS.find((font) => font.id === "jersey-10");
  assert.equal(jersey.axes, "");
  const lato = ScxSettings.FONTS.find((font) => font.id === "lato");
  assert.equal(lato.axes, "wght@400;700");
});

test("tokens.css declares catalog --scx-waveform-filter", () => {
  const tokens = fs.readFileSync(path.join(ROOT, "shared/tokens.css"), "utf8");
  assert.match(tokens, /html\.scx-theme-matrix[\s\S]*--scx-waveform-filter:\s*hue-rotate\(115deg\)/);
  assert.match(tokens, /html\.scx-theme-cyberpunk[\s\S]*--scx-waveform-filter:\s*hue-rotate\(263deg\)/);
  assert.match(tokens, /html\.scx-theme-midnight[\s\S]*--scx-waveform-filter:\s*none/);
  assert.match(
    tokens,
    /html\.scx-theme-matrix[\s\S]*--scx-waveform-filter-text:\s*hue-rotate\(115deg\)/
  );
});

test("THEME_GROUPS presets each have a tokens.css block", () => {
  const { ScxSettings } = loadScxSettings();
  const tokens = fs.readFileSync(path.join(ROOT, "shared/tokens.css"), "utf8");
  const ids = ScxSettings.THEME_GROUPS.flatMap((group) =>
    group.themes.map((theme) => theme.id)
  );
  assert.equal(ids.length, 25);
  for (const id of [
    "carbon",
    "espresso",
    "azure",
    "flamingo",
    "noir",
    "sand",
    "blurple",
    "vinyl",
    "harbor",
    "trachyte-capricorn",
    "digital-parasite",
  ]) {
    assert.ok(ids.includes(id), `${id} in THEME_GROUPS`);
  }
  for (const group of ScxSettings.THEME_GROUPS) {
    assert.ok(
      group.column === "left" || group.column === "right",
      `${group.id} has column`
    );
  }
  for (const id of ids) {
    assert.match(
      tokens,
      new RegExp(`html\\.scx-theme-${id}\\s*\\{`),
      `tokens.css missing scx-theme-${id}`
    );
  }
});

test("themes.css tints waveform and progress bar via hero waveform classes", () => {
  const css = fs.readFileSync(path.join(ROOT, "themes.css"), "utf8");
  assert.match(
    css,
    /html\.scx-enabled\.scx-hero-waveform-accent \{\s*--scx-waveform-paint:\s*var\(--scx-accent\)/
  );
  assert.match(
    css,
    /html\.scx-enabled\.scx-hero-waveform-text \{\s*--scx-waveform-paint:\s*var\(--scx-text\)/
  );
  assert.match(
    css,
    /--mui-palette-contrast-contrastText:\s*var\(--scx-waveform-paint\)/
  );
  assert.match(
    css,
    /html\.scx-enabled\.scx-hero-waveform-accent \.waveform \.sceneLayer:not\(\.waveformCommentsNode\),\s*\nhtml\.scx-enabled\.scx-hero-waveform-text/
  );
  assert.match(css, /filter:\s*var\(--scx-waveform-canvas-filter\)/);
  assert.match(
    css,
    /html\.scx-enabled \.playbackTimeline__progressBar[\s\S]*background-color:\s*var\(--scx-accent,\s*#f50\)/
  );
  assert.doesNotMatch(
    css,
    /scx-hero-waveform-(?:accent|text)[\s\S]{0,120}\.playbackTimeline__progressBar/
  );
  assert.match(css, /\.fullHero \.soundTitle__title[\s\S]*color:\s*var\(--scx-waveform-paint\)/);
  assert.match(
    css,
    /\.MuiButton-colorContrast > svg[\s\S]*fill:\s*var\(--scx-waveform-paint\)/
  );
  assert.match(
    css,
    /MuiButton-text:not\(\.Mui-selected\):not\(\.MuiButton-colorContrast\)/
  );
});

test("averageRgbFromCoverPixels prefers saturated pixels over neutrals", () => {
  const { ScxSettings } = loadScxSettings();
  const size = 4;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 255;
    data[i + 1] = 255;
    data[i + 2] = 255;
    data[i + 3] = 255;
  }
  data[0] = 40;
  data[1] = 80;
  data[2] = 200;
  const rgb = ScxSettings.averageRgbFromCoverPixels({
    data,
    width: size,
    height: size,
  });
  assert.ok(rgb);
  assert.equal(rgb.r, 40);
  assert.equal(rgb.g, 80);
  assert.equal(rgb.b, 200);
});

test("sanitizeHeroBackgroundStyle accepts cover", () => {
  const { ScxSettings } = loadScxSettings();
  assert.equal(ScxSettings.sanitizeHeroBackgroundStyle("cover"), "cover");
  assert.equal(
    ScxSettings.sanitizeHeroBackgroundStyle("not-a-style"),
    ScxSettings.DEFAULTS.heroBackgroundStyle
  );
});

test("findCatalogTheme resolves aliases and catalog ids", () => {
  const { ScxSettings } = loadScxSettings();
  const grove = ScxSettings.findCatalogTheme("grove");
  assert.ok(grove);
  assert.equal(grove.group.id, "homage");
  assert.equal(grove.theme.id, "grove");

  const spotify = ScxSettings.findCatalogTheme("spotify");
  assert.ok(spotify);
  assert.equal(spotify.theme.id, "grove");

  assert.equal(ScxSettings.findCatalogTheme("custom"), null);
  assert.equal(ScxSettings.findCatalogTheme("c_abc123"), null);
});

test("heroStylesForTheme follows catalog groups", () => {
  const { ScxSettings } = loadScxSettings();

  function assertHeroStyles(themeId, background, waveform, label) {
    const styles = ScxSettings.heroStylesForTheme(themeId);
    assert.ok(styles, label);
    assert.equal(styles.heroBackgroundStyle, background, label);
    assert.equal(styles.heroWaveformStyle, waveform, label);
  }

  for (const group of ScxSettings.THEME_GROUPS) {
    for (const theme of group.themes) {
      const background =
        theme.id === "default"
          ? "default"
          : group.id === "accent"
            ? "accent"
            : "cover";
      const waveform = theme.id === "default" ? "default" : "accent";
      assertHeroStyles(
        theme.id,
        background,
        waveform,
        `${group.id}/${theme.id}`
      );
    }
  }

  assertHeroStyles("spotify", "cover", "accent", "alias homage");
  assertHeroStyles("terminal", "accent", "accent", "alias accent");
  assertHeroStyles("default", "default", "default", "default theme");
  assert.equal(ScxSettings.heroStylesForTheme("custom"), null);
  assert.equal(ScxSettings.heroStylesForTheme("c_abc123"), null);
});

test("applyDocumentHero toggles background and waveform classes", () => {
  const { ScxSettings, classList, documentElement } = loadScxSettings();
  ScxSettings.applyDocumentHero(documentElement, {
    enabled: true,
    heroBackgroundStyle: "accent",
    heroWaveformStyle: "text",
  });
  assert.deepEqual(classList.toArray(), [
    "scx-hero-bg-accent",
    "scx-hero-waveform-text",
  ]);

  ScxSettings.applyDocumentHero(documentElement, {
    enabled: true,
    heroBackgroundStyle: "cover",
    heroWaveformStyle: "default",
  });
  assert.deepEqual(classList.toArray(), ["scx-hero-bg-cover"]);

  ScxSettings.applyDocumentHero(documentElement, {
    enabled: true,
    heroBackgroundStyle: "default",
    heroWaveformStyle: "default",
  });
  assert.deepEqual(classList.toArray(), []);

  ScxSettings.applyDocumentHero(documentElement, {
    enabled: false,
    heroBackgroundStyle: "transparent",
    heroWaveformStyle: "accent",
  });
  assert.deepEqual(classList.toArray(), []);
});

test("watchOwnRoot restores layout classes for default theme", () => {
  const content = readContentSources();
  assert.match(content, /function rootNeedsPaint/);
  assert.match(content, /featureClassesNeedPaint\(root, settings\)/);
  assert.doesNotMatch(content, /FEATURE_CLASS_TOGGLES/);
  assert.doesNotMatch(content, /function wantsFeatureClasses/);
  assert.doesNotMatch(
    content,
    /if \(!latestSettings\.enabled \|\| !theme \|\| theme === "default"\)/
  );
  assert.match(
    content,
    /if \(!rootNeedsPaint\(root, latestSettings\)\)/
  );
});

test("completeCoverHostRequest merges pending theme patch on grant", () => {
  const background = fs.readFileSync(
    path.join(ROOT, "background.js"),
    "utf8"
  );
  const localStore = {};
  const syncStore = {};
  const { completeCoverHostRequest } = vm.runInNewContext(
    `${background}\n({ completeCoverHostRequest });`,
    {
      chrome: {
        scripting: {
          insertCSS() {},
          removeCSS() {
            return Promise.resolve();
          },
          executeScript() {},
        },
        tabs: {
          query(_query, callback) {
            callback([]);
          },
        },
        webNavigation: {
          onCommitted: { addListener() {} },
          onCompleted: { addListener() {} },
          onHistoryStateUpdated: { addListener() {} },
          onDOMContentLoaded: { addListener() {} },
          getAllFrames() {},
        },
        runtime: {
          lastError: undefined,
          onInstalled: { addListener() {} },
          onStartup: { addListener() {} },
          onMessage: { addListener() {} },
        },
        permissions: {
          contains(_opts, callback) {
            callback(false);
          },
          onAdded: { addListener() {} },
          request() {},
        },
        storage: {
          local: {
            get(keys, callback) {
              const key = typeof keys === "string" ? keys : keys[0];
              callback({ [key]: localStore[key] });
            },
            remove(key, callback) {
              delete localStore[key];
              if (callback) {
                callback();
              }
            },
          },
          sync: {
            get(keys, callback) {
              const key = typeof keys === "string" ? keys : keys[0];
              callback({ [key]: syncStore[key] });
            },
            set(data, callback) {
              Object.assign(syncStore, data);
              if (callback) {
                callback();
              }
            },
          },
        },
      },
    },
    { filename: "background.js" }
  );

  localStore.scxCoverPermissionPending = {
    fallbackHeroBackgroundStyle: "accent",
    patch: {
      theme: "midnight",
      heroWaveformStyle: "accent",
    },
  };

  completeCoverHostRequest(true);

  assert.equal("scxCoverPermissionPending" in localStore, false);
  assert.equal(syncStore.scxSettings.theme, "midnight");
  assert.equal(syncStore.scxSettings.heroWaveformStyle, "accent");
  assert.equal(syncStore.scxSettings.heroBackgroundStyle, "cover");
});

test("isOpaqueChildUrl and isSoundCloudUrl classify inject targets", () => {
  const background = fs.readFileSync(
    path.join(ROOT, "background.js"),
    "utf8"
  );
  const { isSoundCloudUrl, isOpaqueChildUrl } = vm.runInNewContext(
    `${background}\n({ isSoundCloudUrl, isOpaqueChildUrl });`,
    {
      chrome: {
        scripting: {
          insertCSS() {},
          removeCSS() {
            return Promise.resolve();
          },
          executeScript() {},
        },
        tabs: { query() {} },
        webNavigation: {
          onCommitted: { addListener() {} },
          onCompleted: { addListener() {} },
          onHistoryStateUpdated: { addListener() {} },
          onDOMContentLoaded: { addListener() {} },
          getAllFrames() {},
        },
        runtime: {
          onInstalled: { addListener() {} },
          onStartup: { addListener() {} },
          onMessage: { addListener() {} },
        },
        permissions: {
          contains() {},
          onAdded: { addListener() {} },
        },
      },
    },
    { filename: "background.js" }
  );

  assert.equal(isSoundCloudUrl("https://soundcloud.com/n/tracks/123"), true);
  assert.equal(
    isSoundCloudUrl("https://soundcloud.com/discover?v2_layout=1"),
    true
  );
  assert.equal(isSoundCloudUrl("https://example.com/n/x"), false);
  assert.equal(isOpaqueChildUrl("about:blank"), true);
  assert.equal(
    isOpaqueChildUrl("blob:https://soundcloud.com/abc"),
    true
  );
  assert.equal(isOpaqueChildUrl("https://soundcloud.com/n/x"), false);
  assert.equal(isOpaqueChildUrl(null), false);
});

test("SPA parent history update strips leftover CSS and injects JS only", () => {
  const background = fs.readFileSync(
    path.join(ROOT, "background.js"),
    "utf8"
  );
  const listeners = {
    onCommitted: [],
    onCompleted: [],
    onHistoryStateUpdated: [],
    onDOMContentLoaded: [],
    onInstalled: [],
    onStartup: [],
  };
  const insertCalls = [];
  const removeCalls = [];
  const execFiles = [];
  let frames = [
    { frameId: 0, url: "https://soundcloud.com/electrypnose/zhglcsi" },
    { frameId: 3, url: "https://soundcloud.com/n/tracks/123" },
  ];
  const soundCloudTabs = [{ id: 9, url: "https://soundcloud.com/" }];

  vm.runInNewContext(background, {
    chrome: {
      scripting: {
        insertCSS(opts) {
          insertCalls.push(opts);
          return Promise.resolve();
        },
        removeCSS(opts) {
          removeCalls.push(opts);
          return {
            then(onFulfilled) {
              return Promise.resolve(onFulfilled());
            },
            catch() {
              return this;
            },
          };
        },
        executeScript(opts) {
          if (opts && opts.files) {
            execFiles.push(opts);
          }
          const result = [{ result: false }];
          return {
            then(onFulfilled) {
              return Promise.resolve(onFulfilled(result));
            },
            catch() {
              return this;
            },
          };
        },
      },
      tabs: {
        query(_query, cb) {
          cb(soundCloudTabs);
        },
      },
      webNavigation: {
        onCommitted: {
          addListener(fn) {
            listeners.onCommitted.push(fn);
          },
        },
        onCompleted: {
          addListener(fn) {
            listeners.onCompleted.push(fn);
          },
        },
        onHistoryStateUpdated: {
          addListener(fn) {
            listeners.onHistoryStateUpdated.push(fn);
          },
        },
        onDOMContentLoaded: {
          addListener(fn) {
            listeners.onDOMContentLoaded.push(fn);
          },
        },
        getAllFrames(_query, cb) {
          cb(frames);
        },
      },
      runtime: {
        lastError: undefined,
        onInstalled: {
          addListener(fn) {
            listeners.onInstalled.push(fn);
          },
        },
        onStartup: {
          addListener(fn) {
            listeners.onStartup.push(fn);
          },
        },
        onMessage: { addListener() {} },
      },
      permissions: {
        contains() {},
        onAdded: { addListener() {} },
      },
    },
  });

  assert.equal(listeners.onInstalled.length, 1);
  assert.equal(listeners.onStartup.length, 1);
  listeners.onInstalled[0]();
  assert.equal(insertCalls.length, 0);
  assert.ok(removeCalls.length >= 1);
  assert.equal(
    Array.from(removeCalls[0].files).join(","),
    "styles.css,iframe-player.css,shared/tokens.css,themes.css"
  );
  assert.equal(removeCalls[0].target.tabId, 9);
  assert.equal(removeCalls[0].target.allFrames, true);

  const removeBeforeNav = removeCalls.length;
  listeners.onHistoryStateUpdated[0]({
    frameId: 0,
    tabId: 9,
    url: "https://soundcloud.com/electrypnose/zhglcsi",
  });
  assert.equal(insertCalls.length, 0);
  assert.ok(removeCalls.length > removeBeforeNav);
  assert.equal(execFiles.length, 1);
  assert.equal(execFiles[0].target.frameIds[0], 3);

  listeners.onCompleted[0]({
    frameId: 3,
    tabId: 9,
    url: "https://soundcloud.com/n/tracks/123",
  });
  assert.equal(insertCalls.length, 0);

  frames = [
    { frameId: 0, url: "https://example.com/" },
    { frameId: 4, url: "about:blank" },
  ];
  listeners.onCommitted[0]({
    frameId: 4,
    tabId: 9,
    url: "about:blank",
  });
  assert.equal(insertCalls.length, 0);
});
