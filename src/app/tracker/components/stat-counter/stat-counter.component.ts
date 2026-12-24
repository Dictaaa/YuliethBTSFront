import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';

/** Cifra que sube animada hasta su valor (o aparece directo con prefers-reduced-motion). */
@Component({
  selector: 'app-stat-counter',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <strong class="n">{{ shown().toLocaleString('es-CO') }}</strong>
    <span class="label">{{ label() }}</span>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        min-width: 7.5rem;
        padding: 0.55rem 1rem;
        border-radius: 16px;
        color: #2b2345;
        background: rgba(255, 255, 255, 0.9);
        border: 1px solid #e9e3f6;
        box-shadow: 0 6px 18px rgba(60, 40, 110, 0.06);
      }
      .n {
        font-family: 'Fredoka', sans-serif;
        font-size: var(--stat-n, 1.6rem);
        line-height: 1.1;
        color: #8b6fd6;
      }
      .label { font-size: var(--stat-label, 0.74rem); color: #7a7298; text-align: center; white-space: nowrap; }
    `,
  ],
})
export class StatCounterComponent {
  value = input.required<number>();
  label = input.required<string>();
  shown = signal(0);

  private raf = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.raf));
    effect(() => {
      const target = this.value();
      untracked(() => this.animate(target));
    });
  }

  private animate(target: number) {
    cancelAnimationFrame(this.raf);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return this.shown.set(target);
    const from = this.shown();
    const t0 = performance.now();
    const dur = 1400;
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      this.shown.set(Math.round(from + (target - from) * (1 - Math.pow(1 - t, 3))));
      if (t < 1) this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
}
