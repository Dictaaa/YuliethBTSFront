/**
 * Proyección Natural Earth I, en las mismas unidades que src/assets/tracker/world-map.json.
 * DEBE coincidir con scripts/tracker/build-world-map.mjs.
 */
const XMAX = 2.7353778;
const WIDTH = 1000;
const K = WIDTH / (2 * XMAX);
const NORTH = 84;

function raw(lon: number, lat: number): [number, number] {
  const l = (lon * Math.PI) / 180;
  const p = (lat * Math.PI) / 180;
  const p2 = p * p;
  const p4 = p2 * p2;
  return [
    l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))),
    p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4))),
  ];
}

const TOP = raw(0, NORTH)[1];

export interface Pt {
  x: number;
  y: number;
}

/** Longitud/latitud → coordenadas del mapa (0..1000 de ancho) */
export function project(lon: number, lat: number): Pt {
  const [x, y] = raw(lon, lat);
  return { x: (x + XMAX) * K, y: (TOP - y) * K };
}

/** Arco curvo entre dos puntos. `bend` (−1..1) curva hacia un lado u otro; útil para separar rutas iguales. */
export function arcPath(a: Pt, b: Pt, bend = 0.35): string {
  const c = arcControl(a, b, bend);
  return `M${a.x} ${a.y}Q${c.x} ${c.y} ${b.x} ${b.y}`;
}

export function arcControl(a: Pt, b: Pt, bend = 0.35): Pt {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  // perpendicular: la curva siempre "sube" (hacia el norte) para el mismo signo de bend
  const sign = dx >= 0 ? 1 : -1;
  return { x: mx + dy * bend * sign, y: my - Math.abs(dx) * bend - Math.abs(dy) * bend * 0.2 };
}
