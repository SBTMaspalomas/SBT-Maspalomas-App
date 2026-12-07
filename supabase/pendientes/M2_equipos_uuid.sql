-- =============================================================================
-- M2 · players.team_id y coach_teams.team_id: text → uuid con FK.
-- Normaliza los valores heredados (nombres de equipo), rellena player_teams y
-- reescribe el control de acceso a chats para uuid + multi-equipo + senior.
-- =============================================================================

-- 1. players.team_id: nombres de equipo heredados → uuid del equipo.
UPDATE public.players p
   SET team_id = t.id::text
  FROM public.teams t
 WHERE p.team_id IS NOT NULL
   AND p.team_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   AND lower(btrim(p.team_id)) = lower(btrim(t.name));

-- Lo que no se puede resolver queda sin equipo (datos de prueba).
UPDATE public.players
   SET team_id = NULL
 WHERE team_id IS NOT NULL
   AND (team_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        OR NOT EXISTS (SELECT 1 FROM public.teams t WHERE t.id::text = players.team_id));

-- 2. coach_teams.team_id: mismo tratamiento, evitando duplicados.
DELETE FROM public.coach_teams c USING public.teams t
 WHERE c.team_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   AND lower(btrim(c.team_id)) = lower(btrim(t.name))
   AND EXISTS (SELECT 1 FROM public.coach_teams c2 WHERE c2.user_id = c.user_id AND c2.team_id = t.id::text);

UPDATE public.coach_teams c
   SET team_id = t.id::text
  FROM public.teams t
 WHERE c.team_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   AND lower(btrim(c.team_id)) = lower(btrim(t.name));

DELETE FROM public.coach_teams
 WHERE team_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    OR NOT EXISTS (SELECT 1 FROM public.teams t WHERE t.id::text = coach_teams.team_id);

-- 3. Cambio de tipo + FK.
ALTER TABLE public.players     ALTER COLUMN team_id TYPE uuid USING team_id::uuid;
ALTER TABLE public.coach_teams ALTER COLUMN team_id TYPE uuid USING team_id::uuid;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'players_team_id_fkey') THEN
    ALTER TABLE public.players ADD CONSTRAINT players_team_id_fkey
      FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'coach_teams_team_id_fkey') THEN
    ALTER TABLE public.coach_teams ADD CONSTRAINT coach_teams_team_id_fkey
      FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 4. player_teams como fuente completa: todo equipo principal figura también aquí.
INSERT INTO public.player_teams (player_id, team_id)
SELECT id, team_id FROM public.players WHERE team_id IS NOT NULL
ON CONFLICT (player_id, team_id) DO NOTHING;

-- 5. Acceso a canales: uuid, multi-equipo (player_teams) y SENIOR (players.user_id).
--    Misma firma que antes para no romper las políticas existentes.
CREATE OR REPLACE FUNCTION public.user_can_access_team_channel(_user_id uuid, _team_id uuid, _channel text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN _channel = 'broadcast' THEN true
    WHEN public.has_role(_user_id, 'admin') THEN true
    WHEN _channel = 'admins'  THEN false
    WHEN _channel = 'coaches' THEN public.has_role(_user_id, 'coach')
    WHEN _channel = 'staff'   THEN public.has_role(_user_id, 'staff')
    WHEN _team_id IS NULL THEN false
    WHEN EXISTS (SELECT 1 FROM public.coach_teams ct
                  WHERE ct.user_id = _user_id AND ct.team_id = _team_id) THEN true
    -- Chat de familias: solo el adulto responsable de un jugador del equipo.
    WHEN _channel = 'family' THEN EXISTS (
      SELECT 1 FROM public.players p
      JOIN public.families_meta f ON f.id = p.family_id
      WHERE f.head_profile_id = _user_id
        AND (p.team_id = _team_id OR EXISTS (
              SELECT 1 FROM public.player_teams pt WHERE pt.player_id = p.id AND pt.team_id = _team_id)))
    -- Chat de equipo (no U12): responsable de un jugador del equipo o el propio jugador senior.
    WHEN _channel = 'team' THEN
      EXISTS (SELECT 1 FROM public.teams t
               WHERE t.id = _team_id AND COALESCE(t.age_category, 'U14+') <> 'U12')
      AND EXISTS (
        SELECT 1 FROM public.players p
        LEFT JOIN public.families_meta f ON f.id = p.family_id
        WHERE (f.head_profile_id = _user_id OR p.user_id = _user_id)
          AND (p.team_id = _team_id OR EXISTS (
                SELECT 1 FROM public.player_teams pt WHERE pt.player_id = p.id AND pt.team_id = _team_id)))
    ELSE false
  END;
$$;
