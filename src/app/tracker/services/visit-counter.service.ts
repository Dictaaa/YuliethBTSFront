import { Injectable, signal } from '@angular/core';
import { TRACKER_CONFIG } from '../tracker.config';

const VISITOR_KEY = 'tracker-visitor-id';

/**
 * Contador real de visitas con Supabase (sin SDK: una sola llamada REST a una función).
 * Cada navegador cuenta una vez. Si Supabase no está configurado o falla, `count` queda en
 * null y la página no muestra el contador.
 */
@Injectable({ providedIn: 'root' })
export class VisitCounterService {
  readonly count = signal<number | null>(null);
  readonly enabled = !!(TRACKER_CONFIG.supabase.url && TRACKER_CONFIG.supabase.anonKey);
  private registered = false;

  async register(): Promise<void> {
    if (!this.enabled || this.registered) return;
    this.registered = true;
    const { url, anonKey } = TRACKER_CONFIG.supabase;
    try {
      const res = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/register_tracker_visit`, {
        method: 'POST',
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ visitor: this.visitorId() }),
      });
      if (!res.ok) return;
      const total = Number(await res.json());
      if (Number.isFinite(total)) this.count.set(total);
    } catch {
      // sin conexión o bloqueado: simplemente no se muestra
    }
  }

  /** Id aleatorio por navegador. No identifica a la persona. */
  private visitorId(): string {
    try {
      let id = localStorage.getItem(VISITOR_KEY);
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem(VISITOR_KEY, id);
      }
      return id;
    } catch {
      return crypto.randomUUID();
    }
  }
}
