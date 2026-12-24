import { Injectable } from '@angular/core';
import { HAT_BOX, HAT_ON_PHOTO, HAT_PARTS, PHOTO_CIRCLE, PHOTO_SIZE } from '../utils/santa-hat';

/** Encuadre elegido por la persona: zoom y desplazamiento del centro de la foto respecto al círculo */
export interface PhotoCrop {
  zoom: number; // 1 = la foto apenas cubre el círculo
  dx: number; // px en el lienzo de 256
  dy: number;
}

const MAX_SOURCE = 1024;

/**
 * Prepara la foto de la esfera en el navegador: nada se sube hasta que la persona lo confirma,
 * y lo que se sube ya va recortado (256×256), con gorro y sin datos EXIF.
 */
@Injectable({ providedIn: 'root' })
export class OrnamentPhotoService {
  /** Carga la foto respetando la orientación del celular y la reduce para no gastar memoria */
  async load(file: File): Promise<HTMLCanvasElement> {
    if (!file.type.startsWith('image/')) throw new Error('no_es_imagen');
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      throw new Error('no_se_pudo_leer');
    }
    const k = Math.min(1, MAX_SOURCE / Math.max(bitmap.width, bitmap.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bitmap.width * k);
    c.height = Math.round(bitmap.height * k);
    c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
    bitmap.close();
    return c;
  }

  /** Escala con la que la foto cubre justo el círculo (zoom 1) */
  coverScale(src: HTMLCanvasElement): number {
    return (PHOTO_CIRCLE.r * 2) / Math.min(src.width, src.height);
  }

  /** Limita el desplazamiento para que la foto siempre cubra el círculo */
  clamp(src: HTMLCanvasElement, crop: PhotoCrop): PhotoCrop {
    const s = this.coverScale(src) * crop.zoom;
    const maxX = Math.max(0, (src.width * s) / 2 - PHOTO_CIRCLE.r);
    const maxY = Math.max(0, (src.height * s) / 2 - PHOTO_CIRCLE.r);
    return { zoom: crop.zoom, dx: clamp(crop.dx, -maxX, maxX), dy: clamp(crop.dy, -maxY, maxY) };
  }

  /** Dibuja la esfera (foto en círculo + gorro) en un canvas de 256×256 */
  draw(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, crop: PhotoCrop) {
    const { cx, cy, r } = PHOTO_CIRCLE;
    const s = this.coverScale(src) * crop.zoom;
    ctx.clearRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.imageSmoothingQuality = 'high';
    const w = src.width * s, h = src.height * s;
    ctx.drawImage(src, cx + crop.dx - w / 2, cy + crop.dy - h / 2, w, h);
    ctx.restore();

    // borde suave de la esfera
    ctx.beginPath();
    ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.stroke();

    // gorro
    const hk = HAT_ON_PHOTO.w / HAT_BOX.w;
    ctx.save();
    ctx.translate(HAT_ON_PHOTO.x + HAT_ON_PHOTO.w / 2, HAT_ON_PHOTO.y + (HAT_BOX.h * hk) / 2);
    ctx.rotate((HAT_ON_PHOTO.rotate * Math.PI) / 180);
    ctx.translate(-HAT_ON_PHOTO.w / 2, -(HAT_BOX.h * hk) / 2);
    ctx.scale(hk, hk);
    ctx.shadowColor = 'rgba(60, 30, 60, 0.25)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    for (const p of HAT_PARTS) {
      ctx.fillStyle = p.fill;
      ctx.fill(new Path2D(p.d));
    }
    ctx.restore();
  }

  /** Imagen final para subir: WebP (o PNG en navegadores que no lo generan) */
  async export(src: HTMLCanvasElement, crop: PhotoCrop): Promise<Blob> {
    const c = document.createElement('canvas');
    c.width = c.height = PHOTO_SIZE;
    this.draw(c.getContext('2d')!, src, crop);
    const webp = await toBlob(c, 'image/webp', 0.86);
    if (webp?.type === 'image/webp') return webp;
    const png = await toBlob(c, 'image/png');
    if (!png) throw new Error('no_se_pudo_crear');
    return png;
  }
}

function toBlob(c: HTMLCanvasElement, type: string, q?: number): Promise<Blob | null> {
  return new Promise((resolve) => c.toBlob(resolve, type, q));
}

function clamp(v: number, a: number, b: number) {
  return Math.min(b, Math.max(a, v));
}
