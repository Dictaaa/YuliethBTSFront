// Genera el mapa mundial del BTS Christmas Tracker a partir de Natural Earth (dominio público).
//
// Uso (una sola vez, o si se quiere cambiar el detalle del mapa):
//   1. Descarga de https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
//      ne_50m_land.geojson y ne_50m_admin_0_boundary_lines_land.geojson a una carpeta.
//   2. node scripts/tracker/build-world-map.mjs <carpeta>
//
// Salida: src/assets/tracker/world-map.json con los trazos SVG ya proyectados.
// La proyección DEBE coincidir con src/app/tracker/utils/projection.ts.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const dir = process.argv[2];
if (!dir) throw new Error('Falta la carpeta con los .geojson de Natural Earth');

// ---- Proyección Natural Earth I (igual que projection.ts) ----
const XMAX = 2.7353778; // x para λ = π, φ = 0
const raw = (lon, lat) => {
  const l = (lon * Math.PI) / 180;
  const p = (lat * Math.PI) / 180;
  const p2 = p * p, p4 = p2 * p2;
  return [
    l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))),
    p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4))),
  ];
};
const WIDTH = 1000;
const K = WIDTH / (2 * XMAX);
const NORTH = 84; // recorte del mapa: sin Antártida ni el extremo ártico
const SOUTH = -57;
const TOP = raw(0, NORTH)[1];
const HEIGHT = +((TOP - raw(0, SOUTH)[1]) * K).toFixed(2);
const project = ([lon, lat]) => {
  const [x, y] = raw(lon, Math.max(SOUTH, Math.min(NORTH, lat)));
  return [(x + XMAX) * K, (TOP - y) * K];
};

// ---- Simplificación Douglas-Peucker (en unidades del mapa) ----
function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    let max = 0, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

const fmt = (n) => +n.toFixed(1);
function toPath(lines, { closed, tol, minSize }) {
  let d = '';
  for (const line of lines) {
    let pts = line.map(project);
    if (closed && pts.length > 3) {
      // En un anillo cerrado el primer y el último punto coinciden: se parte en el punto
      // más lejano al inicio y se simplifica cada mitad, si no el polígono colapsa.
      let far = 1, best = -1;
      pts.forEach(([x, y], i) => {
        const d = Math.hypot(x - pts[0][0], y - pts[0][1]);
        if (d > best) { best = d; far = i; }
      });
      pts = [...simplify(pts.slice(0, far + 1), tol), ...simplify(pts.slice(far), tol).slice(1)];
    } else {
      pts = simplify(pts, tol);
    }
    if (pts.length < (closed ? 4 : 2)) continue;
    if (minSize) {
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      if (Math.max(...xs) - Math.min(...xs) < minSize && Math.max(...ys) - Math.min(...ys) < minSize) continue;
    }
    let prev = null;
    pts.forEach((p, i) => {
      const [x, y] = [fmt(p[0]), fmt(p[1])];
      if (i === 0) d += `M${x} ${y}`;
      else if (prev[0] !== x || prev[1] !== y) d += `L${x} ${y}`;
      prev = [x, y];
    });
    if (closed) d += 'Z';
  }
  return d;
}

const rings = (geom) =>
  geom.type === 'Polygon' ? geom.coordinates : geom.type === 'MultiPolygon' ? geom.coordinates.flat() : [];
const lines = (geom) =>
  geom.type === 'LineString' ? [geom.coordinates] : geom.type === 'MultiLineString' ? geom.coordinates : [];

const land = JSON.parse(await readFile(`${dir}/ne_50m_land.geojson`, 'utf8'));
const borders = JSON.parse(await readFile(`${dir}/ne_50m_admin_0_boundary_lines_land.geojson`, 'utf8'));

const landRings = land.features
  .flatMap((f) => rings(f.geometry))
  .filter((r) => r.some(([, lat]) => lat > SOUTH)); // fuera la Antártida

const out = {
  source: 'Natural Earth 1:50m (dominio público) · proyección Natural Earth I',
  width: WIDTH,
  height: HEIGHT,
  land: toPath(landRings, { closed: true, tol: 0.22, minSize: 0.6 }),
  borders: toPath(borders.features.flatMap((f) => lines(f.geometry)), { closed: false, tol: 0.3 }),
};

await mkdir('src/assets/tracker', { recursive: true });
await writeFile('src/assets/tracker/world-map.json', JSON.stringify(out));
console.log(`Mapa ${WIDTH}x${HEIGHT} · tierra ${(out.land.length / 1024).toFixed(0)} KB · fronteras ${(out.borders.length / 1024).toFixed(0)} KB`);
