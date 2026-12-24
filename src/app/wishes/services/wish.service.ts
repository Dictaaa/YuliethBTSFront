import { Injectable, computed, inject, signal } from '@angular/core';
import { supabaseEnabled } from '../../core/config/supabase.config';
import { SupabaseError, SupabaseRestService } from '../../core/services/supabase-rest.service';
import { MyWish, NewWish, Wish } from '../models/wish.models';

const DEVICE_KEY = 'arbol-deseos-dispositivo';
const BUCKET = 'wish-photos';

/** Mensajes para los errores que lanza el SQL */
const ERRORS: Record<string, string> = {
  ya_tienes_deseo: 'Ya colgaste un deseo desde este dispositivo 💜',
  largo_invalido: 'El deseo debe tener entre 3 y 120 caracteres.',
  nombre_largo: 'El nombre puede tener hasta 24 caracteres.',
  sin_enlaces: 'Por seguridad no se permiten enlaces ni @usuarios.',
  sin_telefonos: 'Por tu privacidad no se permiten números de teléfono.',
  texto_no_permitido: 'Tu deseo tiene palabras que no están permitidas. ¡Intenta con algo bonito! 💜',
  demasiados_deseos: 'Se colgaron muchos deseos desde esta conexión hoy. Intenta mañana.',
};

export type TreeState = 'loading' | 'ready' | 'unavailable';

/**
 * Datos del árbol de deseos. Todo pasa por funciones de Supabase (supabase/wish-tree.sql):
 * la página nunca lee ni escribe la tabla directamente.
 */
@Injectable({ providedIn: 'root' })
export class WishService {
  private api = inject(SupabaseRestService);

  readonly state = signal<TreeState>('loading');
  readonly wishes = signal<Wish[]>([]);
  readonly mine = signal<MyWish | null>(null);
  readonly total = signal(0);

  /** Lo que se cuelga en el árbol: los deseos públicos, y el propio aunque su foto siga en revisión */
  readonly onTree = computed(() => {
    const mine = this.mine();
    const list = this.wishes();
    if (!mine || mine.status !== 'visible') return list;
    // la versión propia trae la foto aunque siga en revisión (la pública no)
    return list.some((w) => w.id === mine.id) ? list.map((w) => (w.id === mine.id ? mine : w)) : [mine, ...list];
  });

  async load(): Promise<void> {
    if (!supabaseEnabled) return this.state.set('unavailable');
    try {
      const [wishes, mine, total] = await Promise.all([
        this.api.rpc<Wish[]>('list_wishes', { p_limit: 300 }),
        this.api.rpc<MyWish[]>('my_wish', { p_device: this.deviceId() }),
        this.api.rpc<number>('wish_count'),
      ]);
      this.wishes.set(wishes ?? []);
      this.mine.set(mine?.[0] ?? null);
      this.total.set(Number(total) || 0);
      this.state.set('ready');
    } catch {
      this.state.set('unavailable');
    }
  }

  /** Cuelga el deseo. Si la foto no se puede subir, el deseo queda igual (sin foto) y se avisa. */
  async add(input: NewWish): Promise<{ photoFailed: boolean }> {
    const res = await this.api.rpc<{ id: string; upload_path: string | null }>('add_wish', {
      p_device: this.deviceId(),
      p_message: input.message.trim(),
      p_name: input.name.trim() || null,
      p_ornament: input.ornament,
      p_with_photo: !!input.photo,
    });
    let photoFailed = false;
    if (input.photo && res?.upload_path) {
      try {
        await this.api.upload(BUCKET, res.upload_path, input.photo);
        await this.api.rpc('confirm_wish_photo', { p_device: this.deviceId() });
      } catch {
        photoFailed = true;
      }
    }
    await this.load();
    return { photoFailed };
  }

  async remove(): Promise<void> {
    await this.api.rpc('delete_my_wish', { p_device: this.deviceId() });
    await this.load();
  }

  photoUrl(path: string | null): string | null {
    return path ? this.api.publicUrl(BUCKET, path) : null;
  }

  message(err: unknown): string {
    if (err instanceof SupabaseError) return ERRORS[err.code] ?? 'No se pudo colgar tu deseo. Intenta de nuevo en un momento.';
    return 'No hay conexión. Revisa tu internet e intenta de nuevo.';
  }

  /** Id aleatorio de este navegador: limita a un deseo por dispositivo. No identifica a la persona. */
  private deviceId(): string {
    try {
      let id = localStorage.getItem(DEVICE_KEY);
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem(DEVICE_KEY, id);
      }
      return id;
    } catch {
      return crypto.randomUUID();
    }
  }
}
