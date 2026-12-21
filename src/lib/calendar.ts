// «Calendarios»: filtrado, agrupación y preferencias de la vista de partidos,
// competición, horario provisional y avisos de cambio de horario.
//
// Funciones puras (sin navegador ni Supabase) para poder probarlas con Vitest.

import { addDaysISO, longDate, weekdayName } from "./jornada";
import { sortMatches, type MatchRow } from "./matches";

// ==================== COMPETICIÓN ====================

export const COMPETITIONS = [
  { value: "insular", label: "Insular" },
  { value: "autonomica", label: "Autonómica" },
  { value: "otra", label: "Otra" },
] as const;

export type Competition = (typeof COMPETITIONS)[number]["value"];

export function isCompetition(v: unknown): v is Competition {
  return COMPETITIONS.some((c) => c.value === v);
}

/** Etiqueta visible de la competición, o cadena vacía si no tiene. */
export function competitionLabel(v: string | null | undefined): string {
  return COMPETITIONS.find((c) => c.value === v)?.label ?? "";
}

/** Los partidos insulares nacen con horario provisional (cambian a menudo). */
export function defaultProvisional(competition: string | null | undefined): boolean {
  return competition === "insular";
}

// ==================== FILTROS ====================

export type DateRangePreset = "upcoming" | "week" | "month" | "custom" | "all";
export type TeamScope = "mine" | "all" | "custom";
export type CalendarGroupBy = "date" | "team";
export type HomeAwayFilter = "all" | "home" | "away";

export interface CalendarFilter {
  /** «mine» = equipos del usuario (hijos, propios o entrenados); «custom» = `teamIds`. */
  teamScope: TeamScope;
  teamIds: string[];
  range: DateRangePreset;
  /** Solo con `range = "custom"` (AAAA-MM-DD; vacío = sin límite). */
  from: string;
  to: string;
  competition: Competition | "all";
  homeAway: HomeAwayFilter;
  groupBy: CalendarGroupBy;
}

export const DEFAULT_CALENDAR_FILTER: CalendarFilter = {
  teamScope: "mine",
  teamIds: [],
  range: "upcoming",
  from: "",
  to: "",
  competition: "all",
  homeAway: "all",
  groupBy: "date",
};

export const RANGE_LABELS: Record<DateRangePreset, string> = {
  upcoming: "Próximos",
  week: "Esta semana",
  month: "Este mes",
  custom: "Entre fechas",
  all: "Toda la temporada",
};

/** Lunes a domingo de la semana que contiene `today` (AAAA-MM-DD). */
function weekOf(today: string): { from: string; to: string } {
  const [y, m, d] = today.split("-").map(Number);
  const weekday = new Date(y, m - 1, d).getDay(); // 0 = domingo
  const from = addDaysISO(today, -((weekday + 6) % 7));
  return { from, to: addDaysISO(from, 6) };
}

/** Del día 1 al último día del mes que contiene `today`. */
function monthOf(today: string): { from: string; to: string } {
  const [y, m] = today.split("-").map(Number);
  const last = new Date(y, m, 0).getDate();
  const mm = String(m).padStart(2, "0");
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, "0")}` };
}

/**
 * Rango de fechas efectivo del filtro (`null` = sin límite por ese lado).
 * «Próximos» empieza hoy; «Toda la temporada» incluye los ya jugados.
 */
export function resolveRange(
  filter: Pick<CalendarFilter, "range" | "from" | "to">,
  today: string,
): { from: string | null; to: string | null } {
  switch (filter.range) {
    case "upcoming":
      return { from: today, to: null };
    case "week":
      return weekOf(today);
    case "month":
      return monthOf(today);
    case "custom":
      return { from: filter.from || null, to: filter.to || null };
    case "all":
      return { from: null, to: null };
  }
}

/**
 * Equipos que filtra la vista: `null` = todos. «mine» sin equipos propios
 * conocidos (admin, staff) equivale a todos.
 */
export function resolveTeamIds(
  filter: Pick<CalendarFilter, "teamScope" | "teamIds">,
  myTeamIds: string[] | null,
): Set<string> | null {
  if (filter.teamScope === "all") return null;
  if (filter.teamScope === "mine") return myTeamIds ? new Set(myTeamIds) : null;
  return new Set(filter.teamIds);
}

/** Aplica todos los filtros y devuelve los partidos en orden cronológico. */
export function filterMatches(
  matches: MatchRow[],
  filter: CalendarFilter,
  ctx: { today: string; myTeamIds: string[] | null },
): MatchRow[] {
  const { from, to } = resolveRange(filter, ctx.today);
  const teams = resolveTeamIds(filter, ctx.myTeamIds);
  return sortMatches(
    matches.filter(
      (m) =>
        (!teams || teams.has(m.team_id)) &&
        (!from || m.match_date >= from) &&
        (!to || m.match_date <= to) &&
        (filter.competition === "all" || m.competition === filter.competition) &&
        (filter.homeAway === "all" || m.is_home === (filter.homeAway === "home")),
    ),
  );
}

// ==================== AGRUPACIÓN ====================

export interface MatchGroup {
  key: string;
  label: string;
  matches: MatchRow[];
}

/** «2027-01-09» → «Sábado, 9 de enero de 2027». */
export function dayHeading(iso: string): string {
  return `${weekdayName(iso)}, ${longDate(iso)}`;
}

/**
 * Agrupa partidos ya ordenados por día (en orden cronológico) o por equipo
 * (en orden alfabético del equipo; dentro, cronológico).
 */
export function groupMatches(
  matches: MatchRow[],
  groupBy: CalendarGroupBy,
  teamName: (teamId: string) => string,
): MatchGroup[] {
  const groups = new Map<string, MatchGroup>();
  for (const m of matches) {
    const key = groupBy === "date" ? m.match_date : m.team_id;
    let g = groups.get(key);
    if (!g) {
      g = {
        key,
        label: groupBy === "date" ? dayHeading(m.match_date) : teamName(m.team_id),
        matches: [],
      };
      groups.set(key, g);
    }
    g.matches.push(m);
  }
  const list = [...groups.values()];
  if (groupBy === "team") list.sort((a, b) => a.label.localeCompare(b.label, "es"));
  return list;
}

// ==================== CAMBIOS DE HORARIO ====================

/** Días durante los que un partido muestra el aviso «Horario cambiado». */
export const RECENT_CHANGE_DAYS = 7;

/**
 * ¿Cambió la fecha, hora o pabellón del partido hace menos de
 * `RECENT_CHANGE_DAYS` días? Los partidos ya pasados no avisan.
 */
export function isRecentlyChanged(
  m: Pick<MatchRow, "schedule_changed_at" | "match_date">,
  now: Date,
  today: string,
): boolean {
  if (!m.schedule_changed_at || m.match_date < today) return false;
  const changed = new Date(m.schedule_changed_at).getTime();
  return now.getTime() - changed < RECENT_CHANGE_DAYS * 24 * 60 * 60 * 1000;
}

/** «Sáb 9 ene · 10:00 · Pabellón X» para describir un horario (antes/después). */
export function scheduleSummary(
  date: string | null,
  time: string | null,
  venue: string | null,
): string {
  const parts: string[] = [];
  if (date) {
    const [y, m, d] = date.split("-").map(Number);
    parts.push(
      new Date(y, m - 1, d).toLocaleDateString("es-ES", {
        weekday: "short",
        day: "numeric",
        month: "short",
      }),
    );
  }
  parts.push(time ? time.slice(0, 5) : "sin hora");
  if (venue) parts.push(venue);
  return parts.join(" · ");
}

// ==================== PREFERENCIAS GUARDADAS ====================

/** Clave de `localStorage` (por usuario y perfil) donde se guardan los filtros. */
export function calendarPrefsKey(userId: string, profile: string): string {
  return `sbt.calendar.${userId}.${profile}`;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Lee los filtros guardados aplicando los valores por defecto a cualquier campo
 * ausente o inválido. Nunca lanza.
 */
export function parseCalendarPrefs(raw: string | null | undefined): CalendarFilter {
  const d = DEFAULT_CALENDAR_FILTER;
  let o: Record<string, unknown> = {};
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
        o = parsed as Record<string, unknown>;
    } catch {
      o = {};
    }
  }
  const pick = <T extends string>(v: unknown, allowed: readonly T[], def: T): T =>
    allowed.includes(v as T) ? (v as T) : def;
  const date = (v: unknown) => (typeof v === "string" && ISO_DATE.test(v) ? v : "");
  return {
    teamScope: pick(o.teamScope, ["mine", "all", "custom"] as const, d.teamScope),
    teamIds: Array.isArray(o.teamIds)
      ? o.teamIds.filter((x): x is string => typeof x === "string")
      : [],
    range: pick(o.range, ["upcoming", "week", "month", "custom", "all"] as const, d.range),
    from: date(o.from),
    to: date(o.to),
    competition: isCompetition(o.competition) ? o.competition : "all",
    homeAway: pick(o.homeAway, ["all", "home", "away"] as const, d.homeAway),
    groupBy: pick(o.groupBy, ["date", "team"] as const, d.groupBy),
  };
}
