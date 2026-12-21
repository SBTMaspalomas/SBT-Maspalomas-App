// Importación de partidos (tabla `matches`) desde un CSV.
//
// Flujo: `parseMatchesCsv` lee y valida cada fila; `planMatchImport` la cruza con
// los equipos que el usuario puede gestionar y con los partidos ya guardados, y
// decide qué hacer con ella; `toMatchPayload` construye la fila para el UPSERT
// por `match_number` (UNIQUE real desde la migración M3).

import type { Database } from "@/integrations/supabase/types";
import { normalizeKey, parseCsvDate, readCsvTable } from "./csv";
import type { MatchRow } from "./matches";
import { defaultProvisional, type Competition } from "./calendar";

type MatchInsert = Database["public"]["Tables"]["matches"]["Insert"];

/** Columnas opcionales: si no vienen en la cabecera, no se tocan al actualizar. */
export type OptionalMatchColumn =
  | "hora"
  | "pabellon"
  | "direccion"
  | "fase"
  | "numero_acta"
  | "notas"
  | "competicion"
  | "provisional";

export const MATCH_CSV_HEADERS = [
  "equipo",
  "rival",
  "condicion",
  "fecha",
  "hora",
  "pabellon",
  "direccion",
  "fase",
  "numero_acta",
  "notas",
  "competicion",
  "provisional",
] as const;

const REQUIRED = ["equipo", "rival", "condicion", "fecha"] as const;
const OPTIONAL: OptionalMatchColumn[] = [
  "hora",
  "pabellon",
  "direccion",
  "fase",
  "numero_acta",
  "notas",
  "competicion",
  "provisional",
];

// Separador «;» para que Excel en español lo abra en columnas y las direcciones
// con comas no necesiten comillas.
export const MATCH_CSV_TEMPLATE = [
  MATCH_CSV_HEADERS.join(";"),
  "Infantil A;CB Gran Canaria;CASA;2027-01-09;11:00;Pabellón El Tablero;Calle Tablero, 24, 35100 Maspalomas;Liga · Jornada 3;96464;;INSULAR;SI",
  "Infantil A;CB Telde;FUERA;16/01/2027;17:00;Pabellón Rita Hernández;C/ El Hornillo s/n, 35200 Telde;Liga · Jornada 4;96468;Salida en guagua 15:30;INSULAR;NO",
].join("\n");

// Alias aceptados por columna (normalizados) → clave canónica.
const HEADER_ALIASES: Record<string, string> = {
  team: "equipo",
  oponente: "rival",
  contrario: "rival",
  opponent: "rival",
  casa_fuera: "condicion",
  "casa/fuera": "condicion",
  local_visitante: "condicion",
  is_home: "condicion",
  fecha_partido: "fecha",
  "fecha partido": "fecha",
  match_date: "fecha",
  match_time: "hora",
  campo: "pabellon",
  campo_de_juego: "pabellon",
  "campo de juego": "pabellon",
  lugar: "pabellon",
  venue: "pabellon",
  direccion_pabellon: "direccion",
  venue_address: "direccion",
  phase: "fase",
  acta: "numero_acta",
  n_acta: "numero_acta",
  numero: "numero_acta",
  cod_partido: "numero_acta",
  "cod. partido": "numero_acta",
  "cod partido": "numero_acta",
  codigo_partido: "numero_acta",
  match_number: "numero_acta",
  observaciones: "notas",
  notes: "notas",
  competition: "competicion",
  tipo_competicion: "competicion",
  ambito: "competicion",
  horario_provisional: "provisional",
  is_provisional: "provisional",
};

const HOME_VALUES = new Set(["casa", "c", "local", "l", "si", "true", "1"]);
const AWAY_VALUES = new Set(["fuera", "f", "visitante", "v", "no", "false", "0"]);
const YES_VALUES = new Set(["si", "s", "true", "1", "x", "provisional"]);
const NO_VALUES = new Set(["no", "n", "false", "0", "confirmado", "definitivo"]);
const COMPETITION_VALUES: Record<string, Competition> = {
  insular: "insular",
  autonomica: "autonomica",
  autonomico: "autonomica",
  regional: "autonomica",
  canaria: "autonomica",
  otra: "otra",
  otro: "otra",
};

export interface ParsedMatchRow {
  /** Nº de línea en el CSV (1 = cabecera), para mensajes de error. */
  line: number;
  /** Nombre (o UUID) del equipo del club tal cual aparece en el CSV. */
  team: string;
  opponent: string;
  is_home: boolean | null;
  match_date: string | null;
  match_time: string | null;
  venue: string | null;
  venue_address: string | null;
  phase: string | null;
  match_number: string | null;
  notes: string | null;
  competition: Competition | null;
  /** null = celda vacía (se aplica el valor por defecto o el ya guardado). */
  is_provisional: boolean | null;
  errors: string[];
}

export interface MatchCsvParseResult {
  rows: ParsedMatchRow[];
  /** Columnas opcionales presentes en la cabecera. */
  present: Set<OptionalMatchColumn>;
  /** Error global (fichero vacío, cabecera incompleta…). */
  fatal: string | null;
}

/** Hora del CSV (H:MM, HH:MM, HH:MM:SS, 11.00, 11h00) → "HH:MM", o null. */
export function parseMatchTime(raw: string): { value: string | null; error?: string } {
  const v = raw.trim();
  if (!v) return { value: null };
  const m = v.match(/^(\d{1,2})[:.h](\d{2})(?::\d{2})?$/i);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59)
    return { value: null, error: `Hora no válida: "${v}" (usa HH:MM)` };
  return { value: `${m[1].padStart(2, "0")}:${m[2]}` };
}

/** Clave para detectar el mismo partido sin nº de acta: equipo + fecha + rival. */
function sameMatchKey(teamKey: string, date: string, opponent: string): string {
  return `${teamKey}#${date}#${normalizeKey(opponent)}`;
}

/** Parsea el texto completo de un CSV de partidos. */
export function parseMatchesCsv(text: string): MatchCsvParseResult {
  const empty = new Set<OptionalMatchColumn>();
  const read = readCsvTable(text, HEADER_ALIASES);
  if (read.fatal !== null) return { rows: [], present: empty, fatal: read.fatal };
  const cols = read.table.columns;

  const missing = REQUIRED.filter((c) => !cols.includes(c));
  if (missing.length > 0) {
    return {
      rows: [],
      present: empty,
      fatal: `Faltan columnas obligatorias en la cabecera: ${missing.join(", ")}`,
    };
  }
  const present = new Set(OPTIONAL.filter((c) => cols.includes(c)));
  const cell = (cells: string[], col: string) => {
    const i = cols.indexOf(col);
    return i < 0 ? "" : (cells[i] ?? "").trim();
  };
  const optional = (cells: string[], col: string) => cell(cells, col) || null;

  const rows: ParsedMatchRow[] = [];
  for (const { line, cells } of read.table.rows) {
    const errors: string[] = [];

    const team = cell(cells, "equipo");
    if (!team) errors.push("Equipo vacío");
    const opponent = cell(cells, "rival");
    if (!opponent) errors.push("Rival vacío");

    const rawCond = cell(cells, "condicion");
    const condKey = normalizeKey(rawCond);
    let is_home: boolean | null = null;
    if (HOME_VALUES.has(condKey)) is_home = true;
    else if (AWAY_VALUES.has(condKey)) is_home = false;
    else
      errors.push(rawCond ? `Condición no válida: "${rawCond}" (CASA o FUERA)` : "Condición vacía");

    const rawDate = cell(cells, "fecha");
    const date = parseCsvDate(rawDate);
    if (date.error) errors.push(date.error);
    else if (!date.value) errors.push("Fecha vacía");

    const time = parseMatchTime(cell(cells, "hora"));
    if (time.error) errors.push(time.error);

    const rawCompetition = cell(cells, "competicion");
    const competition = rawCompetition
      ? (COMPETITION_VALUES[normalizeKey(rawCompetition)] ?? null)
      : null;
    if (rawCompetition && !competition)
      errors.push(`Competición no válida: "${rawCompetition}" (INSULAR, AUTONOMICA u OTRA)`);

    const rawProvisional = cell(cells, "provisional");
    const provKey = normalizeKey(rawProvisional);
    let is_provisional: boolean | null = null;
    if (YES_VALUES.has(provKey)) is_provisional = true;
    else if (NO_VALUES.has(provKey)) is_provisional = false;
    else if (rawProvisional) errors.push(`Provisional no válido: "${rawProvisional}" (SI o NO)`);

    rows.push({
      line,
      team,
      opponent,
      is_home,
      match_date: date.value,
      match_time: time.value,
      venue: optional(cells, "pabellon"),
      venue_address: optional(cells, "direccion"),
      phase: optional(cells, "fase"),
      match_number: optional(cells, "numero_acta"),
      notes: optional(cells, "notas"),
      competition,
      is_provisional,
      errors,
    });
  }

  // Repeticiones dentro del propio CSV: mismo nº de acta, o mismo partido sin él.
  const seen = new Map<string, number>();
  for (const row of rows) {
    const key = row.match_number
      ? `acta#${row.match_number}`
      : row.match_date
        ? sameMatchKey(normalizeKey(row.team), row.match_date, row.opponent)
        : null;
    if (!key) continue;
    const first = seen.get(key);
    if (first !== undefined)
      row.errors.push(`Partido repetido en el CSV (ya en la línea ${first})`);
    else seen.set(key, row.line);
  }

  return { rows, present, fatal: null };
}

export interface ImportTeam {
  id: string;
  name: string;
}

export type MatchImportPlan =
  | { kind: "insert"; teamId: string }
  | { kind: "update"; teamId: string; existingId: string }
  | { kind: "unchanged"; teamId: string; existingId: string }
  | { kind: "duplicate"; message: string }
  | { kind: "error"; message: string };

/** Campos de la fila que se comparan con el partido guardado, según la cabecera. */
function changedFields(
  row: ParsedMatchRow,
  existing: MatchRow,
  present: Set<OptionalMatchColumn>,
): boolean {
  const pairs: [unknown, unknown][] = [
    [row.opponent, existing.opponent],
    [row.is_home, existing.is_home],
    [row.match_date, existing.match_date],
  ];
  if (present.has("hora")) pairs.push([row.match_time, existing.match_time]);
  if (present.has("pabellon")) pairs.push([row.venue, existing.venue]);
  if (present.has("direccion")) pairs.push([row.venue_address, existing.venue_address]);
  if (present.has("fase")) pairs.push([row.phase, existing.phase]);
  if (present.has("notas")) pairs.push([row.notes, existing.notes]);
  if (present.has("competicion")) pairs.push([row.competition, existing.competition]);
  if (row.is_provisional !== null) pairs.push([row.is_provisional, existing.is_provisional]);
  return pairs.some(([a, b]) => (a ?? null) !== (b ?? null));
}

/**
 * Decide qué hacer con cada fila. `teams` son los equipos que el usuario puede
 * gestionar (admin: todos; coach: los suyos), de modo que un coach no puede
 * importar ni actualizar partidos de otros equipos. `existing` son todos los
 * partidos guardados.
 */
export function planMatchImport(
  rows: ParsedMatchRow[],
  teams: ImportTeam[],
  existing: MatchRow[],
  present: Set<OptionalMatchColumn>,
): MatchImportPlan[] {
  const teamsByKey = new Map<string, ImportTeam[]>();
  for (const t of teams) {
    const k = normalizeKey(t.name);
    teamsByKey.set(k, [...(teamsByKey.get(k) ?? []), t]);
  }
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const byNumber = new Map(
    existing.filter((m) => m.match_number).map((m) => [m.match_number as string, m]),
  );
  const bySameMatch = new Map(
    existing.map((m) => [sameMatchKey(m.team_id, m.match_date, m.opponent), m]),
  );

  return rows.map((row): MatchImportPlan => {
    if (row.errors.length > 0) return { kind: "error", message: row.errors[0] };

    const byId = teamById.get(row.team.trim());
    const candidates = byId ? [byId] : (teamsByKey.get(normalizeKey(row.team)) ?? []);
    if (candidates.length === 0)
      return { kind: "error", message: `Equipo no reconocido: "${row.team}"` };
    if (candidates.length > 1)
      return {
        kind: "error",
        message: `Hay varios equipos llamados "${row.team}": usa su UUID en la columna equipo`,
      };
    const teamId = candidates[0].id;
    // match_date ya está validada en el parseo (si no, la fila tendría error).
    const date = row.match_date as string;

    if (row.match_number) {
      const current = byNumber.get(row.match_number);
      if (current) {
        if (current.team_id !== teamId)
          return {
            kind: "error",
            message: `El nº de acta ${row.match_number} ya es de un partido de otro equipo`,
          };
        return changedFields(row, current, present)
          ? { kind: "update", teamId, existingId: current.id }
          : { kind: "unchanged", teamId, existingId: current.id };
      }
    }

    const same = bySameMatch.get(sameMatchKey(teamId, date, row.opponent));
    if (same && (!row.match_number || !same.match_number))
      return {
        kind: "duplicate",
        message: same.match_number
          ? `Ya existe este partido (acta ${same.match_number})`
          : "Ya existe este partido sin nº de acta: bórralo y vuelve a importar para enlazarlo",
      };

    return { kind: "insert", teamId };
  });
}

/**
 * Fila para el UPSERT por `match_number`. Todas las filas de una importación
 * llevan las mismas claves (las columnas opcionales ausentes no se envían, así
 * que al actualizar se conservan). `status` nunca se envía: los partidos nuevos
 * quedan «scheduled» y los existentes mantienen el suyo. `created_by` debe ser
 * el usuario actual por la política RLS de INSERT (al actualizar, la base de
 * datos conserva el autor original).
 *
 * `is_provisional` se envía siempre (mismas claves en todas las filas): el valor
 * del CSV si lo trae; si no, el ya guardado (`existing`, al actualizar) o, en un
 * partido nuevo, provisional cuando la competición es insular.
 */
export function toMatchPayload(
  row: ParsedMatchRow,
  teamId: string,
  present: Set<OptionalMatchColumn>,
  userId: string,
  existing?: MatchRow,
): MatchInsert {
  const payload: MatchInsert = {
    team_id: teamId,
    opponent: row.opponent,
    is_home: row.is_home ?? true,
    match_date: row.match_date as string,
    match_number: row.match_number,
    created_by: userId,
    is_provisional:
      row.is_provisional ??
      existing?.is_provisional ??
      defaultProvisional(present.has("competicion") ? row.competition : null),
  };
  if (present.has("hora")) payload.match_time = row.match_time;
  if (present.has("pabellon")) payload.venue = row.venue;
  if (present.has("direccion")) payload.venue_address = row.venue_address;
  if (present.has("fase")) payload.phase = row.phase;
  if (present.has("notas")) payload.notes = row.notes;
  if (present.has("competicion")) payload.competition = row.competition;
  return payload;
}
