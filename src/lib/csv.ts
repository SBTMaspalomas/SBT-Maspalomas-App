// Lectura genérica de CSV, compartida por los importadores (jugadores, partidos).
// Cada importador define sus columnas y validaciones; aquí solo vive lo común:
// separador, comillas, BOM, cabecera con alias y fechas.

/** Normaliza una cadena para comparaciones robustas (sin acentos, minúsculas). */
export function normalizeKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/** Parte una línea CSV respetando comillas dobles y el separador indicado. */
function splitLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === sep) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

/** Convierte una fecha del CSV (ISO o DD/MM/YYYY) a ISO YYYY-MM-DD, o null. */
export function parseCsvDate(raw: string): { value: string | null; error?: string } {
  const v = raw.trim();
  if (!v) return { value: null };
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return { value: null, error: `Fecha inválida: "${v}"` };
    return { value: v };
  }
  const m = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) {
    const [, dd, mm, yyyy] = m;
    const iso = `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return { value: null, error: `Fecha inválida: "${v}"` };
    return { value: iso };
  }
  return { value: null, error: `Formato de fecha no reconocido: "${v}" (usa AAAA-MM-DD)` };
}

export interface CsvTable {
  /** Columnas canónicas de la cabecera (alias ya resueltos), en orden. */
  columns: string[];
  /** Filas de datos con su nº de línea en el fichero (1 = cabecera). */
  rows: { line: number; cells: string[] }[];
}

/**
 * Lee el texto completo de un CSV: quita el BOM, ignora líneas vacías, detecta
 * el separador (`,` o `;`) a partir de la cabecera y traduce cada nombre de
 * columna (normalizado) a su clave canónica con `aliases`.
 */
export function readCsvTable(
  text: string,
  aliases: Record<string, string>,
): { table: CsvTable; fatal: null } | { table: null; fatal: string } {
  const clean = text.replace(/^\uFEFF/, "");
  const lines = clean.split(/\r\n|\n|\r/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { table: null, fatal: "El archivo está vacío" };

  const headerLine = lines[0];
  const sep = headerLine.split(";").length > headerLine.split(",").length ? ";" : ",";
  const columns = splitLine(headerLine, sep).map((h) => {
    const key = normalizeKey(h);
    return aliases[key] ?? key;
  });
  const rows = lines.slice(1).map((l, i) => ({ line: i + 2, cells: splitLine(l, sep) }));
  return { table: { columns, rows }, fatal: null };
}
