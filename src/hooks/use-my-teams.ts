import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";

/**
 * Equipos de cada jugador: equipo principal (`players.team_id`) + equipos
 * adicionales (`player_teams`). Devuelve un mapa jugador → equipos.
 */
export async function loadPlayerTeams(playerIds: string[]): Promise<Map<string, Set<string>>> {
  const byPlayer = new Map<string, Set<string>>(playerIds.map((id) => [id, new Set<string>()]));
  if (playerIds.length === 0) return byPlayer;
  const [players, extra] = await Promise.all([
    supabase.from("players").select("id, team_id").in("id", playerIds),
    supabase.from("player_teams").select("player_id, team_id").in("player_id", playerIds),
  ]);
  if (players.error) console.error("loadPlayerTeams: players", players.error);
  if (extra.error) console.error("loadPlayerTeams: player_teams", extra.error);
  (players.data ?? []).forEach((p) => {
    if (p.team_id) byPlayer.get(p.id)?.add(p.team_id);
  });
  (extra.data ?? []).forEach((r) => byPlayer.get(r.player_id)?.add(r.team_id));
  return byPlayer;
}

export interface MyTeams {
  /**
   * Equipos «propios» del perfil activo: los de los hijos (adulto de familia),
   * los del hijo elegido, los del propio jugador (senior) o los que entrena
   * (coach). `null` = sin equipos propios (admin, staff): se ven todos.
   */
  teamIds: string[] | null;
  /** Jugadores del perfil (hijos o ficha propia) → sus equipos. */
  teamsByPlayer: Map<string, Set<string>>;
  /** Texto del filtro «mis equipos» según el perfil. */
  label: string;
  loading: boolean;
}

/** Equipos propios del perfil activo, para filtrar calendarios y avisos. */
export function useMyTeams(): MyTeams {
  const { role, activeProfile, family, selfPlayerId, coachTeamIds } = useAuth();

  // Jugadores cuyos partidos interesan a este perfil.
  const playerIds = useMemo<string[] | null>(() => {
    if (role === "family") {
      if (activeProfile?.kind === "child") return [activeProfile.childId];
      return (family?.children ?? []).map((c) => c.id);
    }
    if (role === "senior") return selfPlayerId ? [selfPlayerId] : [];
    return null;
  }, [role, activeProfile, family, selfPlayerId]);
  const playerKey = playerIds ? playerIds.join(",") : null;

  const [teamsByPlayer, setTeamsByPlayer] = useState<Map<string, Set<string>>>(new Map());
  const [loading, setLoading] = useState(playerKey !== null);

  useEffect(() => {
    if (playerKey === null) {
      setTeamsByPlayer(new Map());
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    loadPlayerTeams(playerKey ? playerKey.split(",") : []).then((map) => {
      if (!active) return;
      setTeamsByPlayer(map);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [playerKey]);

  return useMemo<MyTeams>(() => {
    if (role === "coach") {
      return { teamIds: coachTeamIds, teamsByPlayer, label: "Mis equipos", loading: false };
    }
    if (playerKey === null) {
      return { teamIds: null, teamsByPlayer, label: "Todos", loading: false };
    }
    const ids = new Set<string>();
    teamsByPlayer.forEach((set) => set.forEach((t) => ids.add(t)));
    const isFamilyAdult = role === "family" && activeProfile?.kind !== "child";
    return {
      teamIds: [...ids],
      teamsByPlayer,
      label: isFamilyAdult ? "Mis hijos" : "Mis equipos",
      loading,
    };
  }, [role, coachTeamIds, playerKey, teamsByPlayer, activeProfile, loading]);
}
