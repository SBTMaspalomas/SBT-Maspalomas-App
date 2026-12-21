import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { CalendarDays, Plus, Trophy, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { useMatches } from "@/hooks/use-matches";
import { useMyTeams } from "@/hooks/use-my-teams";
import { useRecentScheduleChanges } from "@/hooks/use-schedule-changes";
import { todayLocalISO } from "@/lib/dates";
import type { MatchRow } from "@/lib/matches";
import {
  COMPETITIONS,
  DEFAULT_CALENDAR_FILTER,
  RANGE_LABELS,
  calendarPrefsKey,
  filterMatches,
  groupMatches,
  isCompetition,
  parseCalendarPrefs,
  type CalendarFilter,
  type DateRangePreset,
} from "@/lib/calendar";
import { MatchCard } from "@/components/club/MatchCard";
import { MatchFormDialog } from "@/components/club/MatchFormDialog";
import { MatchesCsvImport } from "@/components/club/MatchesCsvImport";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface TeamRow {
  id: string;
  name: string;
  category: string;
}

const selectCls = "rounded border border-border bg-background p-2 text-sm";

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary"}`}
    >
      {children}
    </button>
  );
}

const sameSet = (a: string[], b: Set<string>) => a.length === b.size && a.every((x) => b.has(x));

/**
 * «Calendarios»: todos los partidos del club con filtros por equipo(s), fechas,
 * competición y casa/fuera, agrupados por día o por equipo. Cada perfil abre
 * con «sus» equipos (familia: los de sus hijos; jugador: los suyos; entrenador:
 * los que entrena) y puede ver cualquier otro. Los filtros se recuerdan por
 * usuario y perfil. Admin (todos) y entrenador (sus equipos) crean, editan,
 * importan y eliminan partidos.
 */
export function Calendars() {
  const { user, roles, coachTeamIds, role, activeProfile, family } = useAuth();
  const isAdmin = roles.includes("admin");
  const isCoach = roles.includes("coach");
  const myTeams = useMyTeams();
  const { matches, loading, reload } = useMatches();
  const { changes, reload: reloadChanges } = useRecentScheduleChanges();

  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [filter, setFilter] = useState<CalendarFilter>(DEFAULT_CALENDAR_FILTER);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [editing, setEditing] = useState<MatchRow | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    let active = true;
    supabase
      .from("teams")
      .select("id, name, category")
      .order("name")
      .then(({ data, error }) => {
        if (error) console.error("Calendars: equipos", error);
        if (active) setTeams((data ?? []) as TeamRow[]);
      });
    return () => {
      active = false;
    };
  }, []);

  // Filtros guardados por usuario y perfil (se leen tras montar: sin SSR de localStorage).
  const profileKey =
    activeProfile?.kind === "child" ? `child-${activeProfile.childId}` : (role ?? "user");
  const prefsKey = user ? calendarPrefsKey(user.id, profileKey) : null;
  useEffect(() => {
    if (!prefsKey) return;
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(prefsKey);
    } catch {
      raw = null;
    }
    setFilter(parseCalendarPrefs(raw));
    setPrefsLoaded(true);
  }, [prefsKey]);
  useEffect(() => {
    if (!prefsKey || !prefsLoaded) return;
    try {
      window.localStorage.setItem(prefsKey, JSON.stringify(filter));
    } catch {
      // Almacenamiento no disponible (modo privado): los filtros no se recuerdan.
    }
  }, [filter, prefsKey, prefsLoaded]);

  const update = (patch: Partial<CalendarFilter>) => setFilter((f) => ({ ...f, ...patch }));

  const teamName = useCallback(
    (id: string) => teams.find((t) => t.id === id)?.name ?? "Nuestro equipo",
    [teams],
  );
  const manageableTeams = useMemo(
    () => (isAdmin ? teams : isCoach ? teams.filter((t) => coachTeamIds.includes(t.id)) : []),
    [teams, isAdmin, isCoach, coachTeamIds],
  );
  const canManage = (m: MatchRow) => isAdmin || (isCoach && coachTeamIds.includes(m.team_id));

  // Hijos de la cuenta (solo perfil adulto de familia), para filtrar por hijo
  // y mostrar quién juega cada partido.
  const children = useMemo(
    () =>
      role === "family" && activeProfile?.kind !== "child"
        ? (family?.children ?? []).map((c) => ({
            id: c.id,
            firstName: c.full_name.split(" ")[0],
            teams: myTeams.teamsByPlayer.get(c.id) ?? new Set<string>(),
          }))
        : [],
    [role, activeProfile, family, myTeams.teamsByPlayer],
  );
  const playersOf = (m: MatchRow) =>
    children.filter((c) => c.teams.has(m.team_id)).map((c) => c.firstName);

  const today = todayLocalISO();
  const visible = useMemo(
    () => filterMatches(matches, filter, { today, myTeamIds: myTeams.teamIds }),
    [matches, filter, today, myTeams.teamIds],
  );
  const groups = useMemo(
    () => groupMatches(visible, filter.groupBy, teamName),
    [visible, filter.groupBy, teamName],
  );

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("matches").delete().eq("id", id);
    if (error) {
      toast.error("Error al eliminar el partido");
      return;
    }
    toast.success("Partido eliminado");
    reload();
  };

  const openForm = (m: MatchRow | null) => {
    setEditing(m);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  };

  const hasOwnTeams = myTeams.teamIds !== null;
  const toggleTeam = (id: string) =>
    setFilter((f) => {
      const set = new Set(f.teamIds);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      return { ...f, teamScope: "custom", teamIds: [...set] };
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Calendarios</h2>
          <p className="text-sm text-muted-foreground">
            Partidos del club por equipo y fechas. Los horarios insulares pueden cambiar: los
            cambios recientes aparecen marcados.
          </p>
        </div>
        {manageableTeams.length > 0 && user && (
          <div className="flex items-center gap-2">
            <Dialog open={importOpen} onOpenChange={setImportOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Upload className="mr-2 h-4 w-4" />
                  Importar CSV
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Importar partidos desde CSV</DialogTitle>
                </DialogHeader>
                <MatchesCsvImport
                  teams={manageableTeams}
                  existing={matches}
                  userId={user.id}
                  onDone={() => {
                    setImportOpen(false);
                    reload();
                    reloadChanges();
                  }}
                />
              </DialogContent>
            </Dialog>
            <Button onClick={() => openForm(null)}>
              <Plus className="mr-2 h-4 w-4" />
              Nuevo partido
            </Button>
          </div>
        )}
      </div>

      {/* Filtros */}
      <Card className="space-y-3 p-3">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Equipos
          </div>
          <div className="flex flex-wrap gap-1.5">
            {hasOwnTeams && (
              <Chip
                active={filter.teamScope === "mine"}
                onClick={() => update({ teamScope: "mine" })}
              >
                {myTeams.label}
              </Chip>
            )}
            {children.length > 1 &&
              children.map((c) => (
                <Chip
                  key={c.id}
                  active={filter.teamScope === "custom" && sameSet(filter.teamIds, c.teams)}
                  onClick={() => update({ teamScope: "custom", teamIds: [...c.teams] })}
                >
                  {c.firstName}
                </Chip>
              ))}
            <Chip
              active={filter.teamScope === "all" || (!hasOwnTeams && filter.teamScope === "mine")}
              onClick={() => update({ teamScope: "all" })}
            >
              Todos los equipos
            </Chip>
            <Chip
              active={
                filter.teamScope === "custom" &&
                !children.some((c) => sameSet(filter.teamIds, c.teams))
              }
              onClick={() => update({ teamScope: "custom" })}
            >
              Elegir equipos…
            </Chip>
          </div>
          {filter.teamScope === "custom" && (
            <div className="flex flex-wrap gap-1.5 rounded-md border border-dashed border-border p-2">
              {teams.length === 0 && (
                <span className="text-xs text-muted-foreground">No hay equipos.</span>
              )}
              {teams.map((t) => (
                <Chip
                  key={t.id}
                  active={filter.teamIds.includes(t.id)}
                  onClick={() => toggleTeam(t.id)}
                >
                  {t.name}
                </Chip>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <label className="space-y-1 text-xs">
            <span className="font-semibold uppercase tracking-wide text-muted-foreground">
              Fechas
            </span>
            <select
              value={filter.range}
              onChange={(e) => update({ range: e.target.value as DateRangePreset })}
              className={`${selectCls} w-full`}
            >
              {(Object.keys(RANGE_LABELS) as DateRangePreset[]).map((r) => (
                <option key={r} value={r}>
                  {RANGE_LABELS[r]}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold uppercase tracking-wide text-muted-foreground">
              Competición
            </span>
            <select
              value={filter.competition}
              onChange={(e) =>
                update({
                  competition: isCompetition(e.target.value) ? e.target.value : "all",
                })
              }
              className={`${selectCls} w-full`}
            >
              <option value="all">Todas</option>
              {COMPETITIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold uppercase tracking-wide text-muted-foreground">
              Condición
            </span>
            <select
              value={filter.homeAway}
              onChange={(e) => update({ homeAway: e.target.value as CalendarFilter["homeAway"] })}
              className={`${selectCls} w-full`}
            >
              <option value="all">Casa y fuera</option>
              <option value="home">Solo en casa</option>
              <option value="away">Solo fuera</option>
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold uppercase tracking-wide text-muted-foreground">
              Ordenar por
            </span>
            <select
              value={filter.groupBy}
              onChange={(e) => update({ groupBy: e.target.value as CalendarFilter["groupBy"] })}
              className={`${selectCls} w-full`}
            >
              <option value="date">Fecha</option>
              <option value="team">Equipo</option>
            </select>
          </label>
        </div>

        {filter.range === "custom" && (
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">Desde</span>
              <Input
                type="date"
                value={filter.from}
                onChange={(e) => update({ from: e.target.value })}
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">Hasta</span>
              <Input
                type="date"
                value={filter.to}
                onChange={(e) => update({ to: e.target.value })}
              />
            </label>
          </div>
        )}
      </Card>

      {/* Listado */}
      {loading || myTeams.loading ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">Cargando…</Card>
      ) : groups.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">
          <CalendarDays className="mx-auto mb-2 h-6 w-6" />
          No hay partidos con estos filtros.
        </Card>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <section key={g.key} className="space-y-2">
              <h3 className="text-sm font-black uppercase tracking-wide text-primary">
                {g.label}
                <span className="ml-2 text-xs font-normal normal-case text-muted-foreground">
                  {g.matches.length} partido{g.matches.length === 1 ? "" : "s"}
                </span>
              </h3>
              {g.matches.map((m) => (
                <MatchCard
                  key={m.id}
                  m={m}
                  teamName={teamName(m.team_id)}
                  change={changes.get(m.id)}
                  players={playersOf(m)}
                  onEdit={canManage(m) ? () => openForm(m) : undefined}
                  onDelete={canManage(m) ? () => handleDelete(m.id) : undefined}
                />
              ))}
            </section>
          ))}
        </div>
      )}

      {visible.length > 0 && (
        <p className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
          <Trophy className="h-3 w-3" /> {visible.length} partido
          {visible.length === 1 ? "" : "s"} con estos filtros · {matches.length} en el calendario
        </p>
      )}

      {user && manageableTeams.length > 0 && (
        <MatchFormDialog
          key={formKey}
          open={formOpen}
          onOpenChange={setFormOpen}
          match={editing}
          teams={manageableTeams}
          userId={user.id}
          onSaved={() => {
            reload();
            reloadChanges();
          }}
        />
      )}
    </div>
  );
}
