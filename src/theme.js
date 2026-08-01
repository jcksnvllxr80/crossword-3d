// OVERPRINT design tokens (see DESIGN.md) + settings persistence.

// `err` is the misregistration ghost: a press-dark shade of the same ink
// that clears 3:1 against its tile in light mode (the raw accents don't —
// yellow-on-yellow was 1.12:1). Dark-mode accents already clear it.
export const INKS = [
  { name: 'Fluoro Pink', tile: { light: '#FFD6EA', dark: '#52203D' }, accent: { light: '#FF48B0', dark: '#FF6EC0' }, err: { light: '#C4207E', dark: '#FF6EC0' } },
  { name: 'Orange',      tile: { light: '#FFE0C2', dark: '#4E2A14' }, accent: { light: '#FF6C2F', dark: '#FF9147' }, err: { light: '#B23E0A', dark: '#FF9147' } },
  { name: 'Yellow',      tile: { light: '#FFF3B8', dark: '#4A3F12' }, accent: { light: '#FFE800', dark: '#FFD91A' }, err: { light: '#8A7500', dark: '#FFD91A' } },
  { name: 'Green',       tile: { light: '#CBEED3', dark: '#143A26' }, accent: { light: '#00A95C', dark: '#2FC97C' }, err: { light: '#00703C', dark: '#2FC97C' } },
  { name: 'Blue',        tile: { light: '#C9DFF5', dark: '#142F4A' }, accent: { light: '#0078BF', dark: '#4FA3E8' }, err: { light: '#004F80', dark: '#4FA3E8' } },
];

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
  const defaults = { theme: prefersDark ? 'dark' : 'light', fontId: 'press', sizeIdx: 1 };
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null');
    if (!saved) return defaults;
    return {
      theme: saved.theme in THEMES ? saved.theme : defaults.theme,
      fontId: FONTS.some(f => f.id === saved.fontId) ? saved.fontId : defaults.fontId,
      sizeIdx: Number.isInteger(saved.sizeIdx) && saved.sizeIdx >= 0 && saved.sizeIdx < SIZES.length
        ? saved.sizeIdx : defaults.sizeIdx,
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
