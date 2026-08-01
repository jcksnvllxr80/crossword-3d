import { describe, it, expect } from 'vitest';
import { buildModel, createState, sliceGrid, sliceSlots } from '../src/puzzle.js';
import placeholder from '../src/placeholder-puzzle.js';

// The Sator-square placeholder: five identical 5×5 layers with no blocks,
// 25 across + 25 down + 1 through slot. Fully deterministic fixture.
const model = buildModel(placeholder);

describe('buildModel', () => {
  it('builds a full 5×5×5 cell grid with solutions from the layer grids', () => {
    expect(model.cells).toHaveLength(125);
    expect(model.cellAt(0, 0, 0).solution).toBe('S');
    expect(model.cellAt(4, 0, 0).solution).toBe('R');
    expect(model.cellAt(0, 2, 3).solution).toBe('T'); // TENET row, any layer
    expect(model.cells.every(c => !c.block)).toBe(true);
  });

  it('numbers cells crossword-style: starts of across/down runs, scan order', () => {
    // Blockless grid: row 0 starts 1-5, column starts continue 6-9 down col 0.
    expect(model.cellAt(0, 0, 0).number).toBe(1);
    expect(model.cellAt(1, 0, 0).number).toBe(2);
    expect(model.cellAt(4, 0, 0).number).toBe(5);
    expect(model.cellAt(0, 1, 0).number).toBe(6);
    expect(model.cellAt(0, 4, 0).number).toBe(9);
    expect(model.cellAt(2, 2, 0).number).toBe(null); // mid-grid cell: no start
  });

  it('labels slots per layer numbering, through words as T-numbers', () => {
    expect(model.slots).toHaveLength(51);
    const firstAcross = model.slots.find(s => s.dir === 'x' && s.z === 0 && s.y === 0);
    expect(firstAcross.label).toBe('1A');
    expect(firstAcross.answer).toBe('SATOR');
    const through = model.slots.find(s => s.dir === 'z');
    expect(through.label).toBe('T1');
    expect(through.cells).toHaveLength(5);
    // Through cells advance along z at fixed (x=2, y=2).
    expect(through.cells[3]).toBe(model.idx(2, 2, 3));
    // Through words sort last in the tab-cycling order.
    expect(model.slots.at(-1).dir).toBe('z');
  });

  it('maps every slot cell back to the slot by direction', () => {
    const ci = model.idx(2, 2, 0);
    const at = model.slotsOfCell(ci);
    expect(at.x.answer).toBe('TENET');
    expect(at.y.answer).toBe('TENET');
    expect(at.z.label).toBe('T1');
  });
});

describe('slices', () => {
  it('sliceGrid maps display rows/cols for all three axes', () => {
    // Front layer: rows are y, columns are x.
    const front = sliceGrid(model, 'z', 0);
    expect(front[1][3]).toBe(model.idx(3, 1, 0));
    // Floor y=2: rows are z, columns are x.
    const floor = sliceGrid(model, 'y', 2);
    expect(floor[4][1]).toBe(model.idx(1, 2, 4));
    // Wall x=3: rows are y, columns are z.
    const wall = sliceGrid(model, 'x', 3);
    expect(wall[2][4]).toBe(model.idx(3, 2, 4));
  });

  it('sliceSlots separates in-plane slots from crossing slots', () => {
    const front = sliceSlots(model, 'z', 0);
    expect(front.inU).toHaveLength(5);           // across words of layer 0
    expect(front.inV).toHaveLength(5);           // down words of layer 0
    expect(front.crossing.map(s => s.label)).toEqual(['T1']);

    // Wall x=2 contains the through word (it runs inside this plane)
    // and the five down words at column 2; all across words cross it.
    const wall = sliceSlots(model, 'x', 2);
    expect(wall.inU.map(s => s.dir)).toEqual(['z']);
    expect(wall.inV).toHaveLength(5);
    expect(wall.crossing).toHaveLength(25);
  });
});

describe('createState', () => {
  const fakeStorage = () => {
    const bag = new Map();
    return {
      getItem: k => bag.get(k) ?? null,
      setItem: (k, v) => bag.set(k, v),
    };
  };

  it('records entries, checks them, and reveals', () => {
    const state = createState(model, fakeStorage());
    const ci = model.idx(0, 0, 0);
    state.set(ci, 'X');
    expect(state.check()).toEqual({ bad: 1, filled: 1 });
    expect(state.wrong.has(ci)).toBe(true);
    state.set(ci, 'S');
    expect(state.check()).toEqual({ bad: 0, filled: 1 });
    expect(state.isComplete()).toBe(false);
    state.revealAll();
    expect(state.isComplete()).toBe(true);
  });

  it('persists entries and restores them for the same puzzle', () => {
    const storage = fakeStorage();
    const first = createState(model, storage);
    first.set(model.idx(1, 1, 1), 'R');
    const second = createState(model, storage);
    expect(second.entries[model.idx(1, 1, 1)]).toBe('R');
  });

  it('survives a storage that throws (private mode)', () => {
    const broken = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('denied'); },
    };
    const state = createState(model, broken);
    expect(() => state.set(model.idx(0, 0, 0), 'S')).not.toThrow();
    expect(state.entries[model.idx(0, 0, 0)]).toBe('S');
  });
});
