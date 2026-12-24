import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ORNAMENTS, Wish } from '../../models/wish.models';
import { PHOTO_CIRCLE, PHOTO_SIZE } from '../../utils/santa-hat';
import { GROUP, TREE_BOX, canopyHalfWidth, mixKey, rand, treeSlots } from '../../utils/tree-layout';

export interface TreeItem {
  wish: Wish;
  /** Foto de la esfera (aprobada, o la propia aunque esté en revisión) */
  photo: string | null;
  mine: boolean;
}

interface Placed extends TreeItem {
  x: number;
  y: number;
  r: number;
  i: number;
  label: string;
  /** Punto del que cuelga (para el balanceo) */
  pivot: string;
  delay: number;
  duration: number;
  img: { x: number; y: number; size: number };
}

const CX = 300;

/** Pisos de ramas, del más bajo (se dibuja primero) al más alto */
const TIERS = [
  { top: 420, bottom: 728, hw: 300 },
  { top: 322, bottom: 600, hw: 256 },
  { top: 230, bottom: 472, hw: 202 },
  { top: 152, bottom: 348, hw: 150 },
  { top: 92, bottom: 236, hw: 98 },
];

/** Un piso: lados curvos y un borde de puntas de rama irregulares (más bajo al centro, por perspectiva) */
function tierShape(t: (typeof TIERS)[number], k: number) {
  const h = t.bottom - t.top;
  const tips = Math.max(6, Math.round(t.hw / 12));
  const edgeY = (x: number) => t.bottom + 10 * (1 - ((x - CX) / t.hw) ** 2);
  let d = `M${CX} ${t.top} C ${CX + t.hw * 0.22} ${t.top + h * 0.34}, ${CX + t.hw * 0.74} ${t.bottom - h * 0.26}, ${CX + t.hw} ${edgeY(CX + t.hw)}`;
  const snow: { x: number; y: number; rx: number }[] = [];
  const seg = (t.hw * 2) / tips;
  for (let i = 0; i < tips; i++) {
    const xa = CX + t.hw - i * seg;
    const xb = xa - seg;
    const xm = (xa + xb) / 2 + (rand(i, k) - 0.5) * seg * 0.3;
    const drop = 7 + rand(i, k + 3) * 11;
    const tipY = edgeY(xm) + drop;
    const notch = edgeY(xb) - 2 - rand(i, k + 5) * 6;
    d += ` Q ${xa - seg * 0.15} ${tipY - drop * 0.35} ${xm.toFixed(1)} ${tipY.toFixed(1)} Q ${xb + seg * 0.2} ${(tipY - drop * 0.5).toFixed(1)} ${xb.toFixed(1)} ${(i === tips - 1 ? edgeY(xb) : notch).toFixed(1)}`;
    if (rand(i, k + 9) > 0.35) snow.push({ x: xm, y: tipY - drop * 0.55, rx: 4 + rand(i, k + 11) * 5 });
  }
  d += ` C ${CX - t.hw * 0.74} ${t.bottom - h * 0.26}, ${CX - t.hw * 0.22} ${t.top + h * 0.34}, ${CX} ${t.top} Z`;
  return { d, snow };
}

/** Textura de agujas: trazos cortos claros y oscuros repartidos por la copa */
function needles(count: number, salt: number) {
  let d = '';
  for (let i = 0; i < count; i++) {
    const y = 110 + rand(i, salt) * 610;
    const hw = Math.max(0, canopyHalfWidth(y) + 22);
    if (hw < 8) continue;
    const x = CX + (rand(i, salt + 1) * 2 - 1) * hw * 0.95;
    const side = x >= CX ? 1 : -1;
    const len = 5 + rand(i, salt + 2) * 7;
    d += `M${x.toFixed(1)} ${y.toFixed(1)} l${(side * len * 0.8).toFixed(1)} ${(len * 0.6).toFixed(1)} `;
  }
  return d;
}

/** Guirnalda de cuentas doradas que cruza la copa */
function garland(y: number, hw: number, sag: number) {
  return `M${CX - hw} ${y} Q ${CX} ${y + sag * 2} ${CX + hw} ${y - 6}`;
}

/** Luces cálidas sobre curvas que cruzan la copa */
function lights() {
  const rows = [
    { y: 190, hw: 74, sag: 14, n: 5 },
    { y: 292, hw: 128, sag: 20, n: 8 },
    { y: 410, hw: 182, sag: 24, n: 11 },
    { y: 534, hw: 232, sag: 26, n: 14 },
    { y: 660, hw: 272, sag: 26, n: 17 },
  ];
  const out: { x: number; y: number; d: number }[] = [];
  rows.forEach((r, ri) => {
    for (let i = 0; i <= r.n; i++) {
      const t = i / r.n;
      out.push({ x: CX - r.hw + t * r.hw * 2, y: r.y + Math.sin(t * Math.PI) * r.sag, d: (i * 0.41 + ri * 0.7) % 2.6 });
    }
  });
  return out;
}

function star(cx: number, cy: number, R: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r : R;
    pts.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`);
  }
  return 'M' + pts.join(' L') + ' Z';
}

/** El árbol con una esfera por deseo y, delante, la foto de los 7. */
@Component({
  selector: 'app-wish-tree',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './wish-tree.component.html',
  styleUrl: './wish-tree.component.scss',
})
export class WishTreeComponent {
  items = input.required<TreeItem[]>();
  selectedId = input<string | null>(null);
  pick = output<Wish>();

  readonly box = TREE_BOX;
  readonly group = GROUP;
  readonly ornaments = ORNAMENTS;
  readonly tiers = TIERS.map((t, k) => tierShape(t, k * 13 + 1));
  readonly needlesDark = needles(420, 3);
  readonly needlesLight = needles(320, 7);
  readonly garlands = [garland(250, 92, 18), garland(372, 152, 22), garland(498, 206, 26), garland(626, 256, 26)];
  readonly lights = lights();
  readonly star = star(300, 78, 36, 15);
  readonly starShine = star(300, 74, 20, 8);

  placed = computed<Placed[]>(() => {
    const list = [...this.items()].sort((a, b) => mixKey(a.wish.id) - mixKey(b.wish.id));
    const slots = treeSlots(list.length);
    return list.slice(0, slots.length).map((it, i) => {
      const s = slots[i];
      const k = s.r / PHOTO_CIRCLE.r;
      return {
        ...it,
        ...s,
        i,
        label: `Deseo${it.wish.name ? ' de ' + it.wish.name : ''}: ${it.wish.message}`,
        pivot: `0px ${(-s.r * 1.45).toFixed(1)}px`,
        delay: -(i % 7) * 0.45,
        duration: 3.2 + (i % 5) * 0.4,
        img: { x: -PHOTO_CIRCLE.cx * k, y: -PHOTO_CIRCLE.cy * k, size: PHOTO_SIZE * k },
      };
    });
  });

  /** Con muchas esferas se apaga el balanceo para cuidar el rendimiento en celulares */
  sway = computed(() => this.placed().length <= 120);

  onKey(e: KeyboardEvent, w: Wish) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.pick.emit(w);
    }
  }
}
