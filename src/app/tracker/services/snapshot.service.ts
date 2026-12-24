import { Injectable } from '@angular/core';
import { fmtShort } from '../../core/utils/date.utils';
import { MemberJourney, TrackerView, WorldMap } from '../models/tracker.models';
import { arcPath, project } from '../utils/projection';
import { TRACKER_CONFIG } from '../tracker.config';

export type SnapshotFormat = 'story' | 'post';

const SIZES: Record<SnapshotFormat, { w: number; h: number }> = {
  story: { w: 1080, h: 1920 }, // historias de Instagram / WhatsApp
  post: { w: 1080, h: 1350 }, // publicación 4:5
};

/** Paleta clara y minimalista: blanco con toques lila */
const INK = { text: '#2b2345', muted: '#7a7298', accent: '#8b6fd6', line: '#e3dcf3' };

const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Genera la imagen para compartir. No es una captura de pantalla: reproduce la composición
 * del mapa en un canvas con los mismos trazos y fotos, así funciona igual en cualquier
 * navegador y con cualquier tamaño de pantalla.
 */
@Injectable({ providedIn: 'root' })
export class SnapshotService {
  private images = new Map<string, Promise<HTMLImageElement>>();

  async render(format: SnapshotFormat, view: TrackerView, world: WorldMap): Promise<Blob> {
    const { w, h } = SIZES[format];
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    await this.fonts();
    const photos = await Promise.all(view.journeys.map((j) => this.image(j.member.photo)));
    const story = format === 'story';

    this.background(ctx, w, h);

    // Título
    const titleY = story ? 190 : 120;
    ctx.textAlign = 'center';
    ctx.fillStyle = INK.accent;
    ctx.font = `700 ${story ? 30 : 26}px Nunito, sans-serif`;
    ctx.fillText('EDICIÓN NAVIDEÑA 2026', w / 2, titleY - (story ? 100 : 76));
    ctx.fillStyle = INK.text;
    ctx.font = `700 ${story ? 92 : 78}px Fredoka, sans-serif`;
    ctx.fillText('BTS Christmas Tracker', w / 2, titleY);
    ctx.fillStyle = INK.muted;
    ctx.font = `600 ${story ? 38 : 32}px Nunito, sans-serif`;
    ctx.fillText('A magical Christmas journey with BTS 💜', w / 2, titleY + (story ? 64 : 52));

    // Mapa
    const mapTop = story ? 360 : 232;
    const mapX = story ? 20 : 70;
    const mapW = w - mapX * 2;
    this.map(ctx, world, view, mapX, mapTop, mapW);
    const mapH = (world.height / world.width) * mapW;

    // Los siete
    const latest = view.journeys[0]?.latest;
    const bust = story ? 230 : 170;
    const gap = story ? 20 : 34;
    const rowGap = story ? 40 : 22;
    let y = mapTop + mapH + (story ? 70 : 34);
    for (const row of [view.journeys.slice(0, 4), view.journeys.slice(4)]) {
      const total = row.length * bust + (row.length - 1) * gap;
      let x = (w - total) / 2;
      for (const j of row) {
        this.bust(ctx, j, photos[view.journeys.indexOf(j)], x, y, bust);
        x += bust + gap;
      }
      y += bust + rowGap;
    }

    // Ubicación común (si todos coinciden) o aviso general
    const together = latest && view.journeys.every((j) => j.latest.cityId === latest.cityId);
    ctx.textAlign = 'center';
    ctx.fillStyle = INK.text;
    ctx.font = `600 ${story ? 34 : 30}px Fredoka, sans-serif`;
    const where = together
      ? `📍 Última aparición pública: ${latest!.city.name} · ${fmtShort(latest!.date)}`
      : '📍 Sus últimas apariciones públicas, en el mapa';
    ctx.fillText(where, w / 2, y + (story ? 40 : 30));

    // Historia: cifras de la experiencia
    if (story) {
      const stats = [
        [String(view.journeys.length), 'integrantes'],
        [String(view.cityCount), 'ciudades registradas'],
      ];
      const shows = latest?.events.find((e) => e.kind === 'concert');
      if (together && shows) stats.push([String(shows.dates.length), `conciertos en ${latest!.city.name}`]);
      const cw = 280, ch = 110, cg = 24;
      let cx = (w - (stats.length * cw + (stats.length - 1) * cg)) / 2;
      const cy = y + 100;
      for (const [n, label] of stats) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = INK.line;
        ctx.lineWidth = 2;
        roundRect(ctx, cx, cy, cw, ch, 22);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK.accent;
        ctx.font = '700 46px Fredoka, sans-serif';
        ctx.fillText(n, cx + cw / 2, cy + 54);
        ctx.fillStyle = INK.muted;
        ctx.font = '600 24px Nunito, sans-serif';
        ctx.fillText(label, cx + cw / 2, cy + 90);
        cx += cw + cg;
      }
    }

    // Pie con la marca, discreta
    ctx.fillStyle = INK.text;
    ctx.font = `600 ${story ? 36 : 30}px Nunito, sans-serif`;
    ctx.fillText('Yo ya visité el BTS Christmas Tracker 💜', w / 2, h - (story ? 150 : 92));
    ctx.fillStyle = INK.muted;
    ctx.font = `600 ${story ? 28 : 24}px Nunito, sans-serif`;
    ctx.fillText(`${TRACKER_CONFIG.brand} · ${TRACKER_CONFIG.shareUrl.replace(/^https?:\/\//, '')}`, w / 2, h - (story ? 100 : 52));

    return new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo crear la imagen'))), 'image/jpeg', 0.92)
    );
  }

  // ---------- Partes ----------

  private background(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(1, '#f6f2fd');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    for (const [x, y, r, c] of [
      [w * 0.85, h * 0.1, w * 0.7, 'rgba(196, 176, 240, 0.22)'],
      [w * 0.1, h * 0.85, w * 0.7, 'rgba(255, 196, 222, 0.16)'],
    ] as const) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, c);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // copos suaves, solo en los márgenes para no caer sobre textos
    for (let i = 0; i < 40; i++) {
      const side = i % 2 === 0 ? rand(i, 11) * 0.08 : 0.92 + rand(i, 11) * 0.08;
      ctx.fillStyle = `rgba(160, 140, 210, ${0.18 + rand(i, 4) * 0.25})`;
      ctx.beginPath();
      ctx.arc(side * w, (0.03 + rand(i, 12) * 0.94) * h, 2 + rand(i, 3) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private map(ctx: CanvasRenderingContext2D, world: WorldMap, view: TrackerView, x: number, y: number, width: number) {
    const k = width / world.width;
    const land = new Path2D(world.land);
    const borders = new Path2D(world.borders);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);

    ctx.lineJoin = 'round';
    ctx.fillStyle = '#ece6f7';
    ctx.fill(land);
    ctx.strokeStyle = '#d5c9ec';
    ctx.lineWidth = 1.1 / k;
    ctx.stroke(land);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 0.9 / k;
    ctx.stroke(borders);

    // Ciudades de la gira
    const d = view.data;
    for (const s of d.tour.stops) {
      const c = d.cities[s.cityId];
      if (!c) continue;
      const p = project(c.lon, c.lat);
      ctx.fillStyle = '#b6a3e3';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4 / k, 0, Math.PI * 2);
      ctx.fill();
    }

    // Recorridos
    view.journeys.forEach((j, i) => {
      if (!j.previous) return;
      const a = project(j.previous.city.lon, j.previous.city.lat);
      const b = project(j.latest.city.lon, j.latest.city.lat);
      const route = new Path2D(arcPath(a, b, 0.18 + (i / Math.max(1, view.journeys.length - 1)) * 0.32));
      ctx.strokeStyle = j.member.color;
      ctx.lineWidth = 3 / k;
      ctx.lineCap = 'round';
      ctx.stroke(route);
    });

    // Ciudad más reciente, destacada
    const latest = view.journeys[0]?.latest.city;
    if (latest) {
      const p = project(latest.lon, latest.lat);
      for (const [r, a] of [[26, 0.18], [16, 0.32]] as const) {
        ctx.fillStyle = `rgba(139, 111, 214, ${a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r / k, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK.accent;
      ctx.lineWidth = 3 / k;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7 / k, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private bust(ctx: CanvasRenderingContext2D, j: MemberJourney, img: HTMLImageElement, x: number, y: number, w: number) {
    const h = w; // caras cuadradas, ya con su gorro
    const color = j.member.color;

    // halo suave de su color
    const g = ctx.createRadialGradient(x + w / 2, y + h * 0.62, 0, x + w / 2, y + h * 0.62, w * 0.5);
    g.addColorStop(0, hexA(color, 0.35));
    g.addColorStop(1, hexA(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - w * 0.1, y, w * 1.2, h);

    ctx.save();
    ctx.shadowColor = 'rgba(60, 40, 110, 0.18)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.drawImage(img, x, y, w, h);
    ctx.restore();

    // nombre
    const name = j.member.name;
    ctx.font = `600 ${Math.round(w * 0.13)}px Fredoka, sans-serif`;
    const tw = ctx.measureText(name).width + w * 0.16;
    const ty = y + h - w * 0.02;
    const th = w * 0.19;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(60, 40, 110, 0.16)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    roundRect(ctx, x + w / 2 - tw / 2, ty - th / 2, tw, th, th / 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = INK.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, x + w / 2, ty + 1);
    ctx.textBaseline = 'alphabetic';
  }

  // ---------- Recursos ----------

  private image(src: string): Promise<HTMLImageElement> {
    if (!this.images.has(src)) {
      this.images.set(
        src,
        new Promise((resolve, reject) => {
          const img = new Image();
          img.decoding = 'async';
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
          img.src = src;
        })
      );
    }
    return this.images.get(src)!;
  }

  private async fonts() {
    try {
      await Promise.all([
        document.fonts.load('700 80px Fredoka'),
        document.fonts.load('600 40px Fredoka'),
        document.fonts.load('600 36px Nunito'),
      ]);
    } catch {
      // si la fuente no carga se usa la del sistema
    }
  }
}

function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
