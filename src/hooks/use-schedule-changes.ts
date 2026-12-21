import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { RECENT_CHANGE_DAYS } from "@/lib/calendar";

/** Fila de `match_schedule_changes` (la escribe solo el trigger de la BD). */
export type ScheduleChangeRow = Database["public"]["Tables"]["match_schedule_changes"]["Row"];

/**
 * Último cambio de horario de cada partido en los últimos `RECENT_CHANGE_DAYS`
 * días (mapa partido → cambio más reciente), para el aviso «Horario cambiado ·
 * antes: …». Expone `reload` para refrescar tras editar un partido.
 */
export function useRecentScheduleChanges(): {
  changes: Map<string, ScheduleChangeRow>;
  reload: () => void;
} {
  const [changes, setChanges] = useState<Map<string, ScheduleChangeRow>>(new Map());

  const load = useCallback(async () => {
    const since = new Date(Date.now() - RECENT_CHANGE_DAYS * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from("match_schedule_changes")
      .select("*")
      .gte("changed_at", since)
      .order("changed_at", { ascending: false });
    if (error) {
      console.error("useRecentScheduleChanges", error);
      setChanges(new Map());
      return;
    }
    const map = new Map<string, ScheduleChangeRow>();
    // Orden descendente: el primero de cada partido es el más reciente.
    (data ?? []).forEach((c) => {
      if (!map.has(c.match_id)) map.set(c.match_id, c);
    });
    setChanges(map);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { changes, reload: load };
}

/** Historial completo de cambios de horario de un partido (más reciente primero). */
export async function fetchMatchScheduleHistory(matchId: string): Promise<ScheduleChangeRow[]> {
  const { data, error } = await supabase
    .from("match_schedule_changes")
    .select("*")
    .eq("match_id", matchId)
    .order("changed_at", { ascending: false });
  if (error) {
    console.error("fetchMatchScheduleHistory", error);
    return [];
  }
  return data ?? [];
}
