import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, output, signal, viewChild } from '@angular/core';
import { OrnamentPhotoService, PhotoCrop } from '../../services/ornament-photo.service';
import { PHOTO_SIZE } from '../../utils/santa-hat';

/**
 * Foto opcional para la esfera: se elige, se acomoda (arrastrar + zoom) y se ve con el gorro
 * puesto. Nada sale del navegador hasta que se cuelga el deseo.
 */
@Component({
  selector: 'app-photo-cropper',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!src()) {
      <label class="pick">
        <input type="file" accept="image/*" (change)="onFile($event)" />
        <span class="pick__icon" aria-hidden="true">📷</span>
        <span><b>Añadir mi foto</b> (opcional)<br /><small>Le ponemos un gorro navideño y va dentro de tu esfera</small></span>
      </label>
      @if (error()) {
        <p class="err">{{ error() }}</p>
      }
    } @else {
      <div class="crop">
        <canvas
          #canvas
          class="crop__canvas"
          [width]="size"
          [height]="size"
          (pointerdown)="down($event)"
          (pointermove)="move($event)"
          (pointerup)="up($event)"
          (pointercancel)="up($event)"
          aria-label="Vista previa de tu esfera. Arrastra para acomodar tu cara."
        ></canvas>
        <div class="crop__tools">
          <p class="crop__hint">Arrastra la foto para centrar tu cara 👆</p>
          <label class="zoom">
            <span aria-hidden="true">−</span>
            <input type="range" min="1" max="3" step="0.01" [value]="crop().zoom" (input)="onZoom($event)" aria-label="Zoom" />
            <span aria-hidden="true">+</span>
          </label>
          <div class="crop__btns">
            <label class="link">
              <input type="file" accept="image/*" (change)="onFile($event)" />
              Cambiar foto
            </label>
            <button type="button" class="link" (click)="clear()">Quitar foto</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      :host { display: block; }
      input[type='file'] { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
      .pick {
        display: flex;
        align-items: center;
        gap: 0.8rem;
        padding: 0.8rem 1rem;
        border: 1.5px dashed #cbbcef;
        border-radius: 16px;
        background: #faf8ff;
        color: #4a4266;
        font-size: 0.9rem;
        line-height: 1.35;
        cursor: pointer;
        transition: background 0.2s, border-color 0.2s;
        &:hover { background: #f3effc; border-color: #8b6fd6; }
        &:focus-within { outline: 2px solid #8b6fd6; outline-offset: 2px; }
        small { color: #8a83a8; }
      }
      .pick__icon { font-size: 1.6rem; }
      .err { margin-top: 0.4rem; color: #c94a5e; font-size: 0.82rem; }

      .crop { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; }
      .crop__canvas {
        width: 150px;
        height: 150px;
        border-radius: 20px;
        background:
          repeating-conic-gradient(#f3f0fa 0 25%, #fff 0 50%) 0 0 / 16px 16px;
        border: 1px solid #e9e3f6;
        cursor: grab;
        touch-action: none;
        &:active { cursor: grabbing; }
      }
      .crop__tools { flex: 1 1 180px; display: grid; gap: 0.5rem; }
      .crop__hint { font-size: 0.82rem; color: #7a7298; }
      .zoom {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        color: #7a7298;
        font-weight: 700;
        input { flex: 1; accent-color: #8b6fd6; }
      }
      .crop__btns { display: flex; gap: 1rem; }
      .link {
        padding: 0;
        border: none;
        background: none;
        font: inherit;
        font-size: 0.85rem;
        font-weight: 700;
        color: #6c4fc0;
        text-decoration: underline;
        text-underline-offset: 2px;
        cursor: pointer;
      }
    `,
  ],
})
export class PhotoCropperComponent {
  private photos = inject(OrnamentPhotoService);

  readonly size = PHOTO_SIZE;
  readonly src = signal<HTMLCanvasElement | null>(null);
  readonly crop = signal<PhotoCrop>({ zoom: 1, dx: 0, dy: 0 });
  readonly error = signal('');
  changed = output<boolean>();

  private canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private drag: { id: number; x: number; y: number; start: PhotoCrop } | null = null;

  constructor() {
    effect(() => {
      const c = this.canvas()?.nativeElement;
      const src = this.src();
      const crop = this.crop();
      if (c && src) this.photos.draw(c.getContext('2d')!, src, crop);
    });
  }

  async onFile(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.error.set('');
    if (file.size > 25 * 1024 * 1024) return this.error.set('La foto es muy pesada. Prueba con otra.');
    try {
      const src = await this.photos.load(file);
      this.src.set(src);
      // un poco de zoom y la foto algo más abajo: suele dejar la cara bien centrada
      this.crop.set(this.photos.clamp(src, { zoom: 1.15, dx: 0, dy: 8 }));
      this.changed.emit(true);
    } catch {
      this.error.set('No se pudo abrir esa imagen. Prueba con una foto JPG o PNG.');
    }
  }

  clear() {
    this.src.set(null);
    this.changed.emit(false);
  }

  onZoom(e: Event) {
    const src = this.src();
    if (!src) return;
    const zoom = Number((e.target as HTMLInputElement).value);
    this.crop.set(this.photos.clamp(src, { ...this.crop(), zoom }));
  }

  down(e: PointerEvent) {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: this.crop() };
  }

  move(e: PointerEvent) {
    const src = this.src();
    if (!this.drag || this.drag.id !== e.pointerId || !src) return;
    const el = e.target as HTMLElement;
    const k = this.size / el.clientWidth;
    const { start } = this.drag;
    this.crop.set(
      this.photos.clamp(src, { ...start, dx: start.dx + (e.clientX - this.drag.x) * k, dy: start.dy + (e.clientY - this.drag.y) * k })
    );
  }

  up(e: PointerEvent) {
    if (this.drag?.id === e.pointerId) this.drag = null;
  }

  /** Imagen final (o null si no eligió foto) */
  async export(): Promise<Blob | null> {
    const src = this.src();
    return src ? this.photos.export(src, this.crop()) : null;
  }
}
