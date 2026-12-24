import { SUPABASE_CONFIG } from '../core/config/supabase.config';

/**
 * Configuración del BTS Christmas Tracker.
 *
 * Contador de visitas: usa el proyecto de Supabase del sitio (core/config/supabase.config.ts) y la
 * función de supabase/tracker-visits.sql. Si falta la configuración o la función falla, el contador
 * NO se muestra (nunca se enseñan números inventados).
 */
export const TRACKER_CONFIG = {
  supabase: {
    url: SUPABASE_CONFIG.url,
    anonKey: SUPABASE_CONFIG.publishableKey,
  },
  /** Dirección pública que se comparte en redes */
  shareUrl: 'https://btspastelito.com/christmas-tracker',
  brand: 'BTSpastelito',
};
