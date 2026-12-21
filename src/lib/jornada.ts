// «Próxima jornada»: partidos del club en una ventana de 7 días calculada
// automáticamente a partir del calendario (tabla `matches`), y estilo editable
// del cartel exportable («Partidos de la semana»).
//
// Funciones puras (sin navegador ni Supabase) para poder probarlas con Vitest.

import { localISODate } from "./dates";
import { localVisitante, sortMatches, type MatchRow } from "./matches";

// ==================== VENTANA DE LA JORNADA ====================

/** Suma días a una fecha AAAA-MM-DD (en hora local, sin desfases de UTC). */
export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return localISODate(new Date(y, m - 1, d + days));
}

/**
 * Ventana de la «próxima jornada»: los 7 días que empiezan hoy (incluido).
 * `weekOffset` desplaza la ventana semanas completas (+1 = la semana siguiente).
 */
export function jornadaWindow(today: string, weekOffset = 0): { start: string; end: string } {
  const start = addDaysISO(today, weekOffset * 7);
  return { start, end: addDaysISO(start, 6) };
}

// ==================== AGRUPACIÓN POR DÍA ====================

export type TeamLabelMode = "category" | "name";

export interface JornadaTeam {
  id: string;
  name: string;
  category: string;
}

export interface JornadaEntry {
  id: string;
  teamId: string;
  date: string;
  /** Hora `HH:MM` o cadena vacía si no hay hora. */
  time: string;
  /** Etiqueta del equipo del club (categoría corta o nombre del equipo). */
  teamLabel: string;
  local: string;
  visitante: string;
  /** true si el club juega en casa (el club es el local). */
  isHome: boolean;
  venue: string;
  venueAddress: string;
  cancelled: boolean;
  /** Fecha, hora o pabellón cambiados recientemente (aviso «Horario cambiado»). */
  scheduleChanged: boolean;
}

export interface JornadaDay {
  date: string;
  entries: JornadaEntry[];
}

/** «Mini (10-11 años)» → «Mini». Quita el rango de edades entre paréntesis. */
export function shortCategory(category: string): string {
  return category.replace(/\s*\(.*?\)\s*/g, " ").trim() || category.trim();
}

/** Etiqueta del equipo según el modo elegido en el estilo del cartel. */
export function teamLabel(team: JornadaTeam | undefined, mode: TeamLabelMode): string {
  if (!team) return "";
  return mode === "name" ? team.name : shortCategory(team.category);
}

/**
 * Partidos de la ventana [start, end] agrupados por día y ordenados por hora.
 * El equipo del club aparece con `clubName` (p. ej. «SBT Maspalomas») en el
 * enfrentamiento Local – Visitante, y su categoría/nombre en `teamLabel`.
 */
export function buildJornada(
  matches: MatchRow[],
  teams: JornadaTeam[],
  opts: {
    start: string;
    end: string;
    clubName: string;
    labelMode: TeamLabelMode;
    /** Partidos con cambio de horario reciente (ver `isRecentlyChanged` en calendar.ts). */
    changedIds?: Set<string>;
  },
): JornadaDay[] {
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const days = new Map<string, JornadaEntry[]>();
  for (const m of sortMatches(matches)) {
    if (m.match_date < opts.start || m.match_date > opts.end) continue;
    const { local, visitante } = localVisitante(m, opts.clubName);
    const entry: JornadaEntry = {
      id: m.id,
      teamId: m.team_id,
      date: m.match_date,
      time: (m.match_time ?? "").slice(0, 5),
      teamLabel: teamLabel(teamById.get(m.team_id), opts.labelMode),
      local,
      visitante,
      isHome: m.is_home,
      venue: m.venue ?? "",
      venueAddress: m.venue_address ?? "",
      cancelled: m.status === "cancelled",
      scheduleChanged: opts.changedIds?.has(m.id) ?? false,
    };
    const list = days.get(m.match_date);
    if (list) list.push(entry);
    else days.set(m.match_date, [entry]);
  }
  return [...days.entries()].map(([date, entries]) => ({ date, entries }));
}

// ==================== FORMATO DE FECHAS ====================

const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

function parts(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d, weekday: new Date(y, m - 1, d).getDay() };
}

/** «2026-12-16» → «Miércoles». */
export function weekdayName(iso: string): string {
  return WEEKDAYS[parts(iso).weekday];
}

/** «2026-12-16» → «16 de diciembre de 2026». */
export function longDate(iso: string): string {
  const { y, m, d } = parts(iso);
  return `${d} de ${MONTHS[m - 1]} de ${y}`;
}

const shortMonth = (m: number) => MONTHS[m - 1].slice(0, 3).toUpperCase();
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Rango de la jornada para el subtítulo del cartel:
 * - mismo mes: «21 – 27 / DIC / 2026»
 * - mismo año: «28 / SEP – 04 / OCT / 2026»
 * - cambio de año: «28 / DIC / 2026 – 03 / ENE / 2027»
 */
export function posterRange(start: string, end: string): string {
  const a = parts(start);
  const b = parts(end);
  if (a.y === b.y && a.m === b.m) return `${pad(a.d)} – ${pad(b.d)} / ${shortMonth(a.m)} / ${a.y}`;
  if (a.y === b.y)
    return `${pad(a.d)} / ${shortMonth(a.m)} – ${pad(b.d)} / ${shortMonth(b.m)} / ${a.y}`;
  return `${pad(a.d)} / ${shortMonth(a.m)} / ${a.y} – ${pad(b.d)} / ${shortMonth(b.m)} / ${b.y}`;
}

// ==================== ESTILO DEL CARTEL ====================

/** Clave de `app_settings` donde el admin guarda el estilo (JSON). */
export const JORNADA_STYLE_KEY = "jornada_poster_style";

/** Tipografías de sistema disponibles (no requieren cargar fuentes externas). */
export const POSTER_FONTS = [
  "Arial",
  "Arial Black",
  "Impact",
  "Verdana",
  "Tahoma",
  "Trebuchet MS",
  "Georgia",
] as const;
export type PosterFont = (typeof POSTER_FONTS)[number];

export interface JornadaPosterStyle {
  title: string;
  clubName: string;
  footerText: string;
  fontFamily: PosterFont;
  /** Color del título, del nombre del club en filas normales y de las líneas. */
  accentColor: string;
  headerBg: string;
  headerText: string;
  dayBg: string;
  dayText: string;
  rowBg: string;
  rowText: string;
  homeRowBg: string;
  homeRowText: string;
  borderColor: string;
  /** Resalta con `homeRowBg` los partidos que el club juega en casa. */
  highlightHome: boolean;
  showLogo: boolean;
  showVenue: boolean;
  /** Marca «CAMBIO HORARIO» bajo la hora de los partidos con cambio reciente. */
  markChanges: boolean;
  teamLabel: TeamLabelMode;
}

export const DEFAULT_JORNADA_STYLE: JornadaPosterStyle = {
  title: "PARTIDOS DE LA SEMANA",
  clubName: "SBT Maspalomas",
  footerText: "",
  fontFamily: "Arial",
  accentColor: "#E30613",
  headerBg: "#FFFFFF",
  headerText: "#E30613",
  dayBg: "#F2F2F2",
  dayText: "#000000",
  rowBg: "#FFFFFF",
  rowText: "#000000",
  homeRowBg: "#E30613",
  homeRowText: "#FFFFFF",
  borderColor: "#1A1A1A",
  highlightHome: true,
  showLogo: true,
  showVenue: true,
  markChanges: true,
  teamLabel: "category",
};

/** Claves de color del estilo (para el editor y la validación). */
export const STYLE_COLOR_KEYS = [
  "accentColor",
  "headerBg",
  "headerText",
  "dayBg",
  "dayText",
  "rowBg",
  "rowText",
  "homeRowBg",
  "homeRowText",
  "borderColor",
] as const satisfies readonly (keyof JornadaPosterStyle)[];

const HEX = /^#[0-9a-fA-F]{6}$/;
const MAX_TEXT = 80;

/**
 * Lee el estilo guardado (JSON) aplicando los valores por defecto a cualquier
 * campo ausente o inválido. Nunca lanza: un valor corrupto da el estilo por defecto.
 */
export function parseJornadaStyle(raw: string | null | undefined): JornadaPosterStyle {
  let obj: Record<string, unknown> = {};
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      }
    } catch {
      obj = {};
    }
  }
  const d = DEFAULT_JORNADA_STYLE;
  const text = (k: "title" | "clubName" | "footerText", allowEmpty: boolean) => {
    const v = obj[k];
    if (typeof v !== "string") return d[k];
    const t = v.trim().slice(0, MAX_TEXT);
    return t || allowEmpty ? t : d[k];
  };
  const bool = (k: "highlightHome" | "showLogo" | "showVenue" | "markChanges") =>
    typeof obj[k] === "boolean" ? (obj[k] as boolean) : d[k];

  const style: JornadaPosterStyle = {
    ...d,
    title: text("title", false),
    clubName: text("clubName", false),
    footerText: text("footerText", true),
    fontFamily: POSTER_FONTS.includes(obj.fontFamily as PosterFont)
      ? (obj.fontFamily as PosterFont)
      : d.fontFamily,
    highlightHome: bool("highlightHome"),
    showLogo: bool("showLogo"),
    showVenue: bool("showVenue"),
    markChanges: bool("markChanges"),
    teamLabel:
      obj.teamLabel === "name" || obj.teamLabel === "category" ? obj.teamLabel : d.teamLabel,
  };
  for (const k of STYLE_COLOR_KEYS) {
    const v = obj[k];
    style[k] = typeof v === "string" && HEX.test(v) ? v.toUpperCase() : d[k];
  }
  return style;
}

/** Nombre de fichero de la imagen exportada. */
export function posterFileName(start: string): string {
  return `proxima-jornada-${start}.png`;
}
