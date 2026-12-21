// Fechas en hora LOCAL del dispositivo (Canarias), no en UTC.
//
// `new Date().toISOString().slice(0, 10)` devuelve la fecha en UTC: entre las
// 00:00 y la 01:00 (horario de verano) daría el día anterior. Usar siempre
// estas funciones para obtener "hoy" en formato AAAA-MM-DD.

/** Fecha local en formato AAAA-MM-DD. */
export function localISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Hoy (fecha local) en formato AAAA-MM-DD. */
export function todayLocalISO(): string {
  return localISODate(new Date());
}

/**
 * Semana (de lunes a domingo, en hora local) que contiene la fecha indicada.
 * Devuelve el primer y el último día en formato AAAA-MM-DD.
 */
export function weekRangeLocal(d: Date = new Date()): { start: string; end: string } {
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7)); // getDay: 0 = domingo
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { start: localISODate(monday), end: localISODate(sunday) };
}

/** Edad cumplida en una fecha dada (por defecto, hoy). `birth` en AAAA-MM-DD. */
export function ageOn(birth: string, on: Date = new Date()): number {
  const [y, m, d] = birth.split("-").map(Number);
  let age = on.getFullYear() - y;
  const monthDiff = on.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && on.getDate() < d)) age--;
  return age;
}

/** Temporada deportiva que contiene la fecha (de julio a junio), p. ej. "2026-2027". */
export function seasonFor(d: Date = new Date()): string {
  const start = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
  return `${start}-${start + 1}`;
}

const MONTHS: Record<string, number> = {
  ene: 1,
  jan: 1,
  feb: 2,
  mar: 3,
  abr: 4,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  ago: 8,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dic: 12,
  dec: 12,
};

/**
 * Convierte una fecha límite escrita como «15 Sep» en la fecha concreta de la
 * temporada indicada («2026-2027»): de julio a diciembre cae en el primer año y
 * de enero a junio en el segundo. Devuelve null si no se entiende el texto.
 */
export function deadlineToDate(label: string, season: string): string | null {
  const m = /^\s*(\d{1,2})\s+([a-zA-Z]{3})/.exec(label);
  const s = /^(\d{4})-(\d{4})$/.exec(season);
  if (!m || !s) return null;
  const month = MONTHS[m[2].toLowerCase()];
  if (!month) return null;
  const year = month >= 7 ? Number(s[1]) : Number(s[2]);
  return `${year}-${String(month).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}
