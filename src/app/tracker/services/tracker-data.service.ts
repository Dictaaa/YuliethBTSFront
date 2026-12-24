import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay } from 'rxjs';
import {
  CityVisit,
  MemberJourney,
  TrackerData,
  TrackerEvent,
  TrackerMember,
  TrackerView,
  WorldMap,
} from '../models/tracker.models';

const DATA_URL = 'assets/data/tracker/tracker.json';
const MAP_URL = 'assets/tracker/world-map.json';

/** Lee la fuente de datos centralizada y calcula el recorrido de cada integrante. */
@Injectable({ providedIn: 'root' })
export class TrackerDataService {
  private http = inject(HttpClient);

  readonly view$: Observable<TrackerView> = this.http.get<TrackerData>(DATA_URL).pipe(
    map((data) => buildView(data)),
    shareReplay(1)
  );

  readonly map$: Observable<WorldMap> = this.http.get<WorldMap>(MAP_URL).pipe(shareReplay(1));
}

const lastDate = (e: TrackerEvent) => [...e.dates].sort().at(-1)!;
const firstDate = (e: TrackerEvent) => [...e.dates].sort()[0];
const includes = (e: TrackerEvent, m: TrackerMember) => e.members === 'all' || e.members.includes(m.id);

export function buildView(data: TrackerData): TrackerView {
  const journeys = data.members
    .map((m) => journeyOf(m, data))
    .filter((j): j is MemberJourney => j !== null);

  const cityIds = new Set<string>([
    ...data.events.map((e) => e.cityId),
    ...data.tour.stops.map((s) => s.cityId),
  ]);

  return { data, journeys, cityCount: [...cityIds].filter((id) => data.cities[id]).length };
}

/**
 * Las dos últimas ciudades DISTINTAS con apariciones públicas del integrante.
 * Varios eventos seguidos en la misma ciudad cuentan como una sola visita.
 */
export function journeyOf(member: TrackerMember, data: TrackerData): MemberJourney | null {
  const events = data.events
    .filter((e) => includes(e, member) && data.cities[e.cityId] && e.dates.length)
    .sort((a, b) => lastDate(b).localeCompare(lastDate(a)));

  const visits: CityVisit[] = [];
  for (const e of events) {
    const current = visits.at(-1);
    if (current && current.cityId === e.cityId) {
      current.events.push(e);
      if (firstDate(e) < current.firstDate) current.firstDate = firstDate(e);
      continue;
    }
    if (visits.length === 2) break;
    visits.push({
      cityId: e.cityId,
      city: data.cities[e.cityId],
      event: e,
      events: [e],
      date: lastDate(e),
      firstDate: firstDate(e),
    });
  }
  if (!visits.length) return null;

  const days = (Date.parse(data.reviewedAt) - Date.parse(visits[0].date)) / 86_400_000;
  return { member, latest: visits[0], previous: visits[1] ?? null, recent: days <= data.recentDays };
}
