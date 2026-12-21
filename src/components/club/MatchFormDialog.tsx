import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { MatchRow } from "@/lib/matches";
import { COMPETITIONS, defaultProvisional, isCompetition } from "@/lib/calendar";
import { userMessage } from "@/lib/errors";
import { notifyScheduleChanges } from "@/lib/push";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export interface FormTeam {
  id: string;
  name: string;
}

interface FormState {
  team_id: string;
  opponent: string;
  is_home: "true" | "false";
  match_date: string;
  match_time: string;
  venue: string;
  venue_address: string;
  competition: string;
  is_provisional: boolean;
  status: string;
  phase: string;
  match_number: string;
  notes: string;
}

function initialState(match: MatchRow | null): FormState {
  return {
    team_id: match?.team_id ?? "",
    opponent: match?.opponent ?? "",
    is_home: match && !match.is_home ? "false" : "true",
    match_date: match?.match_date ?? "",
    match_time: match?.match_time?.slice(0, 5) ?? "",
    venue: match?.venue ?? "",
    venue_address: match?.venue_address ?? "",
    competition: match?.competition ?? "",
    is_provisional: match?.is_provisional ?? false,
    status: match?.status ?? "scheduled",
    phase: match?.phase ?? "",
    match_number: match?.match_number ?? "",
    notes: match?.notes ?? "",
  };
}

const selectCls = "w-full rounded border border-border bg-background p-2 text-sm";

/**
 * Alta y edición de un partido (admin: cualquier equipo; coach: los suyos).
 * Al cambiar fecha, hora o pabellón de un partido existente, la base de datos
 * registra el cambio (historial) y las familias ven el aviso «Horario cambiado».
 * Montar con `key` distinta por partido para reiniciar el formulario.
 */
export function MatchFormDialog({
  open,
  onOpenChange,
  match,
  teams,
  userId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Partido a editar; `null` para crear uno nuevo. */
  match: MatchRow | null;
  /** Equipos que el usuario puede gestionar. */
  teams: FormTeam[];
  userId: string;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<FormState>(() => initialState(match));
  // En un partido nuevo, «provisional» sigue a la competición hasta que el
  // usuario lo marque o desmarque a mano.
  const [provisionalTouched, setProvisionalTouched] = useState(match !== null);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  // El equipo actual puede no estar entre los gestionables (no debería pasar:
  // la edición solo se ofrece en partidos de equipos gestionables).
  const teamOptions =
    match && !teams.some((t) => t.id === match.team_id)
      ? [...teams, { id: match.team_id, name: "Equipo actual" }]
      : teams;

  const save = async () => {
    if (!form.team_id || !form.opponent.trim() || !form.match_date) {
      toast.error("Completa equipo, rival y fecha");
      return;
    }
    const fields = {
      team_id: form.team_id,
      opponent: form.opponent.trim(),
      is_home: form.is_home === "true",
      match_date: form.match_date,
      match_time: form.match_time || null,
      venue: form.venue.trim() || null,
      venue_address: form.venue_address.trim() || null,
      competition: isCompetition(form.competition) ? form.competition : null,
      is_provisional: form.is_provisional,
      phase: form.phase.trim() || null,
      match_number: form.match_number.trim() || null,
      notes: form.notes.trim() || null,
    };
    setSaving(true);
    const { error } = match
      ? await supabase
          .from("matches")
          .update({ ...fields, status: form.status })
          .eq("id", match.id)
      : await supabase.from("matches").insert({ ...fields, created_by: userId });
    setSaving(false);
    if (error) {
      toast.error(
        userMessage(error, match ? "Error al guardar el partido" : "Error al crear el partido"),
      );
      return;
    }
    toast.success(match ? "Partido actualizado" : "Partido creado");
    onOpenChange(false);
    onSaved();
    // Cambio de fecha, hora o pabellón: aviso al móvil de familias y jugadores.
    if (
      match &&
      (fields.match_date !== match.match_date ||
        fields.match_time !== (match.match_time?.slice(0, 5) || null) ||
        fields.venue !== match.venue)
    ) {
      notifyScheduleChanges([match.id]).then((sent) => {
        if (sent > 0) toast.info(`Aviso del cambio enviado a ${sent} móvil(es)`);
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{match ? "Editar partido" : "Crear partido"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <label htmlFor="match-team_id" className="text-sm font-medium">
              Equipo
            </label>
            <select
              id="match-team_id"
              value={form.team_id}
              onChange={(e) => set("team_id", e.target.value)}
              className={selectCls}
            >
              <option value="">Selecciona un equipo</option>
              {teamOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="match-opponent" className="text-sm font-medium">
              Rival
            </label>
            <Input
              id="match-opponent"
              value={form.opponent}
              onChange={(e) => set("opponent", e.target.value)}
              placeholder="Ej: CB Gran Canaria"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="match-is_home" className="text-sm font-medium">
                Condición
              </label>
              <select
                id="match-is_home"
                value={form.is_home}
                onChange={(e) => set("is_home", e.target.value as "true" | "false")}
                className={selectCls}
              >
                <option value="true">En casa (CASA)</option>
                <option value="false">Fuera (FUERA)</option>
              </select>
            </div>
            <div>
              <label htmlFor="match-competition" className="text-sm font-medium">
                Competición
              </label>
              <select
                id="match-competition"
                value={form.competition}
                onChange={(e) => {
                  const competition = e.target.value;
                  setForm((f) => ({
                    ...f,
                    competition,
                    is_provisional: provisionalTouched
                      ? f.is_provisional
                      : defaultProvisional(competition),
                  }));
                }}
                className={selectCls}
              >
                <option value="">Sin indicar</option>
                {COMPETITIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="match-match_date" className="text-sm font-medium">
                Fecha
              </label>
              <Input
                id="match-match_date"
                type="date"
                value={form.match_date}
                onChange={(e) => set("match_date", e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="match-match_time" className="text-sm font-medium">
                Hora
              </label>
              <Input
                id="match-match_time"
                type="time"
                value={form.match_time}
                onChange={(e) => set("match_time", e.target.value)}
              />
            </div>
          </div>

          <label className="flex items-start gap-2 text-sm">
            <Checkbox
              checked={form.is_provisional}
              onCheckedChange={(v) => {
                setProvisionalTouched(true);
                set("is_provisional", v === true);
              }}
              className="mt-0.5"
            />
            <span>
              Horario provisional
              <span className="block text-xs text-muted-foreground">
                Pendiente de confirmar por la federación (habitual en competición insular).
                Desmárcalo cuando el horario sea definitivo.
              </span>
            </span>
          </label>

          {match && (
            <div>
              <label htmlFor="match-status" className="text-sm font-medium">
                Estado
              </label>
              <select
                id="match-status"
                value={form.status}
                onChange={(e) => set("status", e.target.value)}
                className={selectCls}
              >
                <option value="scheduled">Programado</option>
                <option value="played">Jugado</option>
                <option value="cancelled">Suspendido</option>
              </select>
            </div>
          )}

          <div>
            <label htmlFor="match-venue" className="text-sm font-medium">
              Pabellón
            </label>
            <Input
              id="match-venue"
              value={form.venue}
              onChange={(e) => set("venue", e.target.value)}
              placeholder="Ej: Pabellón Municipal de Maspalomas"
            />
          </div>

          <div>
            <label htmlFor="match-venue_address" className="text-sm font-medium">
              Dirección del pabellón
            </label>
            <Input
              id="match-venue_address"
              value={form.venue_address}
              onChange={(e) => set("venue_address", e.target.value)}
              placeholder="Para abrir la ruta en Google Maps"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="match-phase" className="text-sm font-medium">
                Fase (opcional)
              </label>
              <Input
                id="match-phase"
                value={form.phase}
                onChange={(e) => set("phase", e.target.value)}
                placeholder="Ej: Liga Regular · 1ª Vuelta"
              />
            </div>
            <div>
              <label htmlFor="match-match_number" className="text-sm font-medium">
                Nº de acta (opcional)
              </label>
              <Input
                id="match-match_number"
                value={form.match_number}
                onChange={(e) => set("match_number", e.target.value)}
                placeholder="Nº oficial federativo"
              />
            </div>
          </div>

          <div>
            <label htmlFor="match-notes" className="text-sm font-medium">
              Notas
            </label>
            <textarea
              id="match-notes"
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Información adicional..."
              className={selectCls}
              rows={3}
            />
          </div>

          {match && (
            <p className="text-xs text-muted-foreground">
              Si cambias la fecha, la hora o el pabellón, el cambio queda registrado y las familias
              verán el aviso «Horario cambiado» con el horario anterior.
            </p>
          )}

          <Button onClick={save} disabled={saving} className="w-full">
            {saving ? "Guardando…" : match ? "Guardar cambios" : "Crear partido"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
