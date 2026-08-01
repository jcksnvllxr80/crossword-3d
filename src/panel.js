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
      btn.classList.toggle('active', btn.dataset.axis === axis);
    }
    layerBtns.forEach((btn, i) => {
      const active = i === index;
      btn.classList.toggle('active', active);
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
    els.grid2d.textContent = '';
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

  function renderClues(sel) {
    const { axis, index, slot } = sel;
    els.clues.textContent = '';
    if (index === null) {
      const p = document.createElement('p');
      p.className = 'sheet-sub';
      p.textContent = 'Select a slice to see its clues — or click any tile on the cube.';
      els.clues.appendChild(p);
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
        const item = document.createElement('div');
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
