// Puzzle data model: pure logic, no rendering.
//
// Coordinates: x = column (0..size-1, left→right), y = row (top→bottom),
// z = layer (front→back). A cell is a letter cell or a block ('#').
// Slot directions: 'x' = across, 'y' = down, 'z' = through (pierces layers).

export const DIR_NAMES = { x: 'Across', y: 'Down', z: 'Through' };

// Slice-axis abstraction. A slice along `axis` at `index` is a 2D grid whose
// display columns run along `u` and display rows along `v`.
export const AXES = {
  z: { u: 'x', v: 'y', label: 'Layer', hint: 'front to back' },
  y: { u: 'x', v: 'z', label: 'Floor', hint: 'top to bottom' },
  x: { u: 'z', v: 'y', label: 'Wall', hint: 'left to right' },
};

export function buildModel(data) {
  const size = data.size;
  const idx = (x, y, z) => z * size * size + y * size + x;

  const cells = [];
  for (let z = 0; z < size; z++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const ch = data.layers[z].grid[y][x];
        cells[idx(x, y, z)] = {
          x, y, z,
          block: ch === '#',
          solution: ch === '#' ? null : ch,
          number: null,
          through: false,
        };
      }
    }
  }

  // Standard per-layer numbering: a cell is numbered if it starts an
  // across or down run of length >= 2.
  const runStarts = [];
  for (let z = 0; z < size; z++) {
    let n = 1;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const c = cells[idx(x, y, z)];
        if (c.block) continue;
        const startsAcross =
          (x === 0 || cells[idx(x - 1, y, z)].block) &&
          x + 1 < size && !cells[idx(x + 1, y, z)].block;
        const startsDown =
          (y === 0 || cells[idx(x, y - 1, z)].block) &&
          y + 1 < size && !cells[idx(x, y + 1, z)].block;
        if (startsAcross || startsDown) {
          c.number = n++;
          if (startsAcross) runStarts.push({ dir: 'x', x, y, z, number: c.number });
          if (startsDown) runStarts.push({ dir: 'y', x, y, z, number: c.number });
        }
      }
    }
  }

  // Build slots by walking each declared slot's cells; attach layer numbers
  // for across/down, T-labels for through words.
  const slots = [];
  const slotsByCellDir = new Map(); // idx -> {x: slot, y: slot, z: slot}
  const step = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

  const declared = [...data.slots].sort((a, b) =>
    a.z - b.z || a.y - b.y || a.x - b.x);

  let throughCount = 0;
  for (const s of declared) {
    const [dx, dy, dz] = step[s.dir];
    const cellIdxs = [];
    for (let i = 0; i < s.len; i++) {
      cellIdxs.push(idx(s.x + dx * i, s.y + dy * i, s.z + dz * i));
    }
    const start = cells[cellIdxs[0]];
    let label;
    if (s.dir === 'z') {
      label = `T${++throughCount}`;
      for (const ci of cellIdxs) cells[ci].through = true;
    } else {
      const rs = runStarts.find(r => r.dir === s.dir && r.x === s.x && r.y === s.y && r.z === s.z);
      const num = rs ? rs.number : start.number ?? '?';
      label = `${num}${s.dir === 'x' ? 'A' : 'D'}`;
    }
    const slot = {
      dir: s.dir, x: s.x, y: s.y, z: s.z, len: s.len,
      answer: s.answer, clue: s.clue, label,
      cells: cellIdxs,
      id: `${s.dir}:${s.x},${s.y},${s.z}`,
    };
    slots.push(slot);
    for (const ci of cellIdxs) {
      let m = slotsByCellDir.get(ci);
      if (!m) slotsByCellDir.set(ci, (m = {}));
      m[s.dir] = slot;
    }
  }

  // Global ordering for tab-cycling: layer by layer (across then down,
  // by number), then through words.
  const orderKey = s => s.dir === 'z'
    ? [size, 0, parseInt(s.label.slice(1), 10)]
    : [s.z, s.dir === 'x' ? 0 : 1, parseInt(s.label, 10)];
  const ordered = [...slots].sort((a, b) => {
    const ka = orderKey(a), kb = orderKey(b);
    return ka[0] - kb[0] || ka[1] - kb[1] || ka[2] - kb[2];
  });
  ordered.forEach((s, i) => { s.order = i; });

  return {
    title: data.title,
    size,
    layerNames: data.layers.map(l => l.name || null),
    cells,
    slots: ordered,
    idx,
    cellAt: (x, y, z) => cells[idx(x, y, z)],
    slotAt: (ci, dir) => slotsByCellDir.get(ci)?.[dir] ?? null,
    slotsOfCell: ci => slotsByCellDir.get(ci) ?? {},
  };
}

// --- slice helpers -------------------------------------------------------

// 2D grid of cell indices for a slice: rows are `v`, columns are `u`.
export function sliceGrid(model, axis, index) {
  const { u, v } = AXES[axis];
  const grid = [];
  for (let vi = 0; vi < model.size; vi++) {
    const row = [];
    for (let ui = 0; ui < model.size; ui++) {
      const coord = { [axis]: index, [u]: ui, [v]: vi };
      row.push(model.idx(coord.x, coord.y, coord.z));
    }
    grid.push(row);
  }
  return grid;
}

// Slots fully inside a slice (dir !== axis, fixed coord matches) and slots
// crossing it (dir === axis, span covers index).
export function sliceSlots(model, axis, index) {
  const { u, v } = AXES[axis];
  const inU = [], inV = [], crossing = [];
  for (const s of model.slots) {
    if (s.dir === axis) {
      if (s[axis] <= index && index < s[axis] + s.len) crossing.push(s);
    } else if (s[axis] === index) {
      (s.dir === u ? inU : inV).push(s);
    }
  }
  return { inU, inV, crossing, dirU: u, dirV: v };
}

// --- player state --------------------------------------------------------

export function createState(model, storageArg) {
  // Even *reading* window.localStorage throws when site data is blocked —
  // resolve it defensively so the app still boots (progress just won't save).
  let storage = storageArg;
  if (storage === undefined) {
    try { storage = globalThis.localStorage; } catch { storage = null; }
  }
  const key = `xw3d-progress:${model.title}`;
  const entries = new Array(model.cells.length).fill('');
  const wrong = new Set();

  try {
    const saved = JSON.parse(storage?.getItem(key) ?? 'null');
    if (saved?.entries?.length === entries.length) {
      saved.entries.forEach((ch, i) => {
        if (ch && !model.cells[i].block) entries[i] = ch;
      });
    }
  } catch { /* corrupted save: start fresh */ }

  const save = () => {
    try { storage?.setItem(key, JSON.stringify({ entries })); } catch { /* full */ }
  };

  return {
    entries,
    wrong,
    set(ci, ch) {
      if (model.cells[ci].block) return;
      entries[ci] = ch;
      wrong.delete(ci);
      save();
    },
    // Marks every filled-but-incorrect cell; returns counts.
    check() {
      let bad = 0, filled = 0;
      wrong.clear();
      model.cells.forEach((c, ci) => {
        if (c.block) return;
        if (entries[ci]) {
          filled++;
          if (entries[ci] !== c.solution) { wrong.add(ci); bad++; }
        }
      });
      return { bad, filled };
    },
    revealCell(ci) {
      const c = model.cells[ci];
      if (c.block) return;
      entries[ci] = c.solution;
      wrong.delete(ci);
      save();
    },
    revealAll() {
      model.cells.forEach((c, ci) => { if (!c.block) entries[ci] = c.solution; });
      wrong.clear();
      save();
    },
    clearAll() {
      entries.fill('');
      wrong.clear();
      save();
    },
    isComplete() {
      return model.cells.every((c, ci) => c.block || entries[ci] === c.solution);
    },
  };
}
