import { Injectable } from '@angular/core';
import { SUPABASE_CONFIG } from '../config/supabase.config';

/** Error de una función de Supabase; `code` es el mensaje que lanza el SQL (p. ej. 'ya_tienes_deseo'). */
export class SupabaseError extends Error {
  constructor(readonly code: string, readonly status: number) {
    super(code);
  }
}

/**
 * Cliente mínimo de Supabase por REST (sin SDK, para no sumar dependencias):
 * llamadas a funciones (RPC) y subida de archivos a Storage.
 */
@Injectable({ providedIn: 'root' })
export class SupabaseRestService {
  private readonly base = SUPABASE_CONFIG.url.replace(/\/$/, '');
  private readonly key = SUPABASE_CONFIG.publishableKey;

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return { apikey: this.key, Authorization: `Bearer ${this.key}`, ...extra };
  }

  async rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
    const res = await fetch(`${this.base}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: this.headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(args),
    });
    if (!res.ok) throw await this.error(res);
    const text = await res.text();
    return (text ? JSON.parse(text) : null) as T;
  }

  /** Sube un archivo nuevo (sin sobrescribir) a un bucket. */
  async upload(bucket: string, path: string, file: Blob): Promise<void> {
    const res = await fetch(`${this.base}/storage/v1/object/${bucket}/${path}`, {
      method: 'POST',
      headers: this.headers({ 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'false' }),
      body: file,
    });
    if (!res.ok) throw await this.error(res);
  }

  publicUrl(bucket: string, path: string): string {
    return `${this.base}/storage/v1/object/public/${bucket}/${path}`;
  }

  private async error(res: Response): Promise<SupabaseError> {
    let code = `http_${res.status}`;
    try {
      const body = await res.json();
      code = body?.message || body?.error || code;
    } catch {
      // respuesta sin JSON
    }
    return new SupabaseError(code, res.status);
  }
}
