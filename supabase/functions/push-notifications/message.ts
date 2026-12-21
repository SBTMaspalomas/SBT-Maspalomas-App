// Texto de la notificación de cambio de horario (funciones puras, con pruebas
// en message_test.ts).

const WEEKDAYS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** «2027-01-09», «11:30:00», «Pab. X» → «sáb 9 ene · 11:30 · Pab. X». */
export function scheduleText(date: string | null, time: string | null, venue: string | null) {
  const parts: string[] = [];
  if (date) {
    const [y, m, d] = date.split("-").map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    parts.push(`${WEEKDAYS[weekday]} ${d} ${MONTHS[m - 1]}`);
  }
  parts.push(time ? time.slice(0, 5) : "hora por confirmar");
  if (venue) parts.push(venue);
  return parts.join(" · ");
}

export interface MatchInfo {
  id: string;
  opponent: string;
  is_home: boolean;
  match_date: string;
  match_time: string | null;
  venue: string | null;
  status: string;
}

export interface ChangeInfo {
  old_date: string | null;
  old_time: string | null;
  old_venue: string | null;
}

export interface PushMessage {
  title: string;
  body: string;
  url: string;
  tag: string;
}

/**
 * Notificación de un partido cuyo horario ha cambiado. `first` es el cambio
 * pendiente más antiguo (lo que las familias conocían); el horario nuevo es el
 * actual del partido, así varios cambios seguidos llegan en un solo aviso.
 */
export function buildMessage(match: MatchInfo, teamName: string, first: ChangeInfo): PushMessage {
  const where = match.is_home ? "en casa" : "fuera";
  const now = scheduleText(match.match_date, match.match_time, match.venue);
  const before = scheduleText(first.old_date, first.old_time, first.old_venue);
  return {
    title: `Cambio de horario · ${teamName}`,
    body:
      match.status === "cancelled"
        ? `Partido vs ${match.opponent} (${where}) SUSPENDIDO. Antes: ${before}.`
        : `vs ${match.opponent} (${where}). Ahora: ${now}. Antes: ${before}.`,
    url: "/",
    tag: `match-${match.id}`,
  };
}
