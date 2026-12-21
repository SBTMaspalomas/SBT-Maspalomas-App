import { useEffect, useState } from "react";
import { AlertTriangle, Bus, Clock, History, Home, MapPin, Pencil, Trash2 } from "lucide-react";
import { localVisitante, mapsUrl, type MatchRow } from "@/lib/matches";
import { competitionLabel, isRecentlyChanged, scheduleSummary } from "@/lib/calendar";
import { todayLocalISO } from "@/lib/dates";
import { fetchMatchScheduleHistory, type ScheduleChangeRow } from "@/hooks/use-schedule-changes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Props {
  m: MatchRow;
  /** Nombre del equipo del club en este partido. */
  teamName: string;
  /** Destaca la tarjeta como «Próximo partido». */
  highlight?: boolean;
  /** Último cambio de horario reciente (para mostrar «antes: …»). */
  change?: ScheduleChangeRow;
  /** Nombres de los hijos/jugadores del perfil que juegan este partido. */
  players?: string[];
  onEdit?: () => void;
  onDelete?: () => void;
}

const STATUS_LABEL: Record<string, string> = { played: "JUGADO", cancelled: "SUSPENDIDO" };

/**
 * Tarjeta de un partido: enfrentamiento Local – Visitante, fecha, hora y
 * pabellón (con enlace a Maps), competición, horario provisional, aviso de
 * cambio reciente con el horario anterior e historial de cambios.
 */
export function MatchCard({ m, teamName, highlight, change, players, onEdit, onDelete }: Props) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { local, visitante } = localVisitante(m, teamName);
  const changed = isRecentlyChanged(m, new Date(), todayLocalISO());
  const competition = competitionLabel(m.competition);
  const cancelled = m.status === "cancelled";

  return (
    <div
      className={`rounded-lg border p-3 ${highlight ? "border-primary/40 bg-primary/5" : "border-border bg-surface"} ${cancelled ? "opacity-70" : ""}`}
    >
      {highlight && (
        <div className="text-xs uppercase tracking-wide text-primary">Próximo partido</div>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${m.is_home ? "bg-success/15 text-success" : "bg-primary/15 text-primary"}`}
            >
              {m.is_home ? <Home className="h-3 w-3" /> : <Bus className="h-3 w-3" />}
              {m.is_home ? "CASA" : "FUERA"}
            </span>
            {competition && (
              <Badge variant="outline" className="text-[10px]">
                {competition}
              </Badge>
            )}
            {m.is_provisional && !cancelled && (
              <Badge variant="outline" className="border-warning/50 text-[10px] text-warning">
                Horario provisional
              </Badge>
            )}
            {STATUS_LABEL[m.status] && (
              <Badge variant="secondary" className="text-[10px]">
                {STATUS_LABEL[m.status]}
              </Badge>
            )}
            {m.phase && (
              <Badge variant="secondary" className="text-[10px]">
                {m.phase}
              </Badge>
            )}
            {m.match_number && (
              <span className="text-[10px] text-muted-foreground">Acta {m.match_number}</span>
            )}
          </div>

          <div className={`truncate ${highlight ? "text-lg font-black" : "font-bold"}`}>
            {local} <span className="text-xs font-normal text-muted-foreground">vs</span>{" "}
            {visitante}
          </div>

          {players && players.length > 0 && (
            <div className="text-xs text-primary">Juega: {players.join(", ")}</div>
          )}

          <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            {new Date(`${m.match_date}T00:00:00`).toLocaleDateString("es-ES", {
              weekday: "long",
              day: "2-digit",
              month: "short",
            })}
            {m.match_time ? ` · ${m.match_time.slice(0, 5)}` : " · hora por confirmar"}
          </div>
          {m.venue_address ? (
            <a
              className="mt-0.5 inline-flex items-center gap-1 text-xs text-primary hover:underline"
              href={mapsUrl(m.venue_address)}
              target="_blank"
              rel="noreferrer"
            >
              <MapPin className="h-3 w-3" /> {m.venue ?? "Ver ubicación"} · abrir en Maps
            </a>
          ) : m.venue ? (
            <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3 w-3" /> {m.venue}
            </div>
          ) : null}

          {changed && (
            <div className="mt-2 flex items-start gap-1.5 rounded-md border border-warning/40 bg-warning/10 px-2 py-1 text-xs">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
              <span>
                <span className="font-semibold">Horario cambiado</span>
                {change && (
                  <span className="text-muted-foreground">
                    {" "}
                    · antes: {scheduleSummary(change.old_date, change.old_time, change.old_venue)}
                  </span>
                )}
              </span>
            </div>
          )}

          {m.notes && <p className="mt-1 text-xs italic text-muted-foreground">{m.notes}</p>}

          {m.schedule_changed_at && (
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground hover:underline"
            >
              <History className="h-3 w-3" /> Ver cambios de horario
            </button>
          )}
        </div>

        {(onEdit || onDelete) && (
          <div className="flex shrink-0 flex-col gap-1.5">
            {onEdit && (
              <Button
                variant="outline"
                size="sm"
                onClick={onEdit}
                aria-label="Editar partido"
                title="Editar partido"
              >
                <Pencil className="h-4 w-4" />
              </Button>
            )}
            {onDelete && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmDelete(true)}
                className="text-destructive hover:bg-destructive/10"
                aria-label="Eliminar partido"
                title="Eliminar partido"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}
      </div>

      {historyOpen && (
        <ScheduleHistoryDialog
          matchId={m.id}
          title={`${local} vs ${visitante}`}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      {onDelete && (
        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Eliminar este partido?</AlertDialogTitle>
              <AlertDialogDescription>
                {local} vs {visitante}. Si solo ha cambiado el horario, edítalo en lugar de
                borrarlo: así las familias ven el aviso del cambio.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={onDelete}>Eliminar</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}

/** Historial de cambios de fecha, hora y pabellón de un partido. */
function ScheduleHistoryDialog({
  matchId,
  title,
  onClose,
}: {
  matchId: string;
  title: string;
  onClose: () => void;
}) {
  const [rows, setRows] = useState<ScheduleChangeRow[] | null>(null);
  useEffect(() => {
    let active = true;
    fetchMatchScheduleHistory(matchId).then((r) => {
      if (active) setRows(r);
    });
    return () => {
      active = false;
    };
  }, [matchId]);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cambios de horario</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{title}</p>
        {rows === null ? (
          <p className="text-sm text-muted-foreground">Cargando…</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay cambios registrados.</p>
        ) : (
          <ol className="space-y-2">
            {rows.map((c) => (
              <li key={c.id} className="rounded-md border border-border p-2 text-xs">
                <div className="text-muted-foreground">
                  {new Date(c.changed_at).toLocaleString("es-ES", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
                <div>
                  <span className="text-muted-foreground">Antes: </span>
                  <span className="line-through">
                    {scheduleSummary(c.old_date, c.old_time, c.old_venue)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Ahora: </span>
                  <span className="font-semibold">
                    {scheduleSummary(c.new_date, c.new_time, c.new_venue)}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  );
}
