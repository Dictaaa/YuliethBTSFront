import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { fmtShort } from '../../../core/utils/date.utils';
import { MemberJourney } from '../../models/tracker.models';
import { MemberBustComponent } from '../member-bust/member-bust.component';

/** Los siete integrantes: lateral en computador, tira horizontal en celular. */
@Component({
  selector: 'app-member-panel',
  standalone: true,
  imports: [MemberBustComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="panel" aria-label="Integrantes de BTS">
      <p class="panel__title">Los 7 · última aparición pública</p>
      <ul>
        @for (j of journeys(); track j.member.id) {
          <li>
            <button
              type="button"
              class="item"
              [class.item--on]="selectedId() === j.member.id"
              [style.--c]="j.member.color"
              [attr.aria-pressed]="selectedId() === j.member.id"
              (click)="select.emit(j.member.id)"
            >
              <app-member-bust class="item__bust" [member]="j.member" />
              <span class="item__text">
                <b>{{ j.member.name }}</b>
                <small>{{ j.latest.city.name }}<span class="item__date"> · {{ short(j.latest.date) }}</span></small>
                @if (j.previous) {
                  <small class="item__prev">antes: {{ j.previous.city.name }}</small>
                }
              </span>
            </button>
          </li>
        }
      </ul>
    </nav>
  `,
  styles: [
    `
      :host { display: block; }
      .panel {
        padding: 0.8rem;
        border-radius: 22px;
        color: #2b2345;
        background: rgba(255, 255, 255, 0.92);
        border: 1px solid #e9e3f6;
        backdrop-filter: blur(8px);
        box-shadow: 0 14px 36px rgba(60, 40, 110, 0.1);
      }
      .panel__title {
        margin: 0 0.3rem 0.5rem;
        font-size: 0.72rem;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #8a83a8;
      }
      ul { list-style: none; display: grid; gap: 0.3rem; }
      .item {
        display: flex;
        align-items: center;
        gap: 0.7rem;
        width: 100%;
        padding: 0.35rem 0.6rem 0.35rem 0.35rem;
        border: 1px solid transparent;
        border-radius: 16px;
        color: inherit;
        font: inherit;
        text-align: left;
        background: none;
        cursor: pointer;
        transition: background 0.2s, border-color 0.2s, transform 0.2s;
      }
      .item:hover { background: #f6f3fc; }
      .item--on {
        background: #f3effc;
        border-color: #cbbcef;
      }
      .item__bust {
        width: 44px;
        flex-shrink: 0;
        border-radius: 50%;
        overflow: hidden;
        background: color-mix(in srgb, var(--c) 18%, #fff);
        aspect-ratio: 1;
        display: grid;
        place-items: end center;
      }
      .item__text { display: flex; flex-direction: column; line-height: 1.25; min-width: 0; }
      .item__text b { font-family: 'Fredoka', sans-serif; font-weight: 600; }
      .item__text small { font-size: 0.75rem; color: #7a7298; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .item__prev { color: #a7a0c0 !important; }

      /* Celular: tira horizontal */
      @media (max-width: 900px) {
        .panel { padding: 0.35rem 0.3rem; border-radius: 16px; }
        .panel__title { display: none; }
        ul { grid-auto-flow: column; grid-auto-columns: max-content; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; padding: 0 0.2rem; }
        ul::-webkit-scrollbar { display: none; }
        li { scroll-snap-align: start; }
        .item { flex-direction: column; gap: 0.1rem; width: 64px; padding: 0.2rem; text-align: center; }
        .item__bust { width: 38px; }
        .item__text { width: 100%; align-items: center; }
        .item__text b { font-size: 0.85rem; }
        .item__text small { font-size: 0.62rem; }
        .item__date { display: none; } /* en la tira solo la ciudad; la fecha está en la tarjeta */
        .item__prev { display: none; }
      }
    `,
  ],
})
export class MemberPanelComponent {
  journeys = input.required<MemberJourney[]>();
  selectedId = input<string | null>(null);
  select = output<string>();

  short = fmtShort;
}
