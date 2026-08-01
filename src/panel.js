// The press sheet: 2D view of the selected slice, clue columns, tabs.
// Pure rendering — selection state lives in main.js and is passed in.

import { AXES, DIR_NAMES, sliceGrid, sliceSlots } from './puzzle.js';
import { INKS } from './theme.js';

const AXIS_LABELS = { z: 'Layers', y: 'Floors', x: 'Walls' };

export function createPanel({ els, model, state, on }) {
  // --- static controls --------------------------------------------------

  for (const axis of ['z', 'y', 'x']) {
    const btn = document.createElement('button');
    btn.className = 'axis-btn';
    btn.dataset.axis = axis;
    btn.textContent = AXIS_LABELS[axis];
    btn.title = `Slice ${AXES[axis].hint}`;
    btn.addEventListener('click', () => on.axisChange(axis));
    els.axisSwitch.appendChild(btn);
  }

  const layerBtns = [];
  for (let i = 0; i < model.size; i++) {
    const btn = document.createElement('button');
    btn.className = 'layer-tab';
    btn.style.setProperty('--dotc', `var(--p${i}a)`);
    const digit = document.createElement('span');
    digit.textContent = String(i + 1);
    const dot = document.createElement('span');
    dot.className = 'ink-dot';
    btn.append(digit, dot);
    btn.setAttribute('aria-label', `Slice ${i + 1}`);
    btn.addEventListener('click', () => on.sliceSelect(i));
    els.layerTabs.appendChild(btn);
    layerBtns.push(btn);
  }

  // --- render -----------------------------------------------------------

  function render(sel) {
    const { axis, index } = sel;
    renderControls(sel);
    renderSheetHead(sel);
    renderGrid(sel);
    renderActiveClue(sel);
    renderClues(sel);

    els.pressSheet.style.setProperty('--tile-bg', index === null ? 'var(--panel)' : `var(--p${index}t)`);
    els.pressSheet.style.setProperty('--tile-accent', index === null ? 'var(--accent)' : `var(--p${index}a)`);
    els.pressSheet.style.setProperty('--tile-err', index === null ? 'var(--accent)' : `var(--p${index}e)`);
  }

  function renderControls({ axis, index }) {
    for (const btn of els.axisSwitch.children) {
      const active = btn.dataset.axis === axis;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    layerBtns.forEach((btn, i) => {
      const active = i === index;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
      btn.style.background = active ? `var(--p${i}a)` : '';
    });
  }

  function renderSheetHead({ axis, index }) {
    if (index === null) {
      els.sheetTitle.textContent = 'The full run';
      els.sheetSub.textContent = 'Pick a pass to start printing';
      return;
    }
    if (axis === 'z') {
      const name = model.layerNames[index];
      els.sheetTitle.textContent = `Pass ${index + 1} — ${INKS[index].name}`;
      els.sheetSub.textContent = name ? `“${name}”` : 'Across · Down';
    } else {
      els.sheetTitle.textContent = `${AXES[axis].label} ${index + 1} — ${INKS[index].name}`;
      els.sheetSub.textContent = `sliced ${AXES[axis].hint}`;
    }
  }

  function renderGrid(sel) {
    const { axis, index, slot, cell } = sel;
    // Rebuilding wipes DOM focus; restore it to the active cell afterwards
    // so keyboard position survives every keystroke's re-render.
    const focusWasInGrid = els.grid2d.contains(document.activeElement);
    els.grid2d.textContent = '';
    els.grid2d.style.gridTemplateColumns = `repeat(${model.size}, var(--tile))`;
    if (index === null) return;
    const grid = sliceGrid(model, axis, index);
    const slotCells = slot ? new Set(slot.cells) : new Set();

    for (const row of grid) {
      for (const ci of row) {
        const c = model.cells[ci];
        const btn = document.createElement('button');
        btn.className = 'cell2d';
        btn.setAttribute('role', 'gridcell');
        if (c.block) {
          btn.classList.add('block');
          btn.disabled = true;
          btn.setAttribute('aria-label', 'blocked square');
        } else {
          if (slotCells.has(ci)) btn.classList.add('in-slot');
          if (ci === cell) btn.classList.add('active');
          if (state.wrong.has(ci)) btn.classList.add('wrong');
          if (c.number) {
            const num = document.createElement('span');
            num.className = 'num';
            num.textContent = c.number;
            btn.appendChild(num);
          }
          if (c.through) {
            const reg = document.createElement('span');
            reg.className = 'reg-mark';
            reg.textContent = '⌖';
            reg.title = 'A through word passes here';
            btn.appendChild(reg);
          }
          const letter = document.createElement('span');
          letter.className = 'letter';
          letter.textContent = state.entries[ci];
          btn.appendChild(letter);
          btn.setAttribute('aria-label',
            `row ${c.y + 1} column ${c.x + 1} layer ${c.z + 1}` +
            (state.entries[ci] ? `, ${state.entries[ci]}` : ', empty'));
          btn.addEventListener('click', () => on.cellClick(ci));
          if (focusWasInGrid && ci === cell) {
            requestAnimationFrame(() => btn.focus({ preventScroll: true }));
          }
        }
        els.grid2d.appendChild(btn);
      }
    }
  }

  // Across/down numbers are scoped to their z-layer, so once the cube is
  // sliced any other way the bare "4A" is ambiguous — prefix the pass.
  function slotTag(slot, axis) {
    return axis === 'z' || slot.dir === 'z' ? slot.label : `P${slot.z + 1}·${slot.label}`;
  }

  function renderActiveClue({ slot, axis }) {
    if (!slot) {
      els.activeClue.hidden = true;
      return;
    }
    els.activeClue.hidden = false;
    els.activeClue.textContent = '';
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = slotTag(slot, axis);
    els.activeClue.append(tag, `${slot.clue} (${slot.len})`);
  }

  function slotDone(slot) {
    return slot.cells.every(ci => state.entries[ci]);
  }

  // Overview: the sheet becomes a table of contents — one row per pass
  // with its ink, its name, and how much of it is already printed.
  function renderPassList() {
    const throughCount = model.slots.filter(s => s.dir === 'z').length;
    const intro = document.createElement('p');
    intro.className = 'sheet-sub pass-intro';
    intro.textContent = `${model.size} passes, one cube — ${throughCount} through words pin them together.`;
    els.clues.appendChild(intro);

    for (let i = 0; i < model.size; i++) {
      const slots = model.slots.filter(s => s.dir !== 'z' && s.z === i);
      const done = slots.filter(slotDone).length;
      const row = document.createElement('button');
      row.className = 'pass-row';
      row.style.setProperty('--dotc', `var(--p${i}a)`);

      const dot = document.createElement('span');
      dot.className = 'pass-dot';
      const name = document.createElement('span');
      name.className = 'pass-name';
      name.textContent = model.layerNames[i] ?? INKS[i].name;
      const meta = document.createElement('span');
      meta.className = 'pass-meta';
      meta.textContent = `Pass ${i + 1} · ${INKS[i].name}`;
      const progress = document.createElement('span');
      progress.className = 'pass-progress';
      progress.textContent = `${done}/${slots.length}`;

      row.append(dot, name, meta, progress);
      row.addEventListener('click', () => on.sliceSelect(i));
      els.clues.appendChild(row);
    }
  }

  function renderClues(sel) {
    const { axis, index, slot } = sel;
    els.clues.textContent = '';
    if (index === null) {
      renderPassList();
      return;
    }
    const { inU, inV, crossing, dirU, dirV } = sliceSlots(model, axis, index);
    const sections = [
      [DIR_NAMES[dirU], inU],
      [DIR_NAMES[dirV], inV],
      [`${DIR_NAMES[axis]} · crosses this slice`, crossing],
    ];
    for (const [title, slots] of sections) {
      if (!slots.length) continue;
      const h = document.createElement('h3');
      h.textContent = title;
      els.clues.appendChild(h);
      for (const s of slots) {
        const item = document.createElement('button');
        item.className = 'clue-item';
        if (slot && s.id === slot.id) item.classList.add('active');
        if (slotDone(s)) item.classList.add('done');
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = slotTag(s, axis);
        const text = document.createElement('span');
        text.textContent = `${s.clue} (${s.len})`;
        item.append(tag, text);
        item.addEventListener('click', () => on.clueClick(s));
        els.clues.appendChild(item);
      }
    }
  }

  return { render };
}
