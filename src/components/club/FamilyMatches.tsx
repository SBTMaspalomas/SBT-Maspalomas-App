import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CalendarDays } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { useMatches } from "@/hooks/use-matches";
import { useMyTeams } from "@/hooks/use-my-teams";
import { useRecentScheduleChanges } from "@/hooks/use-schedule-changes";
import { todayLocalISO } from "@/lib/dates";
import { isRecentlyChanged, scheduleSummary } from "@/lib/calendar";
import type { MatchRow } from "@/lib/matches";
import { MatchCard } from "@/components/club/MatchCard";
import { Button } from "@/components/ui/button";

/** Próximos partidos que se muestran en el Inicio (el resto, en «Calendarios»). */
const NEXT_LIMIT = 5;

/**
 * Inicio del adulto de familia: avisos de cambios de horario recientes y
 * próximos partidos de sus hijos (todos sus equipos), con quién juega cada uno.
 */
export function FamilyMatches({ onOpenCalendar }: { onOpenCalendar: () => void }) {
  const { family } = useAuth();
  const myTeams = useMyTeams();
  const { matches, loading } = useMatches(myTeams.teamIds ?? []);
  const { changes } = useRecentScheduleChanges();
  const [teamNames, setTeamNames] = useState<Map<string, string>>(new Map());

  const teamKey = (myTeams.teamIds ?? []).join(",");
  useEffect(() => {
    if (!teamKey) return;
    let active = true;
    supabase
      .from("teams")
      .select("id, name")
      .in("id", teamKey.split(","))
      .then(({ data, error }) => {
        if (error) console.error("FamilyMatches: equipos", error);
        if (active) setTeamNames(new Map((data ?? []).map((t) => [t.id, t.name])));
      });
    return () => {
      active = false;
    };
  }, [teamKey]);

  const children = useMemo(
    () =>
      (family?.children ?? []).map((c) => ({
        firstName: c.full_name.split(" ")[0],
        teams: myTeams.teamsByPlayer.get(c.id) ?? new Set<string>(),
      })),
    [family, myTeams.teamsByPlayer],
  );
  const playersOf = useCallback(
    (m: MatchRow) => children.filter((c) => c.teams.has(m.team_id)).map((c) => c.firstName),
    [children],
  );
  const teamName = (id: string) => teamNames.get(id) ?? "Nuestro equipo";

  const today = todayLocalISO();
  const upcoming = useMemo(
    () => matches.filter((m) => m.match_date >= today && m.status !== "played"),
    [matches, today],
  );
  const changed = useMemo(() => {
    const now = new Date();
    return upcoming.filter((m) => isRecentlyChanged(m, now, today));
  }, [upcoming, today]);

  if (children.length === 0) return null;

  return (
    <div className="space-y-3">
      {changed.length > 0 && (
        <div className="rounded-xl border border-warning/40 bg-warning/10 p-4">
          <div className="mb-2 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-warning" />
            <h3 className="text-sm font-black uppercase tracking-wide">Cambios de horario</h3>
          </div>
          <ul className="space-y-1.5 text-sm">
            {changed.map((m) => {
              const c = changes.get(m.id);
              return (
                <li key={m.id}>
                  <span className="font-semibold">{playersOf(m).join(", ")}</span>
                  <span className="text-muted-foreground"> · vs {m.opponent}: </span>
                  <span className="font-semibold">
                    {scheduleSummary(m.match_date, m.match_time, m.venue)}
                  </span>
                  {c && (
                    <span className="text-xs text-muted-foreground">
                      {" "}
                      (antes: {scheduleSummary(c.old_date, c.old_time, c.old_venue)})
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-border bg-surface p-4">
        <div className="mb-3 flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-black uppercase tracking-wide">
            Próximos partidos de tus hijos
          </h3>
        </div>
        {loading || myTeams.loading ? (
          <p className="text-sm text-muted-foreground">Cargando…</p>
        ) : upcoming.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay partidos programados.</p>
        ) : (
          <div className="space-y-2">
            {upcoming.slice(0, NEXT_LIMIT).map((m) => (
              <MatchCard
                key={m.id}
                m={m}
                teamName={teamName(m.team_id)}
                change={changes.get(m.id)}
                players={playersOf(m)}
              />
            ))}
          </div>
        )}
        <Button variant="outline" size="sm" className="mt-3 w-full" onClick={onOpenCalendar}>
          Ver todos en Calendarios
        </Button>
      </div>
    </div>
  );
}
