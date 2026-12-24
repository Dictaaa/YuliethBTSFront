/**
 * Dónde va cada esfera dentro del árbol (coordenadas del SVG de 600×900).
 * Reparte los huecos parejo por la copa, sin ponerlos detrás de la foto de BTS,
 * y achica las esferas a medida que hay más deseos.
 */
export const TREE_BOX = { w: 600, h: 900 };

/** Foto de los 7 delante de la parte baja del árbol */
export const GROUP = { x: 100, y: 465, w: 400, h: 435, src: 'assets/wishes/bts-navidad.webp' };

/** Silueta de la foto (20×22): 1 = ahí hay personas (generada desde el canal alfa de la imagen) */
const GROUP_MASK = [
  '00000000000010110000',
  '00000000000011110000',
  '00000001111111110000',
  '00000001111111110000',
  '00011001111111110000',
  '00111111111111110000',
  '00111111111111111000',
  '00111111111111111110',
  '00111111111111111110',
  '01111111111111111111',
  '11111111111111111111',
  '11111111111111111111',
  '11111111111111111111',
  '11111111111111111111',
  '11111111111111111111',
  '11111111111111111111',
  '11111111111111111111',
  '11111111111111111111',
  '11111111111111111111',
  '11111111111111111111',
  '01111111111111111110',
  '00000000000000000000',
];

/** Silueta útil de la copa: vértice arriba y base abajo, con margen respecto al dibujo */
const APEX = { x: 300, y: 150 };
const BASE_Y = 712;
const BASE_HW = 272;

export interface Slot {
  x: number;
  y: number;
  r: number;
}

export const rand = (i: number, salt: number) => {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** ¿Ese punto (con su radio) queda detrás de alguien de la foto? */
export function behindGroup(x: number, y: number, r: number): boolean {
  const cols = GROUP_MASK[0].length, rows = GROUP_MASK.length;
  for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r * 1.6]]) {
    const gx = Math.floor(((x + dx - GROUP.x) / GROUP.w) * cols);
    const gy = Math.floor(((y + dy - GROUP.y) / GROUP.h) * rows);
    if (gx >= 0 && gx < cols && gy >= 0 && gy < rows && GROUP_MASK[gy][gx] === '1') return true;
  }
  return false;
}

/** Media anchura de la copa a la altura y */
export function canopyHalfWidth(y: number): number {
  return Math.max(0, (BASE_HW * (y - APEX.y)) / (BASE_Y - APEX.y));
}

export function treeSlots(n: number): Slot[] {
  if (n <= 0) return [];
  let d = 84;

  for (let attempt = 0; attempt < 60; attempt++) {
    const pts: { x: number; y: number }[] = [];
    for (let y = APEX.y + d * 0.55; y <= BASE_Y - d * 0.3; y += d * 0.9) {
      const hw = canopyHalfWidth(y) - d * 0.45;
      if (hw < d * 0.2) {
        pts.push({ x: APEX.x, y });
        continue;
      }
      const count = Math.floor((hw * 2) / d) + 1;
      const span = (count - 1) * d;
      for (let i = 0; i < count; i++) {
        const x = APEX.x - span / 2 + i * d;
        if (!behindGroup(x, y, d * 0.42)) pts.push({ x, y });
      }
    }
    if (pts.length >= n) {
      // tomar n huecos repartidos por todo el árbol (no solo los de arriba)
      const r = Math.min(28, d * 0.4);
      return Array.from({ length: n }, (_, i) => {
        const p = pts[Math.floor(((i + 0.5) * pts.length) / n)];
        return { x: p.x + (rand(i, 1) - 0.5) * d * 0.2, y: p.y + (rand(i, 2) - 0.5) * d * 0.16, r };
      });
    }
    d *= 0.95;
  }
  return [];
}

/** Orden estable pero mezclado (por id), para que los deseos nuevos no queden todos juntos */
export function mixKey(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
