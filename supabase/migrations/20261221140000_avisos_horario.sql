-- =============================================================================
-- AVISOS DE CAMBIO DE HORARIO · convocatorias sincronizadas y notificaciones
-- push al móvil.
--
-- Requiere M1–M6 (aplicadas) y 20261221130000_calendarios.sql (historial
-- `match_schedule_changes`). ADITIVA e IDEMPOTENTE: se puede ejecutar varias veces.
--
-- 1. Convocatorias vinculadas a un partido (`convocatorias.match_id`, M3): al
--    cambiar la fecha, la hora o el pabellón del partido se actualizan solas.
--    · Fecha: se desplaza los mismos días que el partido.
--    · Hora: si era la del partido (o estaba vacía) pasa a ser la nueva; si el
--      entrenador había puesto otra (p. ej. «quedamos 45 min antes»), se
--      conserva esa diferencia respecto a la nueva hora.
--    · Lugar: si era el pabellón del partido (o estaba vacío) pasa a ser el
--      nuevo; un punto de encuentro distinto se conserva.
-- 2. Suscripciones push (`push_subscriptions`): un registro por navegador/móvil.
--    Solo se escriben con las RPC `register_push_subscription` y
--    `unregister_push_subscription` (un mismo móvil puede pasar de un usuario a
--    otro al cambiar de sesión).
-- 3. `match_schedule_changes.notified_at`: la Edge Function `push-notifications`
--    marca los cambios ya avisados, así nunca se avisa dos veces del mismo.
-- 4. `match_notification_recipients(team)`: usuarios a avisar de un partido
--    (responsables de los jugadores del equipo, jugadores senior y entrenadores
--    del equipo). Solo la puede ejecutar `service_role` (la Edge Function).
-- =============================================================================

-- 1. Convocatorias sincronizadas con su partido ------------------------------
CREATE OR REPLACE FUNCTION public.matches_sync_convocatorias()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  hhmm constant text := '^\d{1,2}:\d{2}';
BEGIN
  UPDATE public.convocatorias c SET
    date = c.date + (NEW.match_date - OLD.match_date),
    time = CASE
      WHEN NULLIF(btrim(c.time), '') IS NULL
        OR (OLD.match_time IS NOT NULL AND left(c.time, 5) = left(OLD.match_time, 5))
        THEN COALESCE(NEW.match_time, c.time)
      WHEN c.time ~ hhmm AND OLD.match_time ~ hhmm AND NEW.match_time ~ hhmm
        THEN to_char(NEW.match_time::time + (c.time::time - OLD.match_time::time), 'HH24:MI')
      ELSE c.time
    END,
    location = CASE
      WHEN NULLIF(btrim(c.location), '') IS NULL OR c.location IS NOT DISTINCT FROM OLD.venue
        THEN COALESCE(NEW.venue, c.location)
      ELSE c.location
    END
  WHERE c.match_id = NEW.id;
  RETURN NULL;
END $$;

REVOKE ALL ON FUNCTION public.matches_sync_convocatorias() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS matches_sync_convocatorias ON public.matches;
CREATE TRIGGER matches_sync_convocatorias
  AFTER UPDATE OF match_date, match_time, venue ON public.matches
  FOR EACH ROW
  WHEN (NEW.match_date IS DISTINCT FROM OLD.match_date
        OR NEW.match_time IS DISTINCT FROM OLD.match_time
        OR NEW.venue IS DISTINCT FROM OLD.venue)
  EXECUTE FUNCTION public.matches_sync_convocatorias();

-- 2. Suscripciones push --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON public.push_subscriptions(user_id);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_subscriptions FROM anon, authenticated;
GRANT SELECT ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;

DROP POLICY IF EXISTS "push_subscriptions_select_own" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_select_own"
  ON public.push_subscriptions FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Alta (o reasignación al usuario actual si ese móvil ya estaba registrado).
CREATE OR REPLACE FUNCTION public.register_push_subscription(
  _endpoint text, _p256dh text, _auth text, _user_agent text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión' USING ERRCODE = '42501';
  END IF;
  IF _endpoint IS NULL OR _endpoint !~ '^https://' OR length(_endpoint) > 2000
     OR coalesce(length(_p256dh), 0) NOT BETWEEN 1 AND 200
     OR coalesce(length(_auth), 0) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Suscripción no válida' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  VALUES (auth.uid(), _endpoint, _p256dh, _auth, left(_user_agent, 300))
  ON CONFLICT (endpoint) DO UPDATE
    SET user_id = auth.uid(), p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth,
        user_agent = EXCLUDED.user_agent, updated_at = now();
END $$;

-- Baja de un móvil del usuario actual (al desactivar avisos o cerrar sesión).
CREATE OR REPLACE FUNCTION public.unregister_push_subscription(_endpoint text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  DELETE FROM public.push_subscriptions WHERE endpoint = _endpoint AND user_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.register_push_subscription(text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.unregister_push_subscription(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_push_subscription(text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unregister_push_subscription(text) TO authenticated;

-- 3. Cambios ya avisados -------------------------------------------------------
ALTER TABLE public.match_schedule_changes ADD COLUMN IF NOT EXISTS notified_at timestamptz;
CREATE INDEX IF NOT EXISTS match_schedule_changes_pending_idx
  ON public.match_schedule_changes(match_id) WHERE notified_at IS NULL;

-- 4. Destinatarios de los avisos de un equipo ----------------------------------
CREATE OR REPLACE FUNCTION public.match_notification_recipients(_team_id uuid)
RETURNS TABLE (user_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH team_players AS (
    SELECT p.user_id, p.family_id FROM public.players p WHERE p.team_id = _team_id
    UNION
    SELECT p.user_id, p.family_id
      FROM public.players p JOIN public.player_teams pt ON pt.player_id = p.id
     WHERE pt.team_id = _team_id
  )
  SELECT DISTINCT u FROM (
    SELECT tp.user_id AS u FROM team_players tp
    UNION
    SELECT f.head_profile_id FROM team_players tp
      JOIN public.families_meta f ON f.id = tp.family_id
    UNION
    SELECT ct.user_id FROM public.coach_teams ct WHERE ct.team_id = _team_id
  ) x
  WHERE u IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.match_notification_recipients(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_notification_recipients(uuid) TO service_role;
