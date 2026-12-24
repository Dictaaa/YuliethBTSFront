import { Injectable, computed, signal } from '@angular/core';

const KEY = 'tracker-mensajes-descubiertos';

/** Tarjetas coleccionables: qué mensajes navideños ya descubrió este fan (se guarda en su navegador). */
@Injectable({ providedIn: 'root' })
export class MessageCollectionService {
  readonly discovered = signal<Set<string>>(this.load());
  readonly total = computed(() => this.discovered().size);

  has(id: string) {
    return this.discovered().has(id);
  }

  discover(id: string) {
    if (this.has(id)) return;
    const next = new Set(this.discovered()).add(id);
    this.discovered.set(next);
    try { localStorage.setItem(KEY, JSON.stringify([...next])); } catch { /* sin almacenamiento */ }
  }

  private load(): Set<string> {
    try { return new Set<string>(JSON.parse(localStorage.getItem(KEY) ?? '[]')); } catch { return new Set(); }
  }
}
