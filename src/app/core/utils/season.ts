/**
 * Temporada navideña: del 1 de diciembre al 6 de enero (Día de Reyes), cada año.
 * Fuera de esas fechas la página se ve normal, sin tocar nada.
 *
 * Para probar en cualquier fecha: agrega ?navidad=si (o ?navidad=no) a la URL.
 * La elección se guarda mientras la pestaña esté abierta.
 */
export function isChristmasSeason(now = new Date()): boolean {
  const forced = forcedSeason();
  if (forced !== null) return forced;

  const month = now.getMonth(); // 0 = enero, 11 = diciembre
  return month === 11 || (month === 0 && now.getDate() <= 6);
}

function forcedSeason(): boolean | null {
  try {
    const param = new URLSearchParams(location.search).get('navidad');
    if (param !== null) sessionStorage.setItem('navidad', param);
    const value = param ?? sessionStorage.getItem('navidad');
    if (value === 'si' || value === '1') return true;
    if (value === 'no' || value === '0') return false;
  } catch {
    // sin acceso a location/sessionStorage: se usa la fecha
  }
  return null;
}

/** Días que faltan para el próximo 24 de diciembre (0 = es hoy). Negativo entre el 25 y el 6 de enero. */
export function daysToChristmasEve(now = new Date()): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const year = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  const eve = new Date(year, 11, 24);
  return Math.round((eve.getTime() - today.getTime()) / 86_400_000);
}
