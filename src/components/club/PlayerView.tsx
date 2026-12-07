import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { useMatches } from "@/hooks/use-matches";
import { localVisitante, mapsUrl, type MatchRow } from "@/lib/matches";
import { todayLocalISO } from "@/lib/dates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Calendar, Newspaper, MapPin, Clock, Pin } from "lucide-react";

interface AnnouncementRow {
  id: string;
  title: string;
  body: string | null;
  pinned: boolean;
  created_at: string;
}

interface TeamInfo {
  id: string;
  name: string;
  category: string;
}

interface Props {
  /** Hijo seleccionado en una cuenta familiar. Sin él se usa la ficha propia (senior). */
  childId?: string;
}

/** Nombre del equipo del club en un partido concreto (el jugador puede estar en varios). */
function ownTeamName(m: MatchRow, teams: TeamInfo[]): string {
  return teams.find((t) => t.id === m.team_id)?.name ?? "SBT Maspalomas";
}

function MatchCard({ m, teams, highlight }: { m: MatchRow; teams: TeamInfo[]; highlight?: boolean }) {
  const { local, visitante } = localVisitante(m, ownTeamName(m, teams));
  return (
    <div
      className={`rounded-lg border p-3 ${highlight ? "border-primary/40 bg-primary/5" : "border-border bg-surface"}`}
    >
      {highlight && (
        <div className="text-xs uppercase tracking-wide text-primary">Próximo partido</div>
      )}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className={`truncate ${highlight ? "text-lg font-black" : "font-semibold"}`}>
            {local} <span className="text-sm text-muted-foreground">vs</span> {visitante}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            {new Date(`${m.match_date}T00:00:00`).toLocaleDateString("es-ES", {
              weekday: "long",
              day: "2-digit",
              month: "short",
            })}
            {m.match_time ? ` · ${m.match_time.slice(0, 5)}` : ""}
            {m.status === "cancelled" && " · SUSPENDIDO"}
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
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${m.is_home ? "bg-success/15 text-success" : "bg-primary/15 text-primary"}`}
        >
          {m.is_home ? "EN CASA" : "FUERA"}
        </span>
      </div>
    </div>
  );
}

/**
 * Vista del jugador: próximo partido, calendario de sus equipos y últimos
 * anuncios del club. (La clasificación, galería y estadísticas se retiraron
 * porque no tenían fuente de datos; ver GUIA_DECISIONES.md, decisión P8.)
 */
export function PlayerView({ childId }: Props = {}) {
  const auth = useAuth();
  const [loading, setLoading] = useState(true);
  const [teams, setTeams] = useState<TeamInfo[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRow[]>([]);
  const teamIds = useMemo(() => teams.map((t) => t.id), [teams]);
  const { matches } = useMatches(teamIds);

  const child = useMemo(() => {
    if (!childId || !auth.family) return null;
    return auth.family.children.find((c) => c.id === childId) ?? null;
  }, [childId, auth.family]);

  const playerId = child?.id ?? auth.selfPlayerId ?? null;

  // Equipos del jugador: equipo principal + equipos adicionales (player_teams).
  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      if (!playerId) {
        setTeams([]);
        setLoading(false);
        return;
      }
      const [{ data: player }, { data: extra }] = await Promise.all([
        supabase.from("players").select("team_id").eq("id", playerId).maybeSingle(),
        supabase.from("player_teams").select("team_id").eq("player_id", playerId),
      ]);
      const ids = Array.from(
        new Set(
          [player?.team_id, ...(extra ?? []).map((r) => r.team_id)].filter(
            (x): x is string => !!x,
          ),
        ),
      );
      const { data: teamRows } = ids.length
        ? await supabase.from("teams").select("id, name, category").in("id", ids)
        : { data: [] as TeamInfo[] };
      if (!active) return;
      setTeams((teamRows ?? []) as TeamInfo[]);
      setLoading(false);
    };
    load();
    return () => {
      active = false;
    };
  }, [playerId]);

  useEffect(() => {
    supabase
      .from("announcements")
      .select("id, title, body, pinned, created_at")
      .order("pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(10)
      .then(({ data }) => setAnnouncements((data ?? []) as AnnouncementRow[]));
  }, []);

  const today = todayLocalISO();
  const next = matches.find((m) => m.status === "scheduled" && m.match_date >= today);
  const teamLabel =
    teams.length > 0
      ? teams.map((t) => `${t.name} (${t.category})`).join(" · ")
      : "Sin equipo asignado";
  const displayName = child?.full_name ?? auth.fullName ?? "Jugador/a";

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-gradient-to-br from-surface to-surface-elevated p-5">
        <div className="text-xs uppercase tracking-widest text-primary">Perfil jugador/a</div>
        <h1 className="mt-1 text-2xl font-black">{displayName}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {loading ? (
            "Cargando…"
          ) : (
            <>
              Equipo: <span className="font-semibold text-foreground">{teamLabel}</span>
            </>
          )}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Mi equipo</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="jornada">
            <TabsList className="flex w-full flex-wrap">
              <TabsTrigger value="jornada" className="flex-1">
                <Calendar className="mr-1 h-3.5 w-3.5" />
                Jornada
              </TabsTrigger>
              <TabsTrigger value="calendario" className="flex-1">
                Calendario
              </TabsTrigger>
              <TabsTrigger value="tablon" className="flex-1">
                <Newspaper className="mr-1 h-3.5 w-3.5" />
                Tablón
              </TabsTrigger>
            </TabsList>

            <TabsContent value="jornada" className="mt-4">
              {next ? (
                <MatchCard m={next} teams={teams} highlight />
              ) : (
                <p className="text-sm text-muted-foreground">No hay próximo partido programado.</p>
              )}
            </TabsContent>

            <TabsContent value="calendario" className="mt-4 space-y-2">
              {matches.length === 0 && (
                <p className="text-sm text-muted-foreground">Sin partidos en el calendario.</p>
              )}
              {matches.map((m) => (
                <MatchCard key={m.id} m={m} teams={teams} />
              ))}
            </TabsContent>

            <TabsContent value="tablon" className="mt-4 space-y-2">
              {announcements.length === 0 && (
                <p className="text-sm text-muted-foreground">No hay anuncios.</p>
              )}
              {announcements.map((a) => (
                <div key={a.id} className="rounded-lg border border-border bg-surface p-3">
                  <div className="flex items-center gap-1.5 font-semibold">
                    {a.pinned && <Pin className="h-3.5 w-3.5 text-primary" />}
                    {a.title}
                  </div>
                  {a.body && (
                    <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                      {a.body}
                    </p>
                  )}
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    {new Date(a.created_at).toLocaleDateString("es-ES")}
                  </div>
                </div>
              ))}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
