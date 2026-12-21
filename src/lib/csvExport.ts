// Exportación a CSV compatible con Excel en español (separador «;» y BOM UTF-8
// para que los acentos se vean bien al abrirlo con doble clic).

function cell(value: unknown): string {
  const s = value == null ? "" : String(value);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Convierte filas en texto CSV. */
export function toCsv(headers: string[], rows: unknown[][]): string {
  return [headers, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
}

/** Descarga un CSV en el navegador. */
export function downloadCsv(fileName: string, headers: string[], rows: unknown[][]) {
  downloadCsvText(fileName, toCsv(headers, rows));
}

/** Descarga un texto CSV ya formado (p. ej. una plantilla), con BOM UTF-8. */
export function downloadCsvText(fileName: string, text: string) {
  const blob = new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
