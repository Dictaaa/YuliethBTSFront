import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TrackerMember } from '../../models/tracker.models';

/** Cara navideña recortada del integrante (ya trae su gorro), con un halo suave de su color. Ocupa el ancho de su contenedor. */
@Component({
  selector: 'app-member-bust',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bust" [style.--c]="member().color">
      <span class="bust__glow" aria-hidden="true"></span>
      <img
        [src]="member().photo"
        [alt]="'Foto de ' + member().name"
        width="360"
        height="360"
        decoding="async"
        draggable="false"
        [attr.loading]="eager() ? 'eager' : 'lazy'"
      />
    </div>
  `,
  styles: [
    `
      :host { display: block; }
      .bust {
        position: relative;
        aspect-ratio: 1;
        isolation: isolate;
      }
      .bust__glow {
        position: absolute;
        inset: 22% 12% 0;
        z-index: -1;
        border-radius: 50%;
        background: radial-gradient(closest-side, color-mix(in srgb, var(--c) 45%, transparent), transparent);
        filter: blur(8px);
      }
      img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
        user-select: none;
        -webkit-user-drag: none;
        filter: drop-shadow(0 6px 10px rgba(60, 40, 110, 0.18));
      }
    `,
  ],
})
export class MemberBustComponent {
  member = input.required<TrackerMember>();
  eager = input(false);
}
