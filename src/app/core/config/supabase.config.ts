/**
 * Proyecto de Supabase de BTSpastelito.
 *
 * La clave publicable es pública por diseño (va dentro de la página): solo puede llamar a las
 * funciones que el SQL del repo abre para `anon` (supabase/*.sql). Nunca pongas aquí la clave
 * service_role ni la contraseña de la base de datos.
 */
export const SUPABASE_CONFIG = {
  url: 'https://muoruzkktjttuqacfgmm.supabase.co',
  publishableKey: 'sb_publishable_m5wl7K6aA9L2aYyjWPa8jg_Ss31WwqQ',
};

export const supabaseEnabled = !!(SUPABASE_CONFIG.url && SUPABASE_CONFIG.publishableKey);
