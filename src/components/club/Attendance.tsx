import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { todayLocalISO } from "@/lib/dates";
import { userMessage } from "@/lib/errors";

type AttendanceStatus = "present" | "late" | "absent";
type AbsenceReason = "justified" | "unjustified";
interface DayEntry {
  status?: AttendanceStatus;
  absentReason?: AbsenceReason;
}
type AttendanceMap = Record<string, Record<string, DayEntry>>; // playerId -> date -> entry

interface TeamRow {
  id: string;
  name: string;
  category: string;
}
interface PlayerRow {
  id: string;
  full_name: string;
  team_id: string | null;
}

// Traducción entre el estado de UI (status + absentReason) y la fila de la
// tabla `attendance` de Supabase.
type AttendanceRow = {
  player_id: string;
  date: string;
  status: AttendanceStatus;
  absent_reason: AbsenceReason | null;
};

export function Attendance() {
  const { user, roles, coachTeamIds } = useAuth();
  const isAdmin = roles.includes("admin");
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [playerTeams, setPlayerTeams] = useState<{ player_id: string; team_id: string }[]>([]);
  const [teamId, setTeamId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attendance, setAttendance] = useState<AttendanceMap>({});
  const [saving, setSaving] = useState(false);

  const today = todayLocalISO();
  const [date, setDate] = useState(today);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      setLoading(true);
      setLoadError(null);

      // El administrador ve todos los equipos; el entrenador, solo los suyos
      // (coach_teams, ya cargado en el contexto de sesión).
      const [teamsResult, playersResult, ptResult] = await Promise.all([
        supabase.from("teams").select("id, name, category").order("name"),
        supabase.from("players").select("id, full_name, team_id").order("full_name"),
        supabase.from("player_teams").select("player_id, team_id"),
      ]);

      if (!active) return;

      const loadErr = teamsResult.error ?? playersResult.error ?? ptResult.error;
      if (loadErr) {
        setTeams([]);
        setPlayers([]);
        setPlayerTeams([]);
        setTeamId("");
        setLoadError(userMessage(loadErr, "No se pudieron cargar los equipos y jugadores."));
        setLoading(false);
        return;
      }

      const allTeams = (teamsResult.data ?? []) as TeamRow[];
      const mine = new Set(coachTeamIds);
      const ts = isAdmin ? allTeams : allTeams.filter((team) => mine.has(team.id));

      setTeams(ts);
      setPlayers((playersResult.data ?? []) as PlayerRow[]);
      setPlayerTeams(ptResult.data ?? []);
      setTeamId((prev) => (prev && ts.find((t) => t.id === prev) ? prev : (ts[0]?.id ?? "")));
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [user, isAdmin, coachTeamIds]);

  const selectedTeam = useMemo(
    () => teams.find((team) => team.id === teamId) ?? null,
    [teams, teamId],
  );

  // Jugadores del equipo: equipo principal (players.team_id) o equipos
  // adicionales (player_teams).
  const teamPlayers = useMemo(() => {
    if (!selectedTeam) return [];
    const extra = new Set(
      playerTeams.filter((pt) => pt.team_id === selectedTeam.id).map((pt) => pt.player_id),
    );
    return players.filter((p) => p.team_id === selectedTeam.id || extra.has(p.id));
  }, [players, playerTeams, selectedTeam]);

  // Cargar el histórico de asistencia del equipo seleccionado desde Supabase.
  // Se carga todo el histórico del equipo (volumen modesto) para conservar el
  // comportamiento previo: editar fechas pasadas y calcular el resumen mensual.
  useEffect(() => {
    if (!teamId) {
      setAttendance({});
      return;
    }
    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("attendance")
        .select("player_id, date, status, absent_reason")
        .eq("team_id", teamId);
      if (!active) return;
      if (error) {
        toast.error(userMessage(error, "No se pudo cargar el histórico de asistencia"));
        setAttendance({});
        return;
      }
      const map: AttendanceMap = {};
      ((data ?? []) as AttendanceRow[]).forEach((r) => {
        const forPlayer = map[r.player_id] ?? (map[r.player_id] = {});
        forPlayer[r.date] = {
          status: r.status,
          absentReason: r.status === "absent" ? (r.absent_reason ?? "unjustified") : undefined,
        };
      });
      setAttendance(map);
    })();
    return () => {
      active = false;
    };
  }, [teamId]);

  // Persiste una marca (upsert por player_id+team_id+date) con actualización
  // optimista del estado local y reversión si Supabase falla.
  const updateEntry = async (playerId: string, patch: Partial<DayEntry>) => {
    if (!user || !teamId) return;
    const prevEntry = attendance[playerId]?.[date] ?? {};
    const merged: DayEntry = { ...prevEntry, ...patch };
    if (!merged.status) return;
    const absentReason: AbsenceReason | undefined =
      merged.status === "absent" ? (merged.absentReason ?? "unjustified") : undefined;
    const nextEntry: DayEntry = { status: merged.status, absentReason };

    setAttendance((prev) => ({
      ...prev,
      [playerId]: { ...(prev[playerId] ?? {}), [date]: nextEntry },
    }));

    setSaving(true);
    const { error } = await supabase.from("attendance").upsert(
      {
        player_id: playerId,
        team_id: teamId,
        date,
        status: merged.status,
        absent_reason: absentReason ?? null,
        recorded_by: user.id,
      },
      { onConflict: "player_id,team_id,date" },
    );
    setSaving(false);

    if (error) {
      toast.error(userMessage(error, "No se pudo guardar la asistencia"));
      setAttendance((prev) => ({
        ...prev,
        [playerId]: { ...(prev[playerId] ?? {}), [date]: prevEntry as DayEntry },
      }));
    }
  };

  const setStatus = (playerId: string, status: AttendanceStatus) => {
    updateEntry(playerId, {
      status,
      absentReason:
        status === "absent"
          ? (attendance[playerId]?.[date]?.absentReason ?? "unjustified")
          : undefined,
    });
  };
  const setReason = (playerId: string, reason: AbsenceReason) =>
    updateEntry(playerId, { status: "absent", absentReason: reason });

  const monthlyLateStats = useMemo(() => {
    const monthPrefix = todayLocalISO().slice(0, 7);
    return teamPlayers
      .map((p) => {
        const entries = Object.entries(attendance[p.id] ?? {}).filter(([d]) =>
          d.startsWith(monthPrefix),
        );
        const lateCount = entries.filter(([, v]) => v?.status === "late").length;
        const presentCount = entries.filter(([, v]) => v?.status === "present").length;
        const absentCount = entries.filter(([, v]) => v?.status === "absent").length;
        return { id: p.id, name: p.full_name, lateCount, presentCount, absentCount };
      })
      .sort((a, b) => b.lateCount - a.lateCount || a.name.localeCompare(b.name));
  }, [teamPlayers, attendance]);

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-muted-foreground">Cargando…</CardContent>
      </Card>
    );
  }

  if (loadError) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-destructive">{loadError}</CardContent>
      </Card>
    );
  }

  if (teams.length === 0) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-muted-foreground">
          No tienes equipos asignados.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="border-border/60 shadow-sm">
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <CardTitle className="text-xl">Control de asistencia</CardTitle>
              {saving && <span className="text-xs text-muted-foreground">Guardando…</span>}
            </div>
            <Select value={teamId} onValueChange={setTeamId}>
              <SelectTrigger className="w-full sm:w-56">
                <SelectValue placeholder="Selecciona equipo" />
              </SelectTrigger>
              <SelectContent>
                {teams.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Fecha seleccionada
              </p>
              <input
                type="date"
                value={date}
                max={today}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 h-10 rounded-md border border-border bg-background px-3 text-sm outline-none ring-offset-background transition focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            {date !== today && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-300">
                Editando una fecha anterior
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent>
          <div className="space-y-3">
            {teamPlayers.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No hay jugadores en este equipo.
              </div>
            ) : (
              teamPlayers.map((player) => {
                const day = attendance[player.id]?.[date] ?? {};
                const status = day.status ?? null;
                const absentReason = day.absentReason ?? "unjustified";
                return (
                  <div
                    key={player.id}
                    className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm"
                  >
                    <div className="mb-3 text-sm font-semibold text-foreground">
                      {player.full_name}
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <button
                        type="button"
                        onClick={() => setStatus(player.id, "present")}
                        className={[
                          "flex h-14 items-center justify-center rounded-xl border text-sm font-semibold transition",
                          status === "present"
                            ? "border-emerald-700 bg-emerald-600 text-white shadow-sm"
                            : "border-emerald-500/40 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20",
                        ].join(" ")}
                      >
                        Asiste
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatus(player.id, "late")}
                        className={[
                          "flex h-14 items-center justify-center rounded-xl border text-sm font-semibold transition",
                          status === "late"
                            ? "border-amber-700 bg-amber-500 text-white shadow-sm"
                            : "border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20",
                        ].join(" ")}
                      >
                        <span className="mr-2 text-base">⏱️</span>Retraso
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatus(player.id, "absent")}
                        className={[
                          "flex h-14 items-center justify-center rounded-xl border text-sm font-semibold transition",
                          status === "absent"
                            ? "border-red-700 bg-red-600 text-white shadow-sm"
                            : "border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20",
                        ].join(" ")}
                      >
                        Falta
                      </button>
                    </div>

                    {status === "absent" && (
                      <div className="mt-3 rounded-xl border border-border/60 bg-muted/30 p-3">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Motivo de la falta
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setReason(player.id, "justified")}
                            className={[
                              "rounded-lg border px-3 py-2 text-sm font-medium transition",
                              absentReason === "justified"
                                ? "border-sky-700 bg-sky-600 text-white"
                                : "border-border bg-background text-foreground hover:bg-muted",
                            ].join(" ")}
                          >
                            Justificada
                          </button>
                          <button
                            type="button"
                            onClick={() => setReason(player.id, "unjustified")}
                            className={[
                              "rounded-lg border px-3 py-2 text-sm font-medium transition",
                              absentReason === "unjustified"
                                ? "border-slate-800 bg-slate-700 text-white"
                                : "border-border bg-background text-foreground hover:bg-muted",
                            ].join(" ")}
                          >
                            Injustificada
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {monthlyLateStats.length > 0 && (
            <div className="mt-6 rounded-xl border border-border/60 bg-muted/20 p-4">
              <h3 className="mb-3 text-sm font-semibold text-foreground">Retrasos del mes</h3>
              <ul className="space-y-1 text-sm">
                {monthlyLateStats.map((s) => (
                  <li key={s.id} className="flex justify-between">
                    <span>{s.name}</span>
                    <span className="text-muted-foreground">
                      {s.lateCount} retrasos · {s.presentCount} presentes · {s.absentCount} ausentes
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
