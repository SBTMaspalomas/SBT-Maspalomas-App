-- =============================================================================
-- M6 · Cierre: retira INSERT directos, acota lecturas y elimina restos.
-- =============================================================================

-- 1. Altas solo mediante complete_registration() (RPC SECURITY DEFINER).
DROP POLICY IF EXISTS "registrations_insert_own"  ON public.registrations;
DROP POLICY IF EXISTS "players_insert_own_family" ON public.players;
DROP POLICY IF EXISTS "players_insert_self_user"  ON public.players;
DROP POLICY IF EXISTS "families_meta_insert_own"  ON public.families_meta;
DROP POLICY IF EXISTS "families_meta_update_own"  ON public.families_meta;
REVOKE EXECUTE ON FUNCTION public.set_self_registration_role(text) FROM authenticated;

-- 2. Entrenadores: solo jugadores de sus equipos (o doblados en sus convocatorias).
DROP POLICY IF EXISTS "Coaches read all players" ON public.players;
DROP POLICY IF EXISTS "players_select_coach_scoped" ON public.players;
CREATE POLICY "players_select_coach_scoped" ON public.players FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'coach') AND public.coach_sees_player(id));

DROP POLICY IF EXISTS "player_teams_select_visible" ON public.player_teams;
CREATE POLICY "player_teams_select_visible" ON public.player_teams FOR SELECT TO authenticated
  USING (
    (public.has_role(auth.uid(), 'coach') AND public.is_coach_of(team_id))
    OR public.owns_player(player_id)
  );

-- 3. Convocatorias: solo las ve quien está implicado.
DROP POLICY IF EXISTS "convocatorias_select_all_auth" ON public.convocatorias;
DROP POLICY IF EXISTS "convocatorias_select_involved" ON public.convocatorias;
CREATE POLICY "convocatorias_select_involved" ON public.convocatorias FOR SELECT TO authenticated
  USING (
    public.can_manage_team(team_id)
    OR public.has_player_in_team(team_id)
    OR EXISTS (SELECT 1 FROM public.convocatoria_extra_players e
                WHERE e.convocatoria_id = convocatorias.id AND public.owns_player(e.player_id))
  );

-- 4. PIN en claro: fuera (ya migrado a family_pins en M5).
ALTER TABLE public.families_meta DROP COLUMN IF EXISTS adult_pin;
