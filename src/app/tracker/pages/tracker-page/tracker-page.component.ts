import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { fmtShort } from '../../../core/utils/date.utils';
import { MapInsets, TrackerMapComponent } from '../../components/tracker-map/tracker-map.component';
import { MemberBustComponent } from '../../components/member-bust/member-bust.component';
import { MemberCardComponent } from '../../components/member-card/member-card.component';
import { MemberPanelComponent } from '../../components/member-panel/member-panel.component';
import { ShareSheetComponent } from '../../components/share-sheet/share-sheet.component';
import { StatCounterComponent } from '../../components/stat-counter/stat-counter.component';
import { MessageCollectionService } from '../../services/message-collection.service';
import { TrackerDataService } from '../../services/tracker-data.service';
import { VisitCounterService } from '../../services/visit-counter.service';

@Component({
  selector: 'app-tracker-page',
  standalone: true,
  imports: [
    TrackerMapComponent,
    MemberPanelComponent,
    MemberCardComponent,
    MemberBustComponent,
    ShareSheetComponent,
    StatCounterComponent,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tracker-page.component.html',
  styleUrl: './tracker-page.component.scss',
})
export class TrackerPageComponent implements OnInit {
  private data = inject(TrackerDataService);
  private route = inject(ActivatedRoute);
  private location = inject(Location);
  visits = inject(VisitCounterService);
  collection = inject(MessageCollectionService);

  view = toSignal(this.data.view$);
  world = toSignal(this.data.map$);

  selectedId = signal<string | null>(null);
  cardOpen = signal(false);
  shareOpen = signal(false);
  shareMemberId = signal<string | null>(null);

  mobile = signal(false);

  selectedJourney = computed(() => this.view()?.journeys.find((j) => j.member.id === this.selectedId()) ?? null);
  selectedIndex = computed(() => this.view()?.journeys.findIndex((j) => j.member.id === this.selectedId()) ?? 0);
  reviewed = computed(() => (this.view() ? fmtShort(this.view()!.data.reviewedAt) : ''));

  /** Espacio de paneles encima del mapa, para que el encuadre no quede tapado */
  insets = computed<MapInsets>(() => {
    const card = this.cardOpen();
    if (this.mobile()) return { top: 150, right: 0, bottom: card ? Math.round(innerHeight * 0.5) : 190, left: 0 };
    return { top: 150, right: 330, bottom: 20, left: card ? 400 : 20 };
  });

  constructor() {
    const mq = matchMedia('(max-width: 900px)');
    this.mobile.set(mq.matches);
    const onChange = (e: MediaQueryListEvent) => this.mobile.set(e.matches);
    mq.addEventListener('change', onChange);
    inject(DestroyRef).onDestroy(() => {
      mq.removeEventListener('change', onChange);
      document.body.classList.remove('tracker-sheet-open');
    });
    // En celular la tarjeta es una hoja inferior: el botón de música se esconde mientras está abierta
    effect(() => document.body.classList.toggle('tracker-sheet-open', this.mobile() && this.cardOpen()));
  }

  ngOnInit() {
    // /christmas-tracker/jimin abre directo a Jimin (enlaces compartidos)
    const id = this.route.snapshot.paramMap.get('member');
    if (id) {
      this.selectedId.set(id);
      this.cardOpen.set(true);
    }
    this.visits.register();
  }

  select(id: string) {
    this.selectedId.set(id);
    this.cardOpen.set(true);
    this.location.replaceState(`/christmas-tracker/${id}`);
  }

  closeCard() {
    this.cardOpen.set(false);
    this.selectedId.set(null);
    this.location.replaceState('/christmas-tracker');
  }

  openShare(memberId: string | null = null) {
    this.shareMemberId.set(memberId);
    this.shareOpen.set(true);
  }
}
