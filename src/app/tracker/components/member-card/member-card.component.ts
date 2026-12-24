import { ChangeDetectionStrategy, Component, HostListener, computed, input, output, signal } from '@angular/core';
import { fmtShort } from '../../../core/utils/date.utils';
import { CityVisit, MemberJourney, TrackerEvent, TrackerSource } from '../../models/tracker.models';
import { MemberBustComponent } from '../member-bust/member-bust.component';

const KIND: Record<TrackerEvent['kind'], string> = {
  concert: 'Concierto',
  appearance: 'Aparición pública',
  event: 'Evento',
  post: 'Publicación oficial',
};

/** Tarjeta de un integrante: última ciudad, la anterior, fuentes, estado y su mensaje coleccionable. */
@Component({
  selector: 'app-member-card',
  standalone: true,
  imports: [MemberBustComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './member-card.component.html',
  styleUrl: './member-card.component.scss',
})
export class MemberCardComponent {
  journey = input.required<MemberJourney>();
  reviewedAt = input.required<string>();
  index = input(0);
  total = input(7);
  discovered = input(false);

  close = output<void>();
  discover = output<string>();
  shareMember = output<string>();

  flipped = signal(false);

  m = computed(() => this.journey().member);
  latest = computed(() => this.journey().latest);
  previous = computed(() => this.journey().previous);

  /** Todas las fuentes de la visita más reciente, sin repetir */
  sources = computed(() => uniqueSources(this.latest().events));

  reviewed = computed(() => fmtShort(this.reviewedAt()));

  kind = (e: TrackerEvent) => KIND[e.kind];
  short = fmtShort;

  dates(v: CityVisit) {
    return v.firstDate === v.date ? fmtShort(v.date) : `${fmtShort(v.firstDate)} – ${fmtShort(v.date)}`;
  }

  eventDates(e: TrackerEvent) {
    const d = [...e.dates].sort();
    return d.length === 1 ? fmtShort(d[0]) : `${fmtShort(d[0])} – ${fmtShort(d.at(-1)!)}`;
  }

  reveal() {
    this.flipped.set(true);
    this.discover.emit(this.m().id);
  }

  @HostListener('document:keydown.escape')
  onEsc() { this.close.emit(); }
}

function uniqueSources(events: TrackerEvent[]): TrackerSource[] {
  const seen = new Set<string>();
  return events.flatMap((e) => e.sources).filter((s) => !seen.has(s.url) && seen.add(s.url));
}
