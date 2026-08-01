// Canvas textures for the 3D letter tiles. One texture per distinct
// (letter, number, marks, ink, theme, font, size) combination, shared
// across every cell that looks the same.

import * as THREE from 'three';
import { INKS, THEMES, fontById, SIZES } from './theme.js';

const S = 256;

export class TileTextureFactory {
  constructor(renderer) {
    this.cache = new Map();
    this.maxAniso = renderer.capabilities.getMaxAnisotropy();
  }

  get({ letter, number, through, wrong, inkIdx, themeId, fontId, sizeIdx }) {
    const key = [letter || '_', number || 0, through ? 1 : 0, wrong ? 1 : 0, inkIdx, themeId, fontId, sizeIdx].join('|');
    let tex = this.cache.get(key);
    if (tex) return tex;

    const theme = THEMES[themeId];
    const ink = INKS[inkIdx];
    const tileBg = ink.tile[themeId];
    const accent = ink.accent[themeId];
    const font = fontById(fontId);

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = S;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = tileBg;
    ctx.fillRect(0, 0, S, S);

    // Hairline frame, like the trim edge of a printed card.
    ctx.strokeStyle = theme.tileInk;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 4;
    roundRect(ctx, 7, 7, S - 14, S - 14, 24);
    ctx.stroke();
    ctx.globalAlpha = 1;

    if (letter) {
      const px = Math.round(150 * (SIZES[sizeIdx] / 16) * font.letterScale);
      ctx.font = `${font.weight} ${px}px ${font.css}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const cx = S / 2, cy = S / 2 + px * 0.03;
      if (wrong) {
        // Ink misregistration: the letter prints twice, out of register.
        ctx.fillStyle = ink.err[themeId];
        ctx.fillText(letter, cx - 9, cy - 6);
        ctx.fillStyle = theme.tileInk;
        ctx.fillText(letter, cx + 5, cy + 3);
      } else {
        ctx.fillStyle = theme.tileInk;
        ctx.fillText(letter, cx, cy);
      }
    }

    if (number) {
      ctx.font = '500 34px "Azeret Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = theme.tileInk;
      ctx.globalAlpha = 0.62;
      ctx.fillText(String(number), 16, 12);
      ctx.globalAlpha = 1;
    }

    if (through) {
      // Registration cross: this square is a pin that aligns all five passes.
      const rx = S - 30, ry = 30, r = 13;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(rx, ry, r, 0, Math.PI * 2);
      ctx.moveTo(rx - r - 6, ry); ctx.lineTo(rx + r + 6, ry);
      ctx.moveTo(rx, ry - r - 6); ctx.lineTo(rx, ry + r + 6);
      ctx.stroke();
    }

    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    this.cache.set(key, tex);
    return tex;
  }

  get size() {
    return this.cache.size;
  }

  clear() {
    for (const tex of this.cache.values()) tex.dispose();
    this.cache.clear();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
