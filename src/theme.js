// OVERPRINT design tokens (see DESIGN.md) + settings persistence.

// --- ink math -------------------------------------------------------------

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map(v =>
    Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0').toUpperCase()).join('');
}

function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex([0, 1, 2].map(i => A[i] + (B[i] - A[i]) * t));
}

// Derived inks follow one press formula: pale tile tint on paper, deep tile
// on black stock, a lightened accent for dark mode, and a press-dark err
// shade that stays visible on its own tile in light mode.
function makeInk(name, accent) {
  return {
    name,
    tile: { light: mixHex(accent, '#FFFFFF', 0.78), dark: mixHex(accent, '#17141B', 0.68) },
    accent: { light: accent, dark: mixHex(accent, '#FFFFFF', 0.22) },
    err: { light: mixHex(accent, '#1A1714', 0.48), dark: mixHex(accent, '#FFFFFF', 0.22) },
  };
}

// `err` is the misregistration ghost: a press-dark shade of the same ink
// that clears 3:1 against its tile in light mode (the raw accents don't —
// yellow-on-yellow was 1.12:1). Dark-mode accents already clear it.
// The first five drums are hand-tuned (see DESIGN.md); the rest are real
// risograph drum colors run through the same formula, ordered so
// neighboring layers stay distinguishable up to a 15-layer cube.
export const INKS = [
  { name: 'Fluoro Pink', tile: { light: '#FFD6EA', dark: '#52203D' }, accent: { light: '#FF48B0', dark: '#FF6EC0' }, err: { light: '#C4207E', dark: '#FF6EC0' } },
  { name: 'Orange',      tile: { light: '#FFE0C2', dark: '#4E2A14' }, accent: { light: '#FF6C2F', dark: '#FF9147' }, err: { light: '#B23E0A', dark: '#FF9147' } },
  { name: 'Yellow',      tile: { light: '#FFF3B8', dark: '#4A3F12' }, accent: { light: '#FFE800', dark: '#FFD91A' }, err: { light: '#8A7500', dark: '#FFD91A' } },
  { name: 'Green',       tile: { light: '#CBEED3', dark: '#143A26' }, accent: { light: '#00A95C', dark: '#2FC97C' }, err: { light: '#00703C', dark: '#2FC97C' } },
  { name: 'Blue',        tile: { light: '#C9DFF5', dark: '#142F4A' }, accent: { light: '#0078BF', dark: '#4FA3E8' }, err: { light: '#004F80', dark: '#4FA3E8' } },
  makeInk('Purple', '#765BA7'),
  makeInk('Red', '#FF665E'),
  makeInk('Teal', '#00838A'),
  makeInk('Flat Gold', '#BB8B41'),
  makeInk('Cornflower', '#62A8E5'),
  makeInk('Burgundy', '#914E72'),
  makeInk('Turquoise', '#00AA93'),
  makeInk('Apricot', '#F6A04D'),
  makeInk('Violet', '#9D7AD2'),
  makeInk('Raspberry', '#D1517A'),
];

// The CSS custom properties for pass colors are generated from INKS so the
// stylesheet never needs to know how many layers a puzzle has.
export function applyInkVars(count, themeId) {
  const root = document.documentElement;
  for (let i = 0; i < count; i++) {
    const ink = INKS[i];
    root.style.setProperty(`--p${i}t`, ink.tile[themeId]);
    root.style.setProperty(`--p${i}a`, ink.accent[themeId]);
    root.style.setProperty(`--p${i}e`, ink.err[themeId]);
  }
}

export const THEMES = {
  light: {
    bg: '#FAF6EE', panel: '#FFFCF5',
    ink: '#1A1714', ink2: '#6B6257',
    tileInk: '#1A1714',
    block: '#1A1714',
    hemiSky: '#fff8ec', hemiGround: '#c9beae', keyLight: '#fff4e0',
  },
  dark: {
    bg: '#17141B', panel: '#211D26',
    ink: '#F4EDE0', ink2: '#9C9489',
    tileInk: '#F4EDE0',
    block: '#F4EDE0',
    hemiSky: '#4a4452', hemiGround: '#171219', keyLight: '#d9cff0',
  },
};

// Tile faces, named like ink cartridges. letterScale compensates for
// faces with unusually small or large x-height boxes.
export const FONTS = [
  { id: 'press',    name: 'Press',    css: '"Azeret Mono", ui-monospace, monospace', weight: 600, letterScale: 1 },
  { id: 'foundry',  name: 'Foundry',  css: '"Instrument Serif", Georgia, serif',     weight: 400, letterScale: 1.08 },
  { id: 'studio',   name: 'Studio',   css: '"Bricolage Grotesque", system-ui, sans-serif', weight: 600, letterScale: 1 },
  { id: 'terminal', name: 'Terminal', css: '"VT323", monospace',                     weight: 400, letterScale: 1.25 },
];

export const SIZES = [14, 16, 18, 21];

const SETTINGS_KEY = 'xw3d-settings';

export function loadSettings() {
  const prefersDark = globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches;
  // showBlanks: blank-square markers in the 3D cube are off by default so the
  // cube reads as a lattice of words rather than a solid block.
  const defaults = { theme: prefersDark ? 'dark' : 'light', fontId: 'press', sizeIdx: 1, showBlanks: false };
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null');
    if (!saved) return defaults;
    return {
      theme: saved.theme in THEMES ? saved.theme : defaults.theme,
      fontId: FONTS.some(f => f.id === saved.fontId) ? saved.fontId : defaults.fontId,
      sizeIdx: Number.isInteger(saved.sizeIdx) && saved.sizeIdx >= 0 && saved.sizeIdx < SIZES.length
        ? saved.sizeIdx : defaults.sizeIdx,
      showBlanks: typeof saved.showBlanks === 'boolean' ? saved.showBlanks : defaults.showBlanks,
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(s) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

export function fontById(id) {
  return FONTS.find(f => f.id === id) ?? FONTS[0];
}

// Push settings into the DOM: theme attribute drives all CSS variables,
// --font-tile and --type-scale drive the 2D grid and clue sizing.
export function applySettingsToDOM(settings) {
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  const font = fontById(settings.fontId);
  root.style.setProperty('--font-tile', font.css);
  root.style.setProperty('--tile-weight', String(font.weight));
  root.style.setProperty('--tile-letter-scale', String(font.letterScale));
  root.style.setProperty('--type-scale', String(SIZES[settings.sizeIdx] / 16));
}
