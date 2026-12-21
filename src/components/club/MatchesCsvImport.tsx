import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { AlertTriangle, Download, Info, Loader2, Upload } from "lucide-react";
import { userMessage } from "@/lib/errors";
import { downloadCsvText } from "@/lib/csvExport";
import { notifyScheduleChanges } from "@/lib/push";
import type { MatchRow } from "@/lib/matches";
import {
  MATCH_CSV_TEMPLATE,
  parseMatchesCsv,
  planMatchImport,
  toMatchPayload,
  type ImportTeam,
  type MatchCsvParseResult,
  type MatchImportPlan,
} from "@/lib/matchesCsv";

const COLUMN_HELP: [string, string, string][] = [
  ["equipo", "Sí", "Nombre exacto (o UUID) de un equipo del club. Ver valores abajo."],
  ["rival", "Sí", "Equipo contrario. Ej: CB Gran Canaria"],
  ["condicion", "Sí", "CASA o FUERA (también LOCAL / VISITANTE)"],
  ["fecha", "Sí", "AAAA-MM-DD o DD/MM/AAAA. Ej: 2027-01-09"],
  ["hora", "No", "HH:MM. Ej: 11:00"],
  ["pabellon", "No", "Campo de juego. Ej: Pabellón El Tablero"],
  ["direccion", "No", "Dirección del pabellón (para abrir la ruta en Google Maps)"],
  ["fase", "No", "Fase o jornada. Ej: 2ª Fase · Serie A · Jornada 3"],
  [
    "numero_acta",
    "No",
    "Nº oficial del partido (Cod. Partido). Si ya existe, el partido se actualiza en vez de duplicarse.",
  ],
  ["notas", "No", "Información adicional"],
  ["competicion", "No", "INSULAR, AUTONOMICA u OTRA (para filtrar en Calendarios)"],
  [
    "provisional",
    "No",
    "SI o NO: horario pendiente de confirmar. Si se deja vacío, los partidos nuevos insulares quedan como provisionales y los existentes conservan su valor.",
  ],
];

/**
 * Importación de partidos desde CSV (admin y coach). Previsualiza cada fila con
 * lo que se hará (nuevo / actualizar / sin cambios / duplicado / error) y aplica
 * todo en un único UPSERT por `match_number`.
 */
export function MatchesCsvImport({
  teams,
  existing,
  userId,
  onDone,
}: {
  /** Equipos que el usuario puede gestionar (admin: todos; coach: los suyos). */
  teams: ImportTeam[];
  /** Todos los partidos guardados, para detectar actualizaciones y duplicados. */
  existing: MatchRow[];
  userId: string;
  onDone: () => void;
}) {
  const [parsed, setParsed] = useState<MatchCsvParseResult | null>(null);
  const [importing, setImporting] = useState(false);

  const plans = useMemo<MatchImportPlan[]>(
    () => (parsed ? planMatchImport(parsed.rows, teams, existing, parsed.present) : []),
    [parsed, teams, existing],
  );

  const summary = useMemo(() => {
    const count = { insert: 0, update: 0, unchanged: 0, duplicate: 0, error: 0 };
    plans.forEach((p) => count[p.kind]++);
    return count;
  }, [plans]);
  const toApply = summary.insert + summary.update;

  const teamName = (id: string) => teams.find((t) => t.id === id)?.name ?? id;

  const onFile = async (file: File) => {
    setParsed(parseMatchesCsv(await file.text()));
  };

  const runImport = async () => {
    if (!parsed || toApply === 0) return;
    const byId = new Map(existing.map((m) => [m.id, m]));
    const payloads = parsed.rows.flatMap((row, i) => {
      const plan = plans[i];
      if (plan.kind === "insert") return [toMatchPayload(row, plan.teamId, parsed.present, userId)];
      if (plan.kind === "update")
        return [
          toMatchPayload(row, plan.teamId, parsed.present, userId, byId.get(plan.existingId)),
        ];
      return [];
    });
    setImporting(true);
    try {
      const { error } = await supabase
        .from("matches")
        .upsert(payloads, { onConflict: "match_number" });
      if (error) {
        toast.error(`No se importó ningún partido. ${userMessage(error, "Revisa los datos.")}`);
        return;
      }
      const parts = [
        summary.insert > 0 && `${summary.insert} nuevo(s)`,
        summary.update > 0 && `${summary.update} actualizado(s)`,
      ].filter(Boolean);
      toast.success(`Partidos importados: ${parts.join(", ")}`);
      // Los partidos actualizados cuyo horario cambió se avisan al móvil (la
      // función solo envía los cambios registrados aún no avisados).
      const updatedIds = plans.flatMap((p) => (p.kind === "update" ? [p.existingId] : []));
      notifyScheduleChanges(updatedIds).then((sent) => {
        if (sent > 0) toast.info(`Aviso de cambios de horario enviado a ${sent} móvil(es)`);
      });
      setParsed(null);
      onDone();
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">
        <div className="flex items-center gap-2 font-medium text-primary">
          <Info className="h-4 w-4" /> Estructura del CSV
        </div>
        <p className="text-muted-foreground">
          La primera fila debe ser la cabecera. Separador: punto y coma (;) o coma (,). Si vuelves a
          importar un partido con el mismo <span className="font-mono">numero_acta</span>, se
          actualiza (útil cuando la federación cambia horarios): los cambios de fecha, hora o
          pabellón quedan registrados y las familias ven el aviso «Horario cambiado». Las columnas
          opcionales que no incluyas no se modifican en los partidos existentes.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="py-1 pr-3 font-medium">Columna</th>
                <th className="py-1 pr-3 font-medium">Obligatoria</th>
                <th className="py-1 font-medium">Descripción / ejemplo</th>
              </tr>
            </thead>
            <tbody className="align-top">
              {COLUMN_HELP.map(([col, req, desc]) => (
                <tr key={col} className="border-t border-border/50">
                  <td className="py-1 pr-3 font-mono text-foreground">{col}</td>
                  <td className="py-1 pr-3">{req}</td>
                  <td className="py-1 text-muted-foreground">{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-medium text-foreground">
            Valores posibles para la columna «equipo»
          </div>
          {teams.length === 0 ? (
            <p className="text-xs text-muted-foreground">No tienes equipos que gestionar.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {teams.map((t) => (
                <Badge key={t.id} variant="outline" className="font-mono text-[11px]">
                  {t.name}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <pre className="overflow-x-auto rounded-md border border-border bg-background p-2 text-[11px] leading-relaxed">
          {MATCH_CSV_TEMPLATE}
        </pre>
        <Button
          variant="outline"
          size="sm"
          onClick={() => downloadCsvText("plantilla_partidos.csv", MATCH_CSV_TEMPLATE)}
        >
          <Download className="mr-2 h-4 w-4" /> Descargar plantilla CSV
        </Button>
      </div>

      <label
        className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-background px-3 text-sm font-medium transition hover:bg-muted ${
          importing ? "pointer-events-none opacity-60" : ""
        }`}
      >
        <Upload className="h-4 w-4" /> Seleccionar CSV
        <input
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
            e.target.value = "";
          }}
        />
      </label>

      {parsed?.fatal && (
        <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {parsed.fatal}
        </div>
      )}

      {parsed && !parsed.fatal && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 text-xs">
            <Badge className="border-green-500/30 bg-green-500/10 text-green-600" variant="outline">
              {summary.insert} nuevos
            </Badge>
            <Badge className="border-primary/30 bg-primary/10 text-primary" variant="outline">
              {summary.update} a actualizar
            </Badge>
            <Badge variant="outline">{summary.unchanged} sin cambios</Badge>
            <Badge className="border-warning/30 bg-warning/10 text-warning" variant="outline">
              {summary.duplicate} duplicados (se omiten)
            </Badge>
            <Badge
              className="border-destructive/30 bg-destructive/10 text-destructive"
              variant="outline"
            >
              {summary.error} con errores
            </Badge>
          </div>

          <div className="max-h-72 overflow-auto rounded-md border border-border">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-surface">
                <tr className="text-left text-muted-foreground">
                  <th className="p-2 font-medium">Línea</th>
                  <th className="p-2 font-medium">Equipo</th>
                  <th className="p-2 font-medium">Rival</th>
                  <th className="p-2 font-medium">Fecha</th>
                  <th className="p-2 font-medium">Acta</th>
                  <th className="p-2 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {parsed.rows.map((r, i) => {
                  const plan = plans[i];
                  return (
                    <tr key={r.line} className="border-t border-border/50">
                      <td className="p-2 text-muted-foreground">{r.line}</td>
                      <td className="p-2">
                        {"teamId" in plan ? teamName(plan.teamId) : r.team || "—"}
                      </td>
                      <td className="p-2">
                        {r.opponent || "—"}
                        {r.is_home !== null && (
                          <span className="ml-1 text-muted-foreground">
                            ({r.is_home ? "CASA" : "FUERA"})
                          </span>
                        )}
                      </td>
                      <td className="p-2">
                        {r.match_date ?? "—"}
                        {r.match_time && ` ${r.match_time}`}
                      </td>
                      <td className="p-2">{r.match_number ?? "—"}</td>
                      <td className="p-2">
                        {plan.kind === "insert" && <span className="text-green-600">Nuevo</span>}
                        {plan.kind === "update" && <span className="text-primary">Actualizar</span>}
                        {plan.kind === "unchanged" && (
                          <span className="text-muted-foreground">Sin cambios</span>
                        )}
                        {plan.kind === "duplicate" && (
                          <span className="text-warning">{plan.message}</span>
                        )}
                        {plan.kind === "error" && (
                          <span className="text-destructive" title={r.errors.join("; ")}>
                            {plan.message}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Button disabled={importing || toApply === 0} onClick={runImport}>
            {importing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Importando…
              </>
            ) : (
              `Importar ${toApply} partido(s)`
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
