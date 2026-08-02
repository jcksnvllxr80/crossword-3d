import './style.css';
import { buildModel, createState, AXES } from './puzzle.js';
import { createScene } from './scene.js';
import { createPanel } from './panel.js';
import { loadSettings, saveSettings, applySettingsToDOM, applyInkVars, FONTS, SIZES } from './theme.js';
import placeholder from './placeholder-puzzle.js';

// The curated dataset is generated into src/data/puzzle.json; fall back to
// the placeholder so the app still boots before generation.
const dataModules = import.meta.glob('./data/puzzle.json', { eager: true });
const curated = dataModules['./data/puzzle.json']?.default ?? placeholder;

// A print-shop edition (freshly generated puzzle) takes over when present.
function loadEdition() {
  try {
    const e = JSON.parse(localStorage.getItem('xw3d-edition') ?? 'null');
    if (e && Number.isInteger(e.size) && e.size >= 3 && e.size <= 15 &&
        typeof e.title === 'string' &&
        Array.isArray(e.layers) && e.layers.length === e.size &&
        Array.isArray(e.slots) && e.slots.length > 0) return e;
  } catch { /* corrupt edition: fall through to curated */ }
  return null;
}
const edition = loadEdition();
const isEdition = edition !== null;
const puzzleData = edition ?? curated;

const model = buildModel(puzzleData);
const state = createState(model);
const settings = loadSettings();
applySettingsToDOM(settings);
applyInkVars(model.size, settings.theme);
// Tiles shrink so any cube size fits the press sheet's width.
document.documentElement.style.setProperty('--tile-max', `calc(378px / ${model.size})`);

document.title = `Crossword 3D — ${model.title}`;

const els = {
  printShop: document.getElementById('print-shop'),
  printCancel: document.getElementById('print-cancel'),
  shopSize: document.getElementById('shop-size'),
  sizeDown: document.getElementById('size-down'),
  sizeUp: document.getElementById('size-up'),
  densitySwitch: document.getElementById('density-switch'),
  blanksToggle: document.getElementById('blanks-toggle'),
  printNew: document.getElementById('print-new'),
  returnCurated: document.getElementById('return-curated'),
  shopStatus: document.getElementById('shop-status'),
  colophon: document.getElementById('colophon'),
  fontBlocks: document.getElementById('font-blocks'),
  sizeSlider: document.getElementById('size-slider'),
  picaReadout: document.getElementById('pica-readout'),
  themeToggle: document.getElementById('theme-toggle'),
  stageHint: document.getElementById('stage-hint'),
  axisSwitch: document.getElementById('axis-switch'),
  layerTabs: document.getElementById('layer-tabs'),
  pressSheet: document.getElementById('press-sheet'),
  sheetTitle: document.getElementById('sheet-title'),
  sheetSub: document.getElementById('sheet-sub'),
  restack: document.getElementById('restack'),
  grid2d: document.getElementById('grid2d'),
  activeClue: document.getElementById('active-clue'),
  check: document.getElementById('check'),
  revealCell: document.getElementById('reveal-cell'),
  revealAll: document.getElementById('reveal-all'),
  clearAll: document.getElementById('clear-all'),
  checkNote: document.getElementById('check-note'),
  clues: document.getElementById('clues'),
  victory: document.getElementById('victory'),
  victoryColophon: document.getElementById('victory-colophon'),
  victoryClose: document.getElementById('victory-close'),
};

els.colophon.textContent = isEdition
  ? `${model.size}×${model.size}×${model.size} · ${model.title}`
  : `No. 001 · ${model.title}`;

// --- selection state ----------------------------------------------------

const sel = { axis: 'z', index: null, slot: null, cell: null };
let revealedAll = false;
// A grid restored already-complete was revealed or solved in a past session —
// never re-fire the celebration for it.
let celebrated = state.isComplete();

const scene = createScene({
  canvas: document.getElementById('scene'),
  model,
  describeCell: ci => {
    const c = model.cells[ci];
    return {
      letter: state.entries[ci] || null,
      number: c.number,
      through: c.through,
      wrong: state.wrong.has(ci),
    };
  },
  onCellClick: ci => selectCell(ci, { toggle: true }),
});
scene.setConfig({ themeId: settings.theme, fontId: settings.fontId, sizeIdx: settings.sizeIdx, axis: sel.axis, showBlanks: settings.showBlanks });

const panel = createPanel({
  els, model, state,
  on: {
    axisChange,
    sliceSelect,
    cellClick: ci => selectCell(ci, { toggle: true }),
    clueClick: selectSlot,
  },
});

function sync() {
  panel.render(sel);
  els.revealCell.disabled = sel.cell === null;
  els.printShop.hidden = sel.index !== null;
  scene.setFocus(sel.index);
  scene.setHighlight(new Set(sel.slot?.cells ?? []), sel.cell);
  scene.refresh();
}

// Order in which direction toggling cycles at a cell, per slice axis:
// the two in-plane directions first, then the crossing one.
function dirOrder() {
  const { u, v } = AXES[sel.axis];
  return [u, v, sel.axis];
}

function pickSlot(ci, { toggle = false, dirPref = null } = {}) {
  const options = model.slotsOfCell(ci);
  const order = dirOrder().filter(d => options[d]);
  if (!order.length) return null;
  if (toggle && sel.cell === ci && sel.slot) {
    const i = order.indexOf(sel.slot.dir);
    return options[order[(i + 1) % order.length]];
  }
  if (dirPref && options[dirPref]) return options[dirPref];
  if (sel.slot && options[sel.slot.dir]) return options[sel.slot.dir];
  return options[order[0]];
}

function selectCell(ci, opts = {}) {
  const c = model.cells[ci];
  if (c.block) return;
  sel.slot = pickSlot(ci, opts);
  sel.cell = ci;
  sel.index = c[sel.axis];
  els.stageHint.classList.add('hidden');
  sync();
}

function selectSlot(slot) {
  const firstEmpty = slot.cells.find(ci => !state.entries[ci]);
  const target = firstEmpty ?? slot.cells[0];
  sel.slot = slot;
  sel.cell = target;
  sel.index = model.cells[target][sel.axis];
  sync();
}

function sliceSelect(i) {
  sel.index = i;
  if (sel.cell === null || model.cells[sel.cell][sel.axis] !== i) {
    sel.slot = null;
    sel.cell = null;
  }
  els.stageHint.classList.add('hidden');
  sync();
}

function axisChange(axis) {
  sel.axis = axis;
  scene.setConfig({ axis });
  sel.index = sel.cell !== null ? model.cells[sel.cell][axis] : null;
  sync();
}

function restack() {
  sel.index = null;
  sel.slot = null;
  sel.cell = null;
  sync();
}

// --- typing -------------------------------------------------------------

function moveInSlot(delta) {
  if (!sel.slot || sel.cell === null) return false;
  const pos = sel.slot.cells.indexOf(sel.cell);
  const next = pos + delta;
  if (next < 0 || next >= sel.slot.cells.length) return false;
  sel.cell = sel.slot.cells[next];
  sel.index = model.cells[sel.cell][sel.axis];
  return true;
}

function placeLetter(letter) {
  if (sel.cell === null) return;
  state.set(sel.cell, letter);
  moveInSlot(1);
  sync();
  maybeCelebrate();
}

function backspace() {
  if (sel.cell === null) return;
  if (state.entries[sel.cell]) {
    state.set(sel.cell, '');
  } else if (moveInSlot(-1)) {
    state.set(sel.cell, '');
  }
  sync();
}

function moveInSlice(du, dv) {
  if (sel.index === null) return;
  const { u, v } = AXES[sel.axis];
  const cur = sel.cell !== null ? model.cells[sel.cell] : null;
  let ui = cur ? cur[u] : 0;
  let vi = cur ? cur[v] : 0;
  if (!cur) { selectFirstInSlice(); return; }
  while (true) {
    ui += du; vi += dv;
    if (ui < 0 || vi < 0 || ui >= model.size || vi >= model.size) return;
    const coord = { [sel.axis]: sel.index, [u]: ui, [v]: vi };
    const ci = model.idx(coord.x, coord.y, coord.z);
    if (!model.cells[ci].block) {
      selectCell(ci, { dirPref: du !== 0 ? u : v });
      return;
    }
  }
}

function selectFirstInSlice() {
  if (sel.index === null) return;
  const { u, v } = AXES[sel.axis];
  for (let vi = 0; vi < model.size; vi++) {
    for (let ui = 0; ui < model.size; ui++) {
      const coord = { [sel.axis]: sel.index, [u]: ui, [v]: vi };
      const ci = model.idx(coord.x, coord.y, coord.z);
      if (!model.cells[ci].block) { selectCell(ci); return; }
    }
  }
}

function cycleSlot(delta) {
  const slots = model.slots;
  const from = sel.slot ? sel.slot.order : (delta < 0 ? 0 : -1);
  const next = slots[(from + delta + slots.length) % slots.length];
  selectSlot(next);
}

document.addEventListener('keydown', e => {
  const t = e.target;
  if (e.key === 'Escape' && !els.victory.hidden) {
    e.preventDefault();
    els.victory.hidden = true;
    return;
  }
  // Native keyboard behavior wins on real controls (masthead, actions…).
  // Grid cells are buttons too, but they ARE the puzzle surface.
  if (t instanceof HTMLElement &&
      t.closest('button, input, select, textarea, a, [tabindex]') &&
      !t.closest('#grid2d')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  if (/^[a-zA-Z]$/.test(e.key)) {
    e.preventDefault();
    if (sel.index === null) return;
    if (sel.cell === null) selectFirstInSlice();
    placeLetter(e.key.toUpperCase());
    return;
  }
  switch (e.key) {
    case 'Backspace': e.preventDefault(); backspace(); break;
    case 'ArrowLeft': e.preventDefault(); moveInSlice(-1, 0); break;
    case 'ArrowRight': e.preventDefault(); moveInSlice(1, 0); break;
    case 'ArrowUp': e.preventDefault(); moveInSlice(0, -1); break;
    case 'ArrowDown': e.preventDefault(); moveInSlice(0, 1); break;
    case ' ':
    case 'Enter':
      e.preventDefault();
      if (sel.cell !== null) selectCell(sel.cell, { toggle: true });
      break;
    case 'Tab':
      // Only claim Tab while solving; otherwise it moves DOM focus so the
      // masthead and action buttons stay reachable by keyboard.
      if (sel.cell === null && sel.slot === null) return;
      e.preventDefault();
      cycleSlot(e.shiftKey ? -1 : 1);
      break;
    case '[': if (sel.index !== null && sel.index > 0) sliceSelect(sel.index - 1); break;
    case ']': if (sel.index !== null && sel.index < model.size - 1) sliceSelect(sel.index + 1); break;
    case 'Escape': restack(); break;
  }
});

// --- actions ------------------------------------------------------------

els.restack.addEventListener('click', restack);

els.check.addEventListener('click', () => {
  const { bad, filled } = state.check();
  els.checkNote.textContent =
    filled === 0 ? 'nothing printed yet'
      : bad === 0 ? 'in register so far'
        : `${bad} misprint${bad === 1 ? '' : 's'}`;
  sync();
});

els.revealCell.addEventListener('click', () => {
  if (sel.cell === null) return;
  state.revealCell(sel.cell);
  sync();
  maybeCelebrate();
});

els.revealAll.addEventListener('click', () => {
  if (!confirm('Reveal the entire puzzle?')) return;
  revealedAll = true;
  state.revealAll();
  sync();
});

els.clearAll.addEventListener('click', () => {
  if (!confirm('Clear all your letters?')) return;
  revealedAll = false;
  celebrated = false;
  state.clearAll();
  els.checkNote.textContent = '';
  sync();
});

function maybeCelebrate() {
  if (celebrated || revealedAll || !state.isComplete()) return;
  celebrated = true;
  const date = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  els.victoryColophon.textContent = `${model.title} · ${date} · Edition 1 of 1`;
  els.victory.hidden = false;
  els.victoryClose.focus();
  scene.celebrate();
}

els.victoryClose.addEventListener('click', () => {
  els.victory.hidden = true;
});

// --- masthead controls --------------------------------------------------

els.themeToggle.setAttribute('aria-pressed', String(settings.theme === 'dark'));
els.themeToggle.addEventListener('click', () => {
  settings.theme = settings.theme === 'light' ? 'dark' : 'light';
  saveSettings(settings);
  applySettingsToDOM(settings);
  applyInkVars(model.size, settings.theme);
  els.themeToggle.setAttribute('aria-pressed', String(settings.theme === 'dark'));
  scene.setConfig({ themeId: settings.theme });
  sync();
});

const fontBtns = FONTS.map(f => {
  const btn = document.createElement('button');
  btn.className = 'font-block';
  btn.style.fontFamily = f.css;
  btn.textContent = 'A';
  btn.title = f.name;
  btn.setAttribute('aria-label', `${f.name} typeface`);
  btn.setAttribute('aria-pressed', 'false');
  btn.addEventListener('click', () => {
    settings.fontId = f.id;
    saveSettings(settings);
    applySettingsToDOM(settings);
    scene.setConfig({ fontId: f.id });
    renderFontBtns();
  });
  els.fontBlocks.appendChild(btn);
  return btn;
});

function renderFontBtns() {
  fontBtns.forEach((btn, i) => {
    const active = FONTS[i].id === settings.fontId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}
renderFontBtns();

// Blank-square markers in the cube: off by default so the cube reads as a
// floating lattice of words you can spin and click straight into.
function renderBlanksToggle() {
  els.blanksToggle.classList.toggle('active', settings.showBlanks);
  els.blanksToggle.setAttribute('aria-pressed', String(settings.showBlanks));
}
els.blanksToggle.addEventListener('click', () => {
  settings.showBlanks = !settings.showBlanks;
  saveSettings(settings);
  renderBlanksToggle();
  scene.setConfig({ showBlanks: settings.showBlanks });
});
renderBlanksToggle();

els.sizeSlider.value = String(settings.sizeIdx);
els.picaReadout.textContent = `${SIZES[settings.sizeIdx]} pt`;
els.sizeSlider.setAttribute('aria-valuetext', `${SIZES[settings.sizeIdx]} pt`);
els.sizeSlider.addEventListener('input', () => {
  settings.sizeIdx = Number(els.sizeSlider.value);
  saveSettings(settings);
  applySettingsToDOM(settings);
  els.picaReadout.textContent = `${SIZES[settings.sizeIdx]} pt`;
  els.sizeSlider.setAttribute('aria-valuetext', `${SIZES[settings.sizeIdx]} pt`);
  scene.setConfig({ sizeIdx: settings.sizeIdx });
});

// --- print shop ---------------------------------------------------------

const SHOP_TITLES = ['Second Pressing', 'Proof Copy', 'Overrun', 'Test Print', 'Late Edition', 'Bootleg', 'Special Run', 'Reprint'];

function shopStageLine({ stage, detail }) {
  switch (stage) {
    case 'through': return 'Setting the registration pins…';
    case 'patterns': return 'Cutting stencils…';
    case 'layer':
      return detail && typeof detail === 'object' && 'layer' in detail
        ? `Printing pass ${detail.layer + 1} of ${detail.of}${detail.attempt > 1 ? ` · attempt ${detail.attempt}` : ''}…`
        : 'Printing passes…';
    case 'lookup': return `Consulting the dictionary — ${detail} lookups…`;
    case 'clues': return 'Extracting clues from the dictionary…';
    default: return 'Inking the drums…';
  }
}

let shopSize = (() => {
  const saved = Number(localStorage.getItem('xw3d-shop-size'));
  return Number.isInteger(saved) && saved >= 3 && saved <= 15 ? saved : model.size;
})();
let printing = false;

// How much of each layer carries words: thin/medium print sparse floating
// strips (a lattice you can see through), dense is a classic packed grid.
const DENSITIES = [
  { id: 'thin', title: 'Sparse lattice — the fewest words' },
  { id: 'medium', title: 'Roomy — lighter than a newspaper grid' },
  { id: 'dense', title: 'Classic packed crossword' },
];
let shopDensity = (() => {
  const saved = localStorage.getItem('xw3d-shop-density');
  return DENSITIES.some(d => d.id === saved) ? saved : 'medium';
})();
const densityBtns = DENSITIES.map(d => {
  const btn = document.createElement('button');
  btn.className = 'axis-btn';
  btn.textContent = d.id;
  btn.title = d.title;
  btn.setAttribute('aria-pressed', 'false');
  btn.addEventListener('click', () => {
    shopDensity = d.id;
    try { localStorage.setItem('xw3d-shop-density', d.id); } catch { /* fine */ }
    renderShop();
  });
  els.densitySwitch.appendChild(btn);
  return btn;
});

function renderShop() {
  els.shopSize.textContent = `${shopSize}×${shopSize}×${shopSize}`;
  els.sizeDown.disabled = printing || shopSize <= 3;
  els.sizeUp.disabled = printing || shopSize >= 15;
  densityBtns.forEach((btn, i) => {
    const active = DENSITIES[i].id === shopDensity;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
    btn.disabled = printing;
  });
  els.printNew.disabled = printing;
  els.printCancel.hidden = !printing;
  els.returnCurated.hidden = !isEdition || printing;
}

function shopStatus(text) {
  els.shopStatus.textContent = text;
}

els.sizeDown.addEventListener('click', () => {
  shopSize = Math.max(3, shopSize - 1);
  try { localStorage.setItem('xw3d-shop-size', String(shopSize)); } catch { /* fine */ }
  renderShop();
});
els.sizeUp.addEventListener('click', () => {
  shopSize = Math.min(15, shopSize + 1);
  try { localStorage.setItem('xw3d-shop-size', String(shopSize)); } catch { /* fine */ }
  renderShop();
});

let activePress = null; // { worker, timeout } while a print is running

function stopPress() {
  if (!activePress) return;
  clearTimeout(activePress.timeout);
  activePress.worker.terminate();
  activePress = null;
  printing = false;
  renderShop();
}

els.printNew.addEventListener('click', () => {
  if (printing) return;
  printing = true;
  renderShop();
  shopStatus('Warming up the press…');

  const seed = Math.floor(Math.random() * 1e9);
  const worker = new Worker(new URL('./gen-worker.js', import.meta.url), { type: 'module' });
  const fail = msg => {
    stopPress();
    shopStatus(`The press jammed — ${msg}. Try again.`);
  };
  const timeout = setTimeout(() => fail('it timed out'), shopSize >= 10 ? 600000 : 300000);
  activePress = { worker, timeout };

  worker.onmessage = e => {
    const d = e.data;
    if (d.type === 'progress') {
      shopStatus(shopStageLine(d));
    } else if (d.type === 'done') {
      clearTimeout(timeout);
      const p = d.puzzle;
      p.title = `${SHOP_TITLES[seed % SHOP_TITLES.length]} #${String(seed).padStart(4, '0').slice(-4)}`;
      try {
        localStorage.setItem('xw3d-edition', JSON.stringify(p));
        location.reload();
      } catch {
        fail('the edition would not fit in storage');
      }
    } else if (d.type === 'error') {
      fail(d.message);
    }
  };
  worker.onerror = err => {
    fail(err.message || 'the press broke');
  };
  worker.postMessage({ size: shopSize, seed, density: shopDensity });
});

els.printCancel.addEventListener('click', () => {
  stopPress();
  shopStatus('Press stopped — nothing was printed.');
});

els.returnCurated.addEventListener('click', () => {
  localStorage.removeItem('xw3d-edition');
  location.reload();
});

renderShop();

// Letter textures are stamped onto canvases; re-stamp once webfonts land.
document.fonts.ready.then(() => scene.restamp());

sync();
