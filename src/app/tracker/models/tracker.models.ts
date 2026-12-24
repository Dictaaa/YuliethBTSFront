/**
 * Modelos del BTS Christmas Tracker.
 * Los datos viven en src/assets/data/tracker/tracker.json: nada de ubicaciones en los componentes.
 */

export interface TrackerSource {
  name: string;
  url: string;
}

export interface PhotoCredit {
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
}

export interface TrackerMember {
  id: string;
  name: string;
  hangul: string;
  /** Color del resplandor y del recorrido */
  color: string;
  /** Busto recortado con fondo transparente (WebP) */
  photo: string;
  /** Solo si la foto viene de una fuente con licencia que pide atribución */
  photoCredit?: PhotoCredit;
  /** Mensaje creativo de BTSpastelito: NO es una cita real del integrante */
  message: string;
}

export interface TrackerCity {
  name: string;
  country: string;
  lat: number;
  lon: number;
}

export type EventKind = 'concert' | 'appearance' | 'event' | 'post';

/** verified: confirmado por varias fuentes · reported: publicado por medios, sin confirmación oficial */
export type EventStatus = 'verified' | 'reported';

export interface TrackerEvent {
  id: string;
  kind: EventKind;
  title: string;
  cityId: string;
  venue?: string;
  /** Fechas AAAA-MM-DD en que ocurrió */
  dates: string[];
  /** 'all' = los siete */
  members: 'all' | string[];
  status: EventStatus;
  sources: TrackerSource[];
  note?: string;
}

export interface TourStop {
  cityId: string;
  venue: string;
  dates: string[];
}

export interface TrackerData {
  reviewedAt: string;
  /** Días tras los cuales una aparición deja de considerarse reciente */
  recentDays: number;
  /** Origen de las fotos cuando no tienen crédito individual */
  photoNote?: string;
  members: TrackerMember[];
  cities: Record<string, TrackerCity>;
  events: TrackerEvent[];
  tour: {
    name: string;
    source: TrackerSource;
    stops: TourStop[];
    next?: TourStop & { source: TrackerSource };
  };
}

// ---------- Datos derivados ----------

/** Paso de un integrante por una ciudad (uno o varios eventos seguidos en ella) */
export interface CityVisit {
  cityId: string;
  city: TrackerCity;
  /** Evento más reciente de esa visita */
  event: TrackerEvent;
  /** Todos los eventos de esa visita, del más reciente al más antiguo */
  events: TrackerEvent[];
  /** Última fecha pública en esa ciudad */
  date: string;
  /** Primera fecha pública en esa ciudad durante esa visita */
  firstDate: string;
}

export interface MemberJourney {
  member: TrackerMember;
  latest: CityVisit;
  previous: CityVisit | null;
  /** true si la última aparición está dentro de `recentDays` de la fecha de revisión */
  recent: boolean;
}

export interface TrackerView {
  data: TrackerData;
  journeys: MemberJourney[];
  /** Ciudades distintas con apariciones o conciertos registrados (sin contar las anunciadas) */
  cityCount: number;
}

export interface WorldMap {
  source: string;
  width: number;
  height: number;
  land: string;
  borders: string;
}
