import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { useOverlay } from '../../../core/utils/overlay';
import { MyWish, ORNAMENTS, Wish } from '../../models/wish.models';
import { WishService } from '../../services/wish.service';

const PHOTO_NOTE: Record<string, string> = {
  awaiting: 'Tu foto no se alcanzó a subir.',
  pending: '⏳ Tu foto está en revisión. Por ahora las demás ARMY ven tu esfera sin foto.',
  approved: '✔ Tu foto ya se ve en el árbol.',
  rejected: 'Tu foto no fue aprobada, pero tu deseo sigue colgado 💜',
};

/** Tarjeta con el deseo de una esfera */
@Component({
  selector: 'app-wish-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="backdrop" (click)="close.emit()"></div>
    <article class="card" role="dialog" aria-modal="true" aria-label="Deseo" [style.--c]="color().base" [style.--l]="color().light">
      <button type="button" class="close" (click)="close.emit()" aria-label="Cerrar">✕</button>

      <div class="ball" aria-hidden="true">
        @if (photo()) {
          <img [src]="photo()" alt="" width="256" height="256" />
        } @else {
          <span class="ball__plain"><span class="ball__heart">♥</span></span>
        }
      </div>

      @if (mine()) {
        <p class="tag">Tu deseo</p>
      }
      <blockquote>“{{ wish().message }}”</blockquote>
      <p class="who">
        {{ wish().name ? '— ' + wish().name : '— Una ARMY' }}
        <span>· {{ date() }}</span>
      </p>

      @if (mine(); as m) {
        @if (note()) {
          <p class="note">{{ note() }}</p>
        }
        @if (confirming()) {
          <div class="confirm">
            <p>¿Seguro que quieres quitar tu deseo{{ m.photo_path ? ' y tu foto' : '' }} del árbol?</p>
            <div class="confirm__btns">
              <button type="button" class="btn btn--danger" [disabled]="busy()" (click)="remove()">Sí, quitarlo</button>
              <button type="button" class="btn" (click)="confirming.set(false)">Cancelar</button>
            </div>
          </div>
        } @else {
          <button type="button" class="link" (click)="confirming.set(true)">Quitar mi deseo</button>
        }
      }
    </article>
  `,
  styles: [
    `
      :host { position: fixed; inset: 0; z-index: 200; display: grid; place-items: center; padding: 1rem; }
      .backdrop { position: absolute; inset: 0; background: rgba(43, 35, 69, 0.28); animation: fade 0.25s both; }
      .card {
        position: relative;
        width: min(380px, 100%);
        padding: 1.6rem 1.4rem 1.3rem;
        border-radius: 26px;
        text-align: center;
        color: #2b2345;
        background:
          radial-gradient(260px 160px at 50% 0%, color-mix(in srgb, var(--c) 30%, transparent), transparent 70%),
          #fff;
        border: 1px solid #e9e3f6;
        box-shadow: 0 30px 80px rgba(60, 40, 110, 0.22);
        animation: pop 0.35s cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
      }
      @keyframes fade { from { opacity: 0; } }
      @keyframes pop { from { opacity: 0; transform: scale(0.92); } }
      .close {
        position: absolute; top: 0.7rem; right: 0.7rem;
        width: 32px; height: 32px; border: none; border-radius: 50%;
        color: #5d5580; background: #f3f0fa; cursor: pointer;
      }
      .ball { width: 150px; height: 150px; margin: 0 auto 0.6rem; display: grid; place-items: center; }
      .ball img { width: 100%; height: 100%; filter: drop-shadow(0 8px 14px rgba(60, 40, 110, 0.2)); }
      .ball__plain {
        width: 112px; height: 112px; margin-top: 20px; border-radius: 50%;
        display: grid; place-items: center;
        background: radial-gradient(circle at 34% 30%, #fff 0 10%, var(--l) 22%, var(--c) 62%);
        box-shadow: 0 10px 22px rgba(60, 40, 110, 0.18);
      }
      .ball__heart { color: #fff; font-size: 2.4rem; opacity: 0.9; }
      .tag {
        display: inline-block; margin-bottom: 0.4rem; padding: 0.15rem 0.6rem; border-radius: 999px;
        font-size: 0.75rem; font-weight: 800; color: #fff; background: #8b6fd6;
      }
      blockquote {
        margin: 0.2rem 0 0.5rem;
        font-family: 'Fredoka', sans-serif;
        font-size: 1.25rem;
        line-height: 1.35;
        overflow-wrap: anywhere;
      }
      .who { font-weight: 700; color: #5b4a96; span { font-weight: 400; color: #9a93b5; } }
      .note { margin-top: 0.9rem; padding: 0.6rem 0.8rem; border-radius: 12px; font-size: 0.85rem; color: #5d5580; background: #f6f3fc; }
      .link {
        margin-top: 0.9rem; padding: 0; border: none; background: none;
        font: inherit; font-size: 0.85rem; color: #9a93b5; text-decoration: underline; cursor: pointer;
        &:hover { color: #c94a5e; }
      }
      .confirm { margin-top: 0.9rem; font-size: 0.88rem; color: #4a4266; }
      .confirm__btns { display: flex; justify-content: center; gap: 0.5rem; margin-top: 0.6rem; }
      .btn {
        padding: 0.55rem 1rem; border-radius: 12px; border: 1px solid #ddd2f3;
        font: inherit; font-weight: 700; color: #5b4a96; background: #fff; cursor: pointer;
        &--danger { border-color: #c94a5e; color: #fff; background: #c94a5e; }
        &:disabled { opacity: 0.5; }
      }
      @media (prefers-reduced-motion: reduce) { .backdrop, .card { animation: none; } }
    `,
  ],
})
export class WishDetailComponent {
  private wishes = inject(WishService);

  wish = input.required<Wish>();
  close = output<void>();

  confirming = signal(false);
  busy = signal(false);

  constructor() {
    useOverlay();
  }

  mine = computed<MyWish | null>(() => {
    const m = this.wishes.mine();
    return m && m.id === this.wish().id ? m : null;
  });
  color = computed(() => ORNAMENTS[this.wish().ornament] ?? ORNAMENTS[0]);
  photo = computed(() => this.wishes.photoUrl(this.wish().photo_path));
  note = computed(() => {
    const m = this.mine();
    return m ? PHOTO_NOTE[m.photo_status] ?? '' : '';
  });
  date = computed(() =>
    new Date(this.wish().created_at).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
  );

  async remove() {
    this.busy.set(true);
    try {
      await this.wishes.remove();
      this.close.emit();
    } finally {
      this.busy.set(false);
    }
  }
}
