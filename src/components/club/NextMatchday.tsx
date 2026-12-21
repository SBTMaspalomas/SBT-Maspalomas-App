import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Home,
  Bus,
  ImageDown,
  MapPin,
  Share2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { useMatches } from "@/hooks/use-matches";
import { useLogoUrl } from "@/hooks/use-branding";
import { useJornadaStyle } from "@/hooks/use-jornada-style";
import { todayLocalISO } from "@/lib/dates";
import { mapsUrl, type MatchRow } from "@/lib/matches";
import { isRecentlyChanged } from "@/lib/calendar";
import { downloadBlob } from "@/lib/download";
import {
  buildJornada,
  jornadaWindow,
  longDate,
  posterFileName,
  posterRange,
  weekdayName,
  type JornadaDay,
  type JornadaPosterStyle,
  type JornadaTeam,
} from "@/lib/jornada";
import { canvasToPng, renderJornadaPoster, type PosterData } from "@/lib/jornadaPoster";
import { JornadaPosterPreview } from "@/components/club/JornadaPosterPreview";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/**
 * «Próxima jornada»: partidos de todos los equipos del club en los próximos 7
 * días (desde hoy), calculados automáticamente del calendario (`matches`).
 * Admin y entrenador pueden exportar el cartel «Partidos de la semana» en PNG.
 */
export function NextMatchday() {
  const { role } = useAuth();
  const canExport = role === "admin" || role === "coach";
  const { matches, loading } = useMatches();
  const { style } = useJornadaStyle();
  const [teams, setTeams] = useState<JornadaTeam[]>([]);
  const [weekOffset, setWeekOffset] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    let active = true;
    supabase
      .from("teams")
      .select("id, name, category")
      .order("name")
      .then(({ data, error }) => {
        if (error) console.error("NextMatchday: equipos", error);
        if (active) setTeams((data ?? []) as JornadaTeam[]);
      });
    return () => {
      active = false;
    };
  }, []);

  const today = todayLocalISO();
  const { start, end } = jornadaWindow(today, weekOffset);
  // Partidos con fecha, hora o pabellón cambiados en los últimos días.
  const changedIds = useMemo(() => {
    const now = new Date();
    return new Set(matches.filter((m) => isRecentlyChanged(m, now, today)).map((m) => m.id));
  }, [matches, today]);
  const days = useMemo(
    () =>
      buildJornada(matches, teams, {
        start,
        end,
        clubName: style.clubName,
        labelMode: "name",
        changedIds,
      }),
    [matches, teams, start, end, style.clubName, changedIds],
  );
  const total = days.reduce((n, d) => n + d.entries.length, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Próxima jornada</h2>
          <p className="text-sm text-muted-foreground">
            Partidos del club del {longDate(start)} al {longDate(end)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            disabled={weekOffset === 0}
            onClick={() => setWeekOffset((w) => Math.max(0, w - 1))}
            aria-label="Semana anterior"
            title="Semana anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setWeekOffset((w) => w + 1)}
            aria-label="Semana siguiente"
            title="Semana siguiente"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          {canExport && (
            <Button onClick={() => setExportOpen(true)} disabled={loading}>
              <ImageDown className="mr-2 h-4 w-4" />
              Exportar imagen
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">Cargando…</Card>
      ) : total === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">
          <CalendarRange className="mx-auto mb-2 h-6 w-6" />
          No hay partidos programados en estas fechas.
        </Card>
      ) : (
        days.map((day) => (
          <Card key={day.date} className="overflow-hidden">
            <div className="flex items-baseline justify-between gap-2 border-b border-border bg-surface-elevated px-4 py-2">
              <span className="font-black">{weekdayName(day.date)}</span>
              <span className="text-sm font-semibold text-muted-foreground">
                {longDate(day.date)}
              </span>
            </div>
            <ul className="divide-y divide-border">
              {day.entries.map((e) => (
                <li key={e.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-4 py-3">
                  <span className="flex w-14 shrink-0 items-center gap-1 font-bold">
                    <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                    {e.time || "--:--"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold uppercase text-primary">
                        {e.teamLabel}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${e.isHome ? "bg-success/15 text-success" : "bg-primary/15 text-primary"}`}
                      >
                        {e.isHome ? <Home className="h-3 w-3" /> : <Bus className="h-3 w-3" />}
                        {e.isHome ? "CASA" : "FUERA"}
                      </span>
                      {e.cancelled && (
                        <span className="text-[10px] font-semibold text-destructive">
                          SUSPENDIDO
                        </span>
                      )}
                      {e.scheduleChanged && !e.cancelled && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-semibold text-warning">
                          <AlertTriangle className="h-3 w-3" />
                          HORARIO CAMBIADO
                        </span>
                      )}
                    </div>
                    <div className={`font-semibold ${e.cancelled ? "line-through" : ""}`}>
                      {e.local} <span className="text-xs text-muted-foreground">-</span>{" "}
                      {e.visitante}
                    </div>
                    {e.venue && (
                      <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3 w-3" />
                        {e.venueAddress ? (
                          <a
                            className="text-primary hover:underline"
                            href={mapsUrl(e.venueAddress)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {e.venue} · abrir en Maps
                          </a>
                        ) : (
                          e.venue
                        )}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        ))
      )}

      {canExport && exportOpen && (
        <ExportDialog
          open={exportOpen}
          onOpenChange={setExportOpen}
          style={style}
          matches={matches}
          teams={teams}
          start={start}
          end={end}
          changedIds={changedIds}
        />
      )}
    </div>
  );
}

/** Diálogo de exportación del cartel (admin/coach): filtro por equipos, vista previa y descarga. */
function ExportDialog({
  open,
  onOpenChange,
  style,
  matches,
  teams,
  start,
  end,
  changedIds,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  style: JornadaPosterStyle;
  matches: MatchRow[];
  teams: JornadaTeam[];
  start: string;
  end: string;
  changedIds: Set<string>;
}) {
  const { logoUrl } = useLogoUrl();
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [includeCancelled, setIncludeCancelled] = useState(false);
  const [busy, setBusy] = useState(false);

  // Todos los partidos de la ventana con la etiqueta de equipo del estilo.
  const allDays = useMemo(
    () =>
      buildJornada(matches, teams, {
        start,
        end,
        clubName: style.clubName,
        labelMode: style.teamLabel,
        changedIds,
      }),
    [matches, teams, start, end, style.clubName, style.teamLabel, changedIds],
  );

  // Equipos con partido en la ventana (para el filtro).
  const teamsInWindow = useMemo(() => {
    const ids = new Set(allDays.flatMap((d) => d.entries.map((e) => e.teamId)));
    return teams.filter((t) => ids.has(t.id));
  }, [allDays, teams]);

  const data: PosterData = useMemo(() => {
    const days: JornadaDay[] = allDays
      .map((d) => ({
        date: d.date,
        entries: d.entries.filter(
          (e) => !excluded.has(e.teamId) && (includeCancelled || !e.cancelled),
        ),
      }))
      .filter((d) => d.entries.length > 0);
    return { days, rangeLabel: posterRange(start, end) };
  }, [allDays, excluded, includeCancelled, start, end]);

  const toggleTeam = (id: string, checked: boolean) =>
    setExcluded((prev) => {
      const next = new Set(prev);
      if (checked) next.delete(id);
      else next.add(id);
      return next;
    });

  const makeFile = async () => {
    const canvas = await renderJornadaPoster(data, style, logoUrl);
    const blob = await canvasToPng(canvas);
    return new File([blob], posterFileName(start), { type: "image/png" });
  };

  const handleDownload = async () => {
    setBusy(true);
    try {
      const file = await makeFile();
      downloadBlob(file.name, file);
      toast.success("Imagen descargada");
    } catch (err) {
      console.error("Exportar jornada", err);
      toast.error("No se pudo generar la imagen");
    } finally {
      setBusy(false);
    }
  };

  const canShareFiles =
    typeof navigator !== "undefined" && typeof navigator.canShare === "function";

  const handleShare = async () => {
    setBusy(true);
    try {
      const file = await makeFile();
      if (!navigator.canShare?.({ files: [file] })) {
        downloadBlob(file.name, file);
        toast.info("Tu dispositivo no permite compartir imágenes; se ha descargado.");
        return;
      }
      await navigator.share({ files: [file], title: style.title });
    } catch (err) {
      // Cancelar el menú de compartir no es un error.
      if ((err as DOMException)?.name !== "AbortError") {
        console.error("Compartir jornada", err);
        toast.error("No se pudo compartir la imagen");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Exportar imagen de la próxima jornada</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {teamsInWindow.length > 0 && (
            <div className="space-y-2">
              <div className="text-sm font-medium">Equipos incluidos</div>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {teamsInWindow.map((t) => (
                  <label key={t.id} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={!excluded.has(t.id)}
                      onCheckedChange={(v) => toggleTeam(t.id, v === true)}
                    />
                    {t.name}
                  </label>
                ))}
              </div>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <Checkbox
                  checked={includeCancelled}
                  onCheckedChange={(v) => setIncludeCancelled(v === true)}
                />
                Incluir partidos suspendidos
              </label>
            </div>
          )}

          <JornadaPosterPreview data={data} style={style} logoUrl={logoUrl} />

          <p className="text-xs text-muted-foreground">
            El estilo del cartel (colores, título, tipografía…) lo define el administrador en
            «Configuración».
          </p>

          <div className="flex flex-wrap gap-2">
            <Button onClick={handleDownload} disabled={busy}>
              <Download className="mr-2 h-4 w-4" />
              {busy ? "Generando…" : "Descargar PNG"}
            </Button>
            {canShareFiles && (
              <Button variant="outline" onClick={handleShare} disabled={busy}>
                <Share2 className="mr-2 h-4 w-4" />
                Compartir
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
