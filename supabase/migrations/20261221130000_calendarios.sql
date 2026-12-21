-- =============================================================================
-- CALENDARIOS · edición de partidos, competición, horario provisional e
-- historial automático de cambios de fecha/hora/pabellón.
--
-- Requiere M1–M6 (aplicadas): usa public.can_manage_team (M4) y el UNIQUE
-- (match_number) de M3. ADITIVA e IDEMPOTENTE: se puede ejecutar varias veces.
--
-- 1. matches: nuevas columnas
--    · competition         'insular' | 'autonomica' | 'otra' (opcional)
--    · is_provisional      horario pendiente de confirmar por la federación
--    · schedule_changed_at último cambio de fecha, hora o pabellón (lo pone el
--                          trigger; sirve para avisar «Horario cambiado»)
--    · updated_by          quién hizo la última modificación (lo pone el trigger)
-- 2. match_schedule_changes: historial de cambios de fecha/hora/pabellón.
--    Lo rellena SOLO el trigger, tanto al editar a mano como al reimportar el CSV.
-- 3. RLS de matches: la política única FOR ALL exigía `created_by = auth.uid()`
--    también al actualizar, de modo que el admin no podía editar un partido
--    creado por otra persona. Se separa en INSERT / UPDATE / DELETE; el autor
--    original se conserva siempre (trigger).
-- =============================================================================

-- 1. Columnas nuevas -----------------------------------------------------------
ALTER TABLE public.matches ADD COLUMN IF NOT EXISTS competition text;
ALTER TABLE public.matches ADD COLUMN IF NOT EXISTS is_provisional boolean NOT NULL DEFAULT false;
ALTER TABLE public.matches ADD COLUMN IF NOT EXISTS schedule_changed_at timestamptz;
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'matches_competition_check') THEN
    ALTER TABLE public.matches ADD CONSTRAINT matches_competition_check
      CHECK (competition IS NULL OR competition IN ('insular','autonomica','otra'));
  END IF;
END $$;

-- 2. Historial de cambios de horario ------------------------------------------
CREATE TABLE IF NOT EXISTS public.match_schedule_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  old_date date,
  old_time text,
  old_venue text,
  new_date date,
  new_time text,
  new_venue text,
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS match_schedule_changes_match_idx
  ON public.match_schedule_changes(match_id, changed_at DESC);
CREATE INDEX IF NOT EXISTS match_schedule_changes_changed_at_idx
  ON public.match_schedule_changes(changed_at DESC);

ALTER TABLE public.match_schedule_changes ENABLE ROW LEVEL SECURITY;
-- Solo lectura para los usuarios: las filas las escribe el trigger (SECURITY DEFINER).
REVOKE ALL ON public.match_schedule_changes FROM anon, authenticated;
GRANT SELECT ON public.match_schedule_changes TO authenticated;
GRANT ALL ON public.match_schedule_changes TO service_role;

-- Igual que los partidos: cualquier autenticado del club los lee.
DROP POLICY IF EXISTS "match_schedule_changes_select_auth" ON public.match_schedule_changes;
CREATE POLICY "match_schedule_changes_select_auth"
  ON public.match_schedule_changes FOR SELECT TO authenticated
  USING (true);

-- 3. Trigger: autor inmutable, última modificación e historial ----------------
CREATE OR REPLACE FUNCTION public.matches_track_changes()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- El autor original no cambia (la reimportación CSV envía created_by).
  NEW.created_by := OLD.created_by;
  NEW.updated_by := COALESCE(auth.uid(), NEW.updated_by);

  IF NEW.match_date IS DISTINCT FROM OLD.match_date
     OR NEW.match_time IS DISTINCT FROM OLD.match_time
     OR NEW.venue IS DISTINCT FROM OLD.venue THEN
    NEW.schedule_changed_at := now();
    INSERT INTO public.match_schedule_changes
      (match_id, old_date, old_time, old_venue, new_date, new_time, new_venue, changed_by)
    VALUES
      (OLD.id, OLD.match_date, OLD.match_time, OLD.venue,
       NEW.match_date, NEW.match_time, NEW.venue, auth.uid());
  ELSE
    -- No se puede falsear el aviso «Horario cambiado» desde el cliente.
    NEW.schedule_changed_at := OLD.schedule_changed_at;
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.matches_track_changes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS matches_track_changes ON public.matches;
CREATE TRIGGER matches_track_changes
  BEFORE UPDATE ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.matches_track_changes();

-- 4. RLS de matches: INSERT / UPDATE / DELETE por separado --------------------
DROP POLICY IF EXISTS "matches_staff_manage" ON public.matches;

DROP POLICY IF EXISTS "matches_staff_insert" ON public.matches;
CREATE POLICY "matches_staff_insert" ON public.matches FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_team(team_id) AND created_by = auth.uid());

-- Admin: cualquier partido. Entrenador: solo los de sus equipos (también al
-- mover un partido de equipo: WITH CHECK sobre el equipo de destino).
DROP POLICY IF EXISTS "matches_staff_update" ON public.matches;
CREATE POLICY "matches_staff_update" ON public.matches FOR UPDATE TO authenticated
  USING (public.can_manage_team(team_id))
  WITH CHECK (public.can_manage_team(team_id));

DROP POLICY IF EXISTS "matches_staff_delete" ON public.matches;
CREATE POLICY "matches_staff_delete" ON public.matches FOR DELETE TO authenticated
  USING (public.can_manage_team(team_id));
