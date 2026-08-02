// The stage: a 5×5×5 cube of printed tiles in a paper void.
// Drag to orbit, click a tile to select it. Layers fan apart along the
// current slice axis; unselected layers fade to paper ghosts.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TileTextureFactory } from './textures.js';
import { THEMES, INKS } from './theme.js';

const SPACING = 1.06;
const EXPLODE_GAP = 1.45;
const AXIS_VEC = {
  x: new THREE.Vector3(1, 0, 0),
  y: new THREE.Vector3(0, -1, 0),
  z: new THREE.Vector3(0, 0, -1),
};

// If WebGL is unavailable the cube can't render, but the press sheet is a
// complete crossword on its own — degrade to a stub scene instead of dying.
function createFallbackScene(canvas) {
  const note = document.createElement('p');
  note.className = 'stage-hint';
  note.style.bottom = '50%';
  note.textContent = 'This browser refused a WebGL context — the cube needs it. The press sheet still works.';
  canvas.parentElement.appendChild(note);
  const noop = () => {};
  return { refresh: noop, setConfig: noop, setFocus: noop, setHighlight: noop, celebrate: noop, settle: noop };
}

export function createScene({ canvas, model, describeCell, onCellClick }) {
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return createFallbackScene(canvas);
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  // Camera distance scales with cube size so any edition fills the stage.
  const sizeScale = Math.max(0.72, model.size / 5);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60 * sizeScale);
  camera.position.set(7.6, 5.4, 10.0).multiplyScalar(sizeScale);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 6 * sizeScale;
  controls.maxDistance = 18 * sizeScale;
  // The cube idles slowly until the visitor grabs it.
  controls.autoRotate = !reducedMotion;
  controls.autoRotateSpeed = 0.9;
  controls.addEventListener('start', () => { controls.autoRotate = false; });

  const hemi = new THREE.HemisphereLight('#ffffff', '#888888', 0.95);
  const key = new THREE.DirectionalLight('#ffffff', 1.35);
  key.position.set(6, 9, 7);
  const fill = new THREE.AmbientLight('#ffffff', 0.55);
  scene.add(hemi, key, fill);

  // Big cubes have thousands of tiles — drop per-tile texture resolution
  // so GPU memory stays sane (tiles are smaller on screen anyway).
  const texSize = model.size >= 10 ? 128 : model.size >= 7 ? 192 : 256;
  const factory = new TileTextureFactory(renderer, texSize);
  // showBlanks: blank-spot markers default hidden so the cube reads as a
  // floating lattice of words (and never a wall of grey pips on sparse
  // editions); the Blanks toggle brings them back.
  const config = { themeId: 'light', fontId: 'press', sizeIdx: 1, axis: 'z', showBlanks: false };

  const letterGeo = new RoundedBoxGeometry(0.94, 0.94, 0.94, 3, 0.09);
  const blockGeo = new RoundedBoxGeometry(0.52, 0.52, 0.52, 2, 0.06);

  const half = (model.size - 1) / 2;
  const meshes = [];
  const pickable = [];
  const group = new THREE.Group();
  scene.add(group);

  for (const cell of model.cells) {
    const ci = model.idx(cell.x, cell.y, cell.z);
    const base = new THREE.Vector3(
      (cell.x - half) * SPACING,
      (half - cell.y) * SPACING,
      (half - cell.z) * SPACING,
    );
    let mesh;
    if (cell.block) {
      mesh = new THREE.Mesh(blockGeo, new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 }));
      mesh.visible = config.showBlanks;
    } else {
      mesh = new THREE.Mesh(letterGeo, new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 }));
      pickable.push(mesh);
    }
    mesh.position.copy(base);
    mesh.userData = { ci, cell, base, opTarget: 1, scaleTarget: 1 };
    meshes[ci] = mesh;
    group.add(mesh);
  }

  // --- appearance -------------------------------------------------------

  function refresh(indices) {
    // Long solve sessions mint textures for every letter combination tried;
    // on a full refresh, reset an oversized cache — live tiles re-create
    // their entries immediately, the rest are disposed.
    if (!indices && factory.size > Math.max(600, model.cells.length * 1.6)) factory.clear();
    const theme = THEMES[config.themeId];
    const list = indices ?? model.cells.map((_, i) => i);
    for (const ci of list) {
      const mesh = meshes[ci];
      const { cell } = mesh.userData;
      if (cell.block) {
        mesh.material.color.set(theme.block);
        continue;
      }
      const d = describeCell(ci);
      mesh.material.map = factory.get({
        letter: d.letter, number: d.number, through: d.through, wrong: d.wrong,
        inkIdx: cell[config.axis],
        themeId: config.themeId, fontId: config.fontId, sizeIdx: config.sizeIdx,
      });
      mesh.material.needsUpdate = true;
    }
    refreshEmissive();
  }

  function setConfig(next) {
    const axisChanged = next.axis && next.axis !== config.axis;
    Object.assign(config, next);
    factory.clear();
    for (const mesh of Object.values(meshes)) {
      if (mesh.userData.cell.block) mesh.visible = config.showBlanks;
    }
    const theme = THEMES[config.themeId];
    hemi.color.set(theme.hemiSky);
    hemi.groundColor.set(theme.hemiGround);
    key.color.set(theme.keyLight);
    if (axisChanged) applyFocus();
    refresh();
  }

  // --- focus / explode --------------------------------------------------

  const focus = { index: null };
  let explodeCurrent = 0;
  let explodeTarget = 0;

  function setFocus(index) {
    focus.index = index;
    explodeTarget = index === null ? 0 : EXPLODE_GAP;
    if (index !== null) controls.autoRotate = false;
    applyFocus();
  }

  function applyFocus() {
    for (const mesh of Object.values(meshes)) {
      const { cell } = mesh.userData;
      const mine = cell[config.axis];
      const dimmed = focus.index !== null && mine !== focus.index;
      mesh.userData.opTarget = dimmed ? (cell.block ? 0.06 : 0.13) : (cell.block ? 0.92 : 1);
    }
    if (reducedMotion) explodeCurrent = explodeTarget;
  }

  // --- highlight --------------------------------------------------------

  let slotSet = new Set();
  let activeIdx = null;

  function setHighlight(cells, active) {
    slotSet = cells ?? new Set();
    activeIdx = active ?? null;
    refreshEmissive();
  }

  function refreshEmissive() {
    for (const mesh of Object.values(meshes)) {
      const { ci, cell } = mesh.userData;
      if (cell.block) continue;
      const accent = INKS[cell[config.axis]].accent[config.themeId];
      if (ci === activeIdx) {
        mesh.material.emissive.set(accent);
        mesh.material.emissiveIntensity = 0.5;
      } else if (slotSet.has(ci)) {
        mesh.material.emissive.set(accent);
        mesh.material.emissiveIntensity = 0.24;
      } else {
        mesh.material.emissiveIntensity = 0;
      }
    }
  }

  // --- picking ----------------------------------------------------------

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downAt = null;

  function pointerNDC(e) {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  // Ghosted tiles (faded layers) stay in the scene but must not swallow
  // clicks aimed at the tile the user can actually see through them.
  function firstVisibleHit() {
    return raycaster.intersectObjects(pickable)
      .find(h => h.object.material.opacity > 0.5) ?? null;
  }

  canvas.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => {
    if (!downAt) return;
    const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
    downAt = null;
    if (moved > 6) return;
    pointerNDC(e);
    raycaster.setFromCamera(pointer, camera);
    const hit = firstVisibleHit();
    if (hit) onCellClick(hit.object.userData.ci);
  });

  let hovered = null;
  canvas.addEventListener('pointermove', e => {
    pointerNDC(e);
    raycaster.setFromCamera(pointer, camera);
    const hit = firstVisibleHit();
    const next = hit ? hit.object : null;
    if (next !== hovered) {
      if (hovered) hovered.userData.scaleTarget = 1;
      hovered = next;
      if (hovered) hovered.userData.scaleTarget = 1.07;
      canvas.style.cursor = hovered ? 'pointer' : 'grab';
    }
  });
  canvas.addEventListener('pointerleave', () => {
    if (hovered) { hovered.userData.scaleTarget = 1; hovered = null; }
  });

  // --- sizing -----------------------------------------------------------

  function resize() {
    const el = canvas.parentElement;
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas.parentElement);
  resize();

  // --- loop -------------------------------------------------------------

  let lastTime = 0;
  renderer.setAnimationLoop(time => {
    const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0.016;
    lastTime = time;
    const k = reducedMotion ? 1 : Math.min(1, dt * 7);

    explodeCurrent += (explodeTarget - explodeCurrent) * k;
    for (const mesh of Object.values(meshes)) {
      const { cell, base, opTarget, scaleTarget } = mesh.userData;
      const offset = AXIS_VEC[config.axis].clone()
        .multiplyScalar((cell[config.axis] - half) * explodeCurrent);
      mesh.position.copy(base).add(offset);

      const mat = mesh.material;
      if (Math.abs(mat.opacity - opTarget) > 0.004) {
        mat.opacity += (opTarget - mat.opacity) * k;
      } else {
        mat.opacity = opTarget;
      }
      mat.transparent = mat.opacity < 0.995;
      mat.depthWrite = mat.opacity > 0.5;

      const s = mesh.scale.x + (scaleTarget - mesh.scale.x) * (reducedMotion ? 1 : Math.min(1, dt * 12));
      mesh.scale.setScalar(s);
    }

    controls.update();
    renderer.render(scene, camera);
  });

  return {
    refresh,
    setConfig,
    setFocus,
    setHighlight,
    // Textures stamped before webfonts land are cached under unchanged keys,
    // so a plain refresh() would be a cache hit — invalidate first.
    restamp() {
      factory.clear();
      refresh();
    },
    celebrate() {
      setFocus(null);
      setHighlight(null, null);
      controls.autoRotate = true;
      controls.autoRotateSpeed = reducedMotion ? 0 : 2.6;
    },
    settle() { controls.autoRotate = false; },
  };
}
