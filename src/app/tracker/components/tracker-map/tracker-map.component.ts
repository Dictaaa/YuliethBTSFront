import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { fmtShort } from '../../../core/utils/date.utils';
import { MemberJourney, TrackerCity, TrackerView, WorldMap } from '../../models/tracker.models';
import { Pt, arcControl, arcPath, project } from '../../utils/projection';
import { MemberBustComponent } from '../member-bust/member-bust.component';

export interface MapInsets { top: number; right: number; bottom: number; left: number; }
interface Bounds { x0: number; y0: number; x1: number; y1: number; }
interface View { s: number; tx: number; ty: number; }

interface RouteVm {
  id: string;
  color: string;
  d: string;
  /** Punto medio del arco, para calcular encuadres */
  mid: Pt;
}

interface TourDot {
  cityId: string;
  city: TrackerCity;
  p: Pt;
  label: string;
  venue: string;
}

const reduceMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Pseudoaleatorio fijo, para que estrellas y copos no salten entre cargas */
const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

@Component({
  selector: 'app-tracker-map',
  standalone: true,
  imports: [MemberBustComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tracker-map.component.html',
  styleUrl: './tracker-map.component.scss',
})
export class TrackerMapComponent implements AfterViewInit {
  view = input.required<TrackerView>();
  world = input.required<WorldMap>();
  selectedId = input<string | null>(null);
  /** Espacio que ocupan paneles encima del mapa, para encuadrar sin taparlos */
  insets = input<MapInsets>({ top: 0, right: 0, bottom: 0, left: 0 });

  memberClick = output<string>();

  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private destroyRef = inject(DestroyRef);
  private stage = viewChild.required<ElementRef<HTMLDivElement>>('stage');

  readonly motion = !reduceMotion();

  // ---- Tamaño y vista ----
  W = signal(0);
  H = signal(0);
  small = computed(() => this.W() < 640);

  /** Vista en vivo (marcadores, etiquetas) */
  live = signal<View>({ s: 1, tx: 0, ty: 0 });
  /** Vista con la que se dibujó el SVG. Durante gestos el SVG se mueve con CSS (barato) y se redibuja al soltar. */
  committed = signal<View>({ s: 1, tx: 0, ty: 0 });

  svgTransform = computed(() => {
    const v = this.committed();
    return `translate(${v.tx} ${v.ty}) scale(${v.s})`;
  });
  stageTransform = computed(() => {
    const l = this.live(), c = this.committed();
    const k = l.s / c.s;
    return `translate3d(${l.tx - c.tx * k}px, ${l.ty - c.ty * k}px, 0) scale(${k})`;
  });
  /** Tamaños que no deben crecer con el zoom (radios de puntos), en unidades del mapa */
  unit = computed(() => 1 / this.committed().s);

  private minS = computed(() => Math.min(this.W() / this.world().width, this.H() / this.world().height) * 0.9);
  private maxS = computed(() => Math.max(this.W() / this.world().width, this.H() / this.world().height) * 16);
  zoomPct = computed(() => this.live().s / Math.max(this.minS(), 0.0001));

  // ---- Decoración ----
  graticule = this.buildGraticule();
  flakes = Array.from({ length: 34 }, (_, i) => ({
    left: rand(i, 5) * 100,
    size: 3 + rand(i, 6) * 5,
    duration: 9 + rand(i, 7) * 10,
    delay: -rand(i, 8) * 18,
    drift: (rand(i, 9) - 0.5) * 60,
    opacity: 0.35 + rand(i, 10) * 0.5,
  }));

  // ---- Datos del mapa ----
  journeys = computed(() => this.view().journeys);

  routes = computed<RouteVm[]>(() =>
    this.journeys()
      .filter((j) => j.previous)
      .map((j, i, all) => {
        const a = this.pt(j.previous!.city);
        const b = this.pt(j.latest.city);
        // Rutas iguales (gira en grupo): cada una con una curva un poco distinta, en abanico
        const bend = 0.18 + (all.length > 1 ? (i / (all.length - 1)) * 0.32 : 0.16);
        const c = arcControl(a, b, bend);
        return {
          id: j.member.id,
          color: j.member.color,
          d: arcPath(a, b, bend),
          mid: { x: (a.x + 2 * c.x + b.x) / 4, y: (a.y + 2 * c.y + b.y) / 4 },
        };
      })
  );

  /** Ciudades de los recorridos: la más reciente y la anterior de cada integrante */
  journeyCities = computed(() => {
    const map = new Map<string, { city: TrackerCity; p: Pt; latest: boolean; date: string; members: string[] }>();
    for (const j of this.journeys()) {
      for (const [visit, latest] of [[j.latest, true], [j.previous, false]] as const) {
        if (!visit) continue;
        const cur = map.get(visit.cityId);
        if (cur) {
          cur.latest ||= latest;
          if (visit.date > cur.date) cur.date = visit.date;
          cur.members.push(j.member.id);
        } else {
          map.set(visit.cityId, { city: visit.city, p: this.pt(visit.city), latest, date: visit.date, members: [j.member.id] });
        }
      }
    }
    return [...map.entries()].map(([id, c]) => ({ id, ...c, dateLabel: fmtShort(c.date) }));
  });

  tourDots = computed<TourDot[]>(() => {
    const d = this.view().data;
    const used = new Set(this.journeyCities().map((c) => c.id));
    return d.tour.stops
      .filter((s) => d.cities[s.cityId] && !used.has(s.cityId))
      .map((s) => ({
        cityId: s.cityId,
        city: d.cities[s.cityId],
        p: this.pt(d.cities[s.cityId]),
        venue: s.venue,
        label: `${fmtShort(s.dates[0])} – ${fmtShort(s.dates.at(-1)!)}`,
      }));
  });

  nextStop = computed(() => {
    const d = this.view().data;
    const n = d.tour.next;
    if (!n || !d.cities[n.cityId]) return null;
    const latest = this.journeys()[0]?.latest.city;
    const p = this.pt(d.cities[n.cityId]);
    return {
      city: d.cities[n.cityId],
      p,
      d: latest ? arcPath(this.pt(latest), p, -0.25) : '',
      label: `Próxima parada anunciada · ${fmtShort(n.dates[0])}`,
    };
  });

  pickedStop = signal<TourDot | null>(null);

  // ---- Marcadores de integrantes (en pantalla, tamaño fijo) ----
  markerW = computed(() => (this.small() ? 68 : 100));

  /** Radio del anillo de fotos alrededor de una ciudad con `n` integrantes */
  ringRadius(n: number) {
    return n <= 1 ? 0 : this.markerW() * (0.8 + n * 0.1);
  }

  markers = computed(() => {
    const v = this.live();
    const w = this.markerW();
    const groups = new Map<string, MemberJourney[]>();
    for (const j of this.journeys()) {
      const list = groups.get(j.latest.cityId) ?? [];
      list.push(j);
      groups.set(j.latest.cityId, list);
    }
    const out: { j: MemberJourney; x: number; y: number; cx: number; cy: number; i: number }[] = [];
    let order = 0;
    for (const list of groups.values()) {
      const c = this.pt(list[0].latest.city);
      const cx = c.x * v.s + v.tx;
      const cy = c.y * v.s + v.ty;
      const n = list.length;
      // En anillo alrededor de la ciudad: así se ve que todos están ahí sin taparse
      const r = this.ringRadius(n);
      list.forEach((j, k) => {
        const a = -Math.PI / 2 + (k / n) * Math.PI * 2;
        out.push({ j, cx, cy, x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.9 - (n === 1 ? w * 0.75 : 0), i: order++ });
      });
    }
    return out;
  });

  /** Cuántos integrantes comparten cada ciudad más reciente */
  private groupSizes = computed(() => {
    const count = new Map<string, number>();
    for (const j of this.journeys()) count.set(j.latest.cityId, (count.get(j.latest.cityId) ?? 0) + 1);
    return [...count.values()];
  });

  /** Posiciones en pantalla de las etiquetas de ciudades */
  cityLabels = computed(() => {
    const v = this.live();
    const maxGroup = Math.max(1, ...this.groupSizes());
    const ring = this.ringRadius(maxGroup) * 0.9 + this.markerW() * 0.62;
    const cities = this.journeyCities().map((c) => ({ ...c, x: c.p.x * v.s + v.tx, y: c.p.y * v.s + v.ty }));
    const latest = cities.filter((c) => c.latest);
    return cities
      .filter((c) => c.latest || latest.every((l) => Math.hypot(l.x - c.x, l.y - c.y) > ring + 30))
      .map((c) => ({ ...c, y: c.latest ? c.y + ring : c.y + 14 }));
  });

  // ---- Interacción ----
  private pointers = new Map<number, { x: number; y: number }>();
  private dragStart: { x: number; y: number; view: View; dist: number; mid: { x: number; y: number } } | null = null;
  private dragging = false;
  private suppressClick = false;
  private anim = 0;
  private wheelTimer: ReturnType<typeof setTimeout> | undefined;
  private ready = false;

  constructor() {
    // Seleccionar un integrante centra el mapa en su recorrido; deseleccionar vuelve a la vista general
    // (el tamaño se lee sin rastrear: en el celular la barra del navegador cambia el alto al hacer scroll)
    effect(() => {
      const id = this.selectedId();
      const insets = this.insets();
      untracked(() => {
        if (this.ready) this.flyTo(this.frameFor(id, insets));
      });
    });
  }

  ngAfterViewInit() {
    const el = this.host.nativeElement;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      const first = !this.W();
      this.W.set(width);
      this.H.set(height);
      if (first) {
        const v = this.frameFor(this.selectedId(), this.insets());
        this.live.set(v);
        this.committed.set(v);
        this.ready = true;
      } else {
        this.setView(this.clamp(this.live()), true);
      }
    });
    ro.observe(el);

    const wheel = (e: WheelEvent) => this.onWheel(e);
    el.addEventListener('wheel', wheel, { passive: false });
    this.destroyRef.onDestroy(() => {
      ro.disconnect();
      el.removeEventListener('wheel', wheel);
      cancelAnimationFrame(this.anim);
      clearTimeout(this.wheelTimer);
    });
  }

  pt(c: TrackerCity): Pt {
    return project(c.lon, c.lat);
  }

  // ---------- Encuadres ----------

  private frameFor(id: string | null, insets: MapInsets): View {
    const js = this.journeys();
    const chosen = id ? js.filter((j) => j.member.id === id) : js;
    const pts: Pt[] = [];
    for (const j of chosen) {
      pts.push(this.pt(j.latest.city));
      if (j.previous) pts.push(this.pt(j.previous.city));
    }
    const routeMids = this.routes().filter((r) => !id || r.id === id).map((r) => r.mid);
    pts.push(...routeMids);
    if (!id) {
      const next = this.nextStop();
      if (next) pts.push(next.p);
    }
    if (!pts.length) return this.fit({ x0: 0, y0: 0, x1: this.world().width, y1: this.world().height }, insets);

    let b: Bounds = {
      x0: Math.min(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)),
      x1: Math.max(...pts.map((p) => p.x)), y1: Math.max(...pts.map((p) => p.y)),
    };
    // Tamaño mínimo del encuadre: general = región amplia; integrante = de cerca
    const minW = id ? 46 : 240;
    const minH = id ? 30 : 150;
    b = this.grow(b, minW, minH);

    // Reservar espacio en pantalla para el anillo de fotos y la etiqueta de la ciudad
    const w = this.markerW();
    const ring = this.ringRadius(Math.max(1, ...this.groupSizes()));
    // Con un integrante el anillo puede quedar en un borde del encuadre: se reserva completo.
    // En la vista general el grupo queda en el centro, así que basta con la foto y la etiqueta.
    const r = id ? ring : 0;
    const room: MapInsets = {
      top: insets.top + r * 0.9 + w * 0.75,
      bottom: insets.bottom + r * 0.9 + w * 0.7 + 44,
      left: insets.left + r + w * 0.55,
      right: insets.right + r + w * 0.55,
    };
    const v = this.fit(b, room, id ? 0.25 : 0.08);
    return id ? v : this.keepRingsVisible(v, insets);
  }

  /**
   * Vista general: desplaza (sin cambiar el zoom) para que los anillos de fotos queden
   * dentro del área libre; si no caben, los centra. Evita que queden bajo la tira o el encabezado.
   */
  private keepRingsVisible(v: View, insets: MapInsets): View {
    const w = this.markerW();
    const sizes = new Map<string, number>();
    for (const j of this.journeys()) sizes.set(j.latest.cityId, (sizes.get(j.latest.cityId) ?? 0) + 1);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const j of this.journeys()) {
      const n = sizes.get(j.latest.cityId) ?? 1;
      const r = this.ringRadius(n);
      const p = this.pt(j.latest.city);
      const cx = p.x * v.s + v.tx, cy = p.y * v.s + v.ty;
      x0 = Math.min(x0, cx - r - w * 0.55);
      x1 = Math.max(x1, cx + r + w * 0.55);
      y0 = Math.min(y0, cy - r * 0.9 - w * (n === 1 ? 1.3 : 0.6));
      y1 = Math.max(y1, cy + r * 0.9 + w * 0.7 + 44);
    }
    if (!isFinite(x0)) return v;
    const shift = (lo: number, hi: number, min: number, max: number) => {
      if (hi - lo > max - min) return (min + max) / 2 - (lo + hi) / 2;
      if (lo < min) return min - lo;
      if (hi > max) return max - hi;
      return 0;
    };
    const dx = shift(x0, x1, insets.left, this.W() - insets.right);
    const dy = shift(y0, y1, insets.top, this.H() - insets.bottom);
    return this.clamp({ s: v.s, tx: v.tx + dx, ty: v.ty + dy });
  }

  private grow(b: Bounds, minW: number, minH: number): Bounds {
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    const w = Math.max(b.x1 - b.x0, minW), h = Math.max(b.y1 - b.y0, minH);
    return { x0: cx - w / 2, x1: cx + w / 2, y0: cy - h / 2, y1: cy + h / 2 };
  }

  /** Encaja `b` en el área visible (sin los paneles). `pad` = margen relativo para que quepan los marcadores. */
  private fit(b: Bounds, insets: MapInsets, pad = 0.1): View {
    const W = this.W(), H = this.H();
    const aw = Math.max(80, W - insets.left - insets.right);
    const ah = Math.max(80, H - insets.top - insets.bottom);
    const bw = (b.x1 - b.x0) * (1 + pad * 2);
    const bh = (b.y1 - b.y0) * (1 + pad * 2);
    const s = Math.min(this.maxS(), Math.max(this.minS(), Math.min(aw / bw, ah / bh)));
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    return this.clamp({ s, tx: insets.left + aw / 2 - cx * s, ty: insets.top + ah / 2 - cy * s });
  }

  /** Evita perder el mapa de vista */
  private clamp(v: View): View {
    const W = this.W(), H = this.H();
    const mw = this.world().width * v.s, mh = this.world().height * v.s;
    const s = Math.min(this.maxS(), Math.max(this.minS(), v.s));
    // Margen de movimiento: nunca se deja más del 35 % de la pantalla vacío por un lado
    // (si el mapa cabe entero, puede moverse un poco para dejar ver las fotos)
    const fix = (t: number, size: number, view: number) => {
      const mid = (view - size) / 2;
      return Math.min(Math.max(view * 0.35, mid), Math.max(Math.min(view * 0.65 - size, mid), t));
    };
    return { s, tx: fix(v.tx, mw, W), ty: fix(v.ty, mh, H) };
  }

  private setView(v: View, commit = false) {
    this.live.set(v);
    if (commit) this.committed.set(v);
  }

  private commitSoon() {
    clearTimeout(this.wheelTimer);
    this.wheelTimer = setTimeout(() => this.committed.set(this.live()), 140);
  }

  flyTo(target: View) {
    cancelAnimationFrame(this.anim);
    const from = this.live();
    if (!this.motion) return this.setView(target, true);
    const W = this.W(), H = this.H();
    // Interpolar el centro del mundo y la escala (geométrica), no las traslaciones
    const c0 = { x: (W / 2 - from.tx) / from.s, y: (H / 2 - from.ty) / from.s };
    const c1 = { x: (W / 2 - target.tx) / target.s, y: (H / 2 - target.ty) / target.s };
    const t0 = performance.now();
    const dur = 1100;
    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      const e = ease(t);
      const s = from.s * Math.pow(target.s / from.s, e);
      const cx = c0.x + (c1.x - c0.x) * e;
      const cy = c0.y + (c1.y - c0.y) * e;
      this.live.set({ s, tx: W / 2 - cx * s, ty: H / 2 - cy * s });
      // Redibujar el SVG de vez en cuando durante el vuelo, para que no se vea borroso al acercar mucho
      if (this.live().s / this.committed().s > 2.5 || this.live().s / this.committed().s < 0.4) this.committed.set(this.live());
      if (t < 1) this.anim = requestAnimationFrame(step);
      else this.setView(target, true);
    };
    this.anim = requestAnimationFrame(step);
  }

  zoomBy(f: number, at?: { x: number; y: number }) {
    cancelAnimationFrame(this.anim);
    const v = this.live();
    const p = at ?? { x: this.W() / 2, y: this.H() / 2 };
    const s = Math.min(this.maxS(), Math.max(this.minS(), v.s * f));
    const k = s / v.s;
    return this.clamp({ s, tx: p.x - (p.x - v.tx) * k, ty: p.y - (p.y - v.ty) * k });
  }

  zoomButton(f: number) {
    this.flyTo(this.zoomBy(f));
  }

  resetView() {
    this.flyTo(this.frameFor(null, this.insets()));
  }

  focusSelected() {
    this.flyTo(this.frameFor(this.selectedId(), this.insets()));
  }

  // ---------- Gestos ----------

  private local(e: PointerEvent | WheelEvent | MouseEvent) {
    const r = this.host.nativeElement.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  onPointerDown(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    cancelAnimationFrame(this.anim);
    this.pointers.set(e.pointerId, this.local(e));
    this.startGesture();
  }

  private startGesture() {
    const pts = [...this.pointers.values()];
    const mid = pts.length > 1 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : pts[0];
    const dist = pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    this.dragStart = { x: mid.x, y: mid.y, view: this.live(), dist, mid };
  }

  onPointerMove(e: PointerEvent) {
    if (!this.pointers.has(e.pointerId) || !this.dragStart) return;
    this.pointers.set(e.pointerId, this.local(e));
    const pts = [...this.pointers.values()];
    const st = this.dragStart;
    const mid = pts.length > 1 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : pts[0];

    if (!this.dragging) {
      if (Math.hypot(mid.x - st.x, mid.y - st.y) < 5 && pts.length < 2) return;
      this.dragging = true;
      // Capturar recién al arrastrar: así los clics en las fotos siguen funcionando
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    }

    let s = st.view.s;
    if (pts.length > 1 && st.dist > 0) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      s = Math.min(this.maxS(), Math.max(this.minS(), st.view.s * (dist / st.dist)));
    }
    const k = s / st.view.s;
    this.live.set(this.clamp({
      s,
      tx: mid.x - (st.mid.x - st.view.tx) * k,
      ty: mid.y - (st.mid.y - st.view.ty) * k,
    }));
  }

  onPointerUp(e: PointerEvent) {
    this.pointers.delete(e.pointerId);
    if (this.dragging) this.suppressClick = true;
    if (this.pointers.size) {
      this.startGesture(); // de pellizco a arrastre con un dedo, sin saltos
      return;
    }
    this.dragStart = null;
    if (this.dragging) {
      this.dragging = false;
      this.committed.set(this.live());
      setTimeout(() => (this.suppressClick = false));
    }
  }

  private onWheel(e: WheelEvent) {
    e.preventDefault();
    const f = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0018));
    this.live.set(this.zoomBy(f, this.local(e)));
    this.commitSoon();
  }

  onDblClick(e: MouseEvent) {
    if ((e.target as HTMLElement).closest('button')) return;
    this.flyTo(this.zoomBy(2, this.local(e)));
  }

  selectMember(id: string) {
    if (this.suppressClick) return;
    this.memberClick.emit(id);
  }

  pickStop(dot: TourDot, e: Event) {
    e.stopPropagation();
    if (this.suppressClick) return;
    this.pickedStop.set(this.pickedStop() === dot ? null : dot);
  }

  stopPos = computed(() => {
    const d = this.pickedStop();
    if (!d) return null;
    const v = this.live();
    return { x: d.p.x * v.s + v.tx, y: d.p.y * v.s + v.ty };
  });

  // ---------- Malla de meridianos y paralelos ----------

  private buildGraticule(): string {
    let d = '';
    for (let lon = -180; lon <= 180; lon += 30) {
      for (let lat = -57; lat <= 84; lat += 3) {
        const p = project(lon, lat);
        d += `${lat === -57 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      }
    }
    for (const lat of [-30, 0, 30, 60]) {
      for (let lon = -180; lon <= 180; lon += 6) {
        const p = project(lon, lat);
        d += `${lon === -180 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      }
    }
    return d;
  }
}
