-- =============================================================================
-- M4 · Endurecimiento de seguridad.
-- =============================================================================

-- 0. RLS activada en todas las tablas de la app (por si se desactivó a mano).
ALTER TABLE public.payments               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registrations          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.families_meta          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.private_messages       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_messages          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.convocatorias          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.convocatoria_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_teams           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_teams            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment_sizes        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements          ENABLE ROW LEVEL SECURITY;

-- 1. Helpers de autorización.
-- Contexto privilegiado: service_role (Edge Functions), editor SQL (sin JWT) o admin.
-- `anon` NO es privilegiado aunque no tenga auth.uid().
CREATE OR REPLACE FUNCTION public.is_privileged_context()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', 'service_role') = 'service_role'
      OR public.has_role(auth.uid(), 'admin')
$$;

CREATE OR REPLACE FUNCTION public.is_coach_of(_team_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _team_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.coach_teams WHERE user_id = auth.uid() AND team_id = _team_id)
$$;

CREATE OR REPLACE FUNCTION public.can_manage_team(_team_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'admin')
      OR (public.has_role(auth.uid(), 'coach') AND public.is_coach_of(_team_id))
$$;

CREATE OR REPLACE FUNCTION public.can_manage_convocatoria(_conv uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.convocatorias c
                  WHERE c.id = _conv AND public.can_manage_team(c.team_id))
$$;

-- ¿El usuario es responsable del jugador o es el propio jugador (senior)?
CREATE OR REPLACE FUNCTION public.owns_player(_player uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.players p
    LEFT JOIN public.families_meta f ON f.id = p.family_id
    WHERE p.id = _player AND (p.user_id = auth.uid() OR f.head_profile_id = auth.uid()))
$$;

-- ¿El usuario tiene algún jugador (hijo o él mismo) en ese equipo?
CREATE OR REPLACE FUNCTION public.has_player_in_team(_team_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.players p
    LEFT JOIN public.families_meta f ON f.id = p.family_id
    WHERE (p.user_id = auth.uid() OR f.head_profile_id = auth.uid())
      AND (p.team_id = _team_id OR EXISTS (
            SELECT 1 FROM public.player_teams pt WHERE pt.player_id = p.id AND pt.team_id = _team_id)))
$$;

-- ¿El entrenador "ve" a este jugador? (de sus equipos o doblado en sus convocatorias)
CREATE OR REPLACE FUNCTION public.coach_sees_player(_player uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.players p WHERE p.id = _player AND public.is_coach_of(p.team_id))
      OR EXISTS (SELECT 1 FROM public.player_teams pt WHERE pt.player_id = _player AND public.is_coach_of(pt.team_id))
      OR EXISTS (SELECT 1 FROM public.convocatoria_extra_players e
                 JOIN public.convocatorias c ON c.id = e.convocatoria_id
                 WHERE e.player_id = _player AND public.is_coach_of(c.team_id))
$$;

-- Ruta de un objeto de player-docs a partir del valor guardado (URL antigua o ruta).
CREATE OR REPLACE FUNCTION public.player_doc_path(_stored text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN _stored IS NULL THEN NULL
    WHEN position('/player-docs/' IN _stored) > 0
      THEN split_part(substr(_stored, position('/player-docs/' IN _stored) + length('/player-docs/')), '?', 1)
    ELSE ltrim(_stored, '/')
  END
$$;

DO $$
DECLARE fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.is_privileged_context()', 'public.is_coach_of(uuid)', 'public.can_manage_team(uuid)',
    'public.can_manage_convocatoria(uuid)', 'public.owns_player(uuid)', 'public.has_player_in_team(uuid)',
    'public.coach_sees_player(uuid)', 'public.player_doc_path(text)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', fn);
  END LOOP;
END $$;

-- 2. S-02 · Sin puerta trasera de admin: todo alta nueva es 'family'.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, first_name, last_name, username)
  VALUES (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'first_name',
    new.raw_user_meta_data->>'last_name',
    new.raw_user_meta_data->>'username'
  );
  -- Los administradores se asignan a mano (ver §5.9). Nunca por email.
  INSERT INTO public.user_roles (user_id, role) VALUES (new.id, 'family');
  UPDATE public.families_meta
     SET head_profile_id = new.id
   WHERE head_email = new.email AND head_profile_id IS NULL;
  RETURN new;
END $$;

-- 3. S-01 · El autoregistro solo puede elegir family/senior y nunca rebajar roles del club.
CREATE OR REPLACE FUNCTION public.set_self_registration_role(_role text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _role NOT IN ('family', 'senior') THEN
    RAISE EXCEPTION 'Rol de registro no permitido: %', _role USING ERRCODE = '42501';
  END IF;
  IF public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'coach')
     OR public.has_role(auth.uid(), 'staff') THEN
    RAISE EXCEPTION 'Tu rol lo gestiona el club' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.user_roles
   WHERE user_id = auth.uid() AND role::text IN ('family', 'senior', 'parent', 'player');
  INSERT INTO public.user_roles (user_id, role)
  VALUES (auth.uid(), _role::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;
END $$;

-- 3b. Nunca quedarse sin administrador: no se puede quitar el rol admin al
--     último administrador, ni un admin puede quitárselo a sí mismo.
CREATE OR REPLACE FUNCTION public.user_roles_protect_admin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.role = 'admin' THEN
    IF OLD.user_id = auth.uid() THEN
      RAISE EXCEPTION 'No puedes quitarte a ti mismo el rol de administrador' USING ERRCODE = '42501';
    END IF;
    IF (SELECT count(*) FROM public.user_roles WHERE role = 'admin' AND id <> OLD.id) = 0 THEN
      RAISE EXCEPTION 'Debe quedar al menos un administrador' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS user_roles_protect_admin ON public.user_roles;
CREATE TRIGGER user_roles_protect_admin BEFORE DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.user_roles_protect_admin();

-- 4. S-03 · Cuotas: el no-admin solo adjunta justificante (vuelve a 'pending').
CREATE OR REPLACE FUNCTION public.payments_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.is_privileged_context() THEN RETURN NEW; END IF;
  IF (to_jsonb(NEW) - 'receipt_url' - 'status') IS DISTINCT FROM (to_jsonb(OLD) - 'receipt_url' - 'status') THEN
    RAISE EXCEPTION 'Solo puedes adjuntar el justificante de pago' USING ERRCODE = '42501';
  END IF;
  IF NEW.receipt_url IS DISTINCT FROM OLD.receipt_url THEN
    IF OLD.status = 'paid' THEN
      RAISE EXCEPTION 'Esta cuota ya está pagada' USING ERRCODE = '42501';
    END IF;
    IF NEW.receipt_url IS NOT NULL
       AND public.player_doc_path(NEW.receipt_url) NOT LIKE auth.uid()::text || '/%' THEN
      RAISE EXCEPTION 'Ruta de justificante no válida' USING ERRCODE = '42501';
    END IF;
    NEW.status := 'pending';
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'No puedes cambiar el estado de una cuota' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS payments_guard ON public.payments;
CREATE TRIGGER payments_guard BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.payments_guard();

-- 5. S-04 · Registros: el no-admin no fija estados; solo aporta/sustituye ficheros,
--    y cada fichero nuevo vuelve a 'pending'. Un documento aprobado no se toca.
CREATE OR REPLACE FUNCTION public.registrations_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  allowed  text[] := ARRAY['photo_url','dni_front_url','dni_back_url','signature_url','federativa_pdf_url'];
  statuses text[] := ARRAY['photo_status','dni_front_status','dni_back_status','signature_status',
                           'federativa_status','doc_status','reject_reason'];
  d record;
  new_url text;
  changed boolean;
BEGIN
  IF public.is_privileged_context() THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.user_id           := auth.uid();
    NEW.doc_status        := 'pending';
    NEW.photo_status      := NULL;
    NEW.dni_front_status  := NULL;
    NEW.dni_back_status   := NULL;
    NEW.signature_status  := NULL;
    NEW.federativa_status := CASE WHEN NEW.federativa_pdf_url IS NULL THEN NULL ELSE 'pending' END;
    NEW.reject_reason     := NULL;
    RETURN NEW;
  END IF;

  -- Las columnas de estado se ignoran en la comparación: el usuario no puede
  -- fijarlas (se recalculan abajo), pero la app puede enviarlas sin error
  -- (p. ej. FederativaDoc envía federativa_status = 'pending').
  IF (to_jsonb(NEW) - allowed - statuses) IS DISTINCT FROM (to_jsonb(OLD) - allowed - statuses) THEN
    RAISE EXCEPTION 'Solo puedes aportar o sustituir documentos' USING ERRCODE = '42501';
  END IF;

  changed := false;
  FOR d IN SELECT * FROM (VALUES
      ('photo_url', 'photo_status'), ('dni_front_url', 'dni_front_status'),
      ('dni_back_url', 'dni_back_status'), ('signature_url', 'signature_status'),
      ('federativa_pdf_url', 'federativa_status')) AS v(url_col, status_col)
  LOOP
    new_url := to_jsonb(NEW) ->> d.url_col;
    IF new_url IS DISTINCT FROM (to_jsonb(OLD) ->> d.url_col) THEN
      IF (to_jsonb(OLD) ->> d.status_col) = 'approved' THEN
        RAISE EXCEPTION 'Ese documento ya está aprobado' USING ERRCODE = '42501';
      END IF;
      IF new_url IS NOT NULL AND public.player_doc_path(new_url) NOT LIKE auth.uid()::text || '/%' THEN
        RAISE EXCEPTION 'Ruta de documento no válida' USING ERRCODE = '42501';
      END IF;
      NEW := jsonb_populate_record(NEW, jsonb_build_object(d.status_col, 'pending'));
      changed := true;
    ELSE
      -- Estado sin fichero nuevo: se conserva el que fijó el club.
      NEW := jsonb_populate_record(NEW, jsonb_build_object(d.status_col, to_jsonb(OLD) -> d.status_col));
    END IF;
  END LOOP;
  NEW.doc_status    := CASE WHEN changed THEN 'pending' ELSE OLD.doc_status END;
  NEW.reject_reason := OLD.reject_reason;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS registrations_guard ON public.registrations;
CREATE TRIGGER registrations_guard BEFORE INSERT OR UPDATE ON public.registrations
  FOR EACH ROW EXECUTE FUNCTION public.registrations_guard();

-- 6. S-05 (parte) · Jugadores: el no-admin solo cambia el avatar.
CREATE OR REPLACE FUNCTION public.players_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.is_privileged_context() THEN RETURN NEW; END IF;
  IF (to_jsonb(NEW) - 'avatar_url' - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'avatar_url' - 'updated_at') THEN
    RAISE EXCEPTION 'Solo puedes cambiar la foto de perfil del jugador' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS players_guard ON public.players;
CREATE TRIGGER players_guard BEFORE UPDATE ON public.players
  FOR EACH ROW EXECUTE FUNCTION public.players_guard();

-- 7. Perfiles: el usuario no cambia email/username/id por PostgREST.
CREATE OR REPLACE FUNCTION public.profiles_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE allowed text[] := ARRAY['full_name','first_name','last_name','phone','avatar_url','updated_at'];
BEGIN
  IF public.is_privileged_context() THEN RETURN NEW; END IF;
  IF (to_jsonb(NEW) - allowed) IS DISTINCT FROM (to_jsonb(OLD) - allowed) THEN
    RAISE EXCEPTION 'Campo de perfil no editable' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS profiles_guard ON public.profiles;
CREATE TRIGGER profiles_guard BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_guard();

-- 8. S-07 · Mensajes privados: solo se puede marcar como leído (también el admin).
CREATE OR REPLACE FUNCTION public.private_messages_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (to_jsonb(NEW) - 'is_read') IS DISTINCT FROM (to_jsonb(OLD) - 'is_read') THEN
    RAISE EXCEPTION 'Solo se puede marcar el mensaje como leído' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS private_messages_guard ON public.private_messages;
CREATE TRIGGER private_messages_guard BEFORE UPDATE ON public.private_messages
  FOR EACH ROW EXECUTE FUNCTION public.private_messages_guard();

-- 9. S-08 · El nombre del remitente lo pone el servidor.
CREATE OR REPLACE FUNCTION public.team_messages_set_sender()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n text;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.sender_id := auth.uid();
    SELECT NULLIF(btrim(full_name), '') INTO n FROM public.profiles WHERE id = auth.uid();
    NEW.sender_name := COALESCE(n, 'Usuario');
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS team_messages_set_sender ON public.team_messages;
CREATE TRIGGER team_messages_set_sender BEFORE INSERT ON public.team_messages
  FOR EACH ROW EXECUTE FUNCTION public.team_messages_set_sender();

-- 10. B-14 · Nombre del autor de los anuncios, legible por todos.
ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS author_name text;
CREATE OR REPLACE FUNCTION public.announcements_set_author()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.author_id := auth.uid();
    SELECT full_name INTO NEW.author_name FROM public.profiles WHERE id = auth.uid();
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS announcements_set_author ON public.announcements;
CREATE TRIGGER announcements_set_author BEFORE INSERT ON public.announcements
  FOR EACH ROW EXECUTE FUNCTION public.announcements_set_author();
UPDATE public.announcements a SET author_name = p.full_name
  FROM public.profiles p WHERE p.id = a.author_id AND a.author_name IS NULL;

-- 11. S-09 · Entrenadores limitados a sus equipos.
DROP POLICY IF EXISTS "convocatorias_manage" ON public.convocatorias;
CREATE POLICY "convocatorias_manage" ON public.convocatorias FOR ALL TO authenticated
  USING (public.can_manage_team(team_id))
  WITH CHECK (public.can_manage_team(team_id) AND created_by = auth.uid());

DROP POLICY IF EXISTS "convocatoria_responses_staff_all" ON public.convocatoria_responses;
CREATE POLICY "convocatoria_responses_staff_all" ON public.convocatoria_responses FOR ALL TO authenticated
  USING (public.can_manage_convocatoria(convocatoria_id))
  WITH CHECK (public.can_manage_convocatoria(convocatoria_id));

DROP POLICY IF EXISTS "extra_players_staff_manage" ON public.convocatoria_extra_players;
CREATE POLICY "extra_players_staff_manage" ON public.convocatoria_extra_players FOR ALL TO authenticated
  USING (public.can_manage_convocatoria(convocatoria_id))
  WITH CHECK (public.can_manage_convocatoria(convocatoria_id) AND created_by = auth.uid());

DROP POLICY IF EXISTS "attendance_staff_manage" ON public.attendance;
CREATE POLICY "attendance_staff_manage" ON public.attendance FOR ALL TO authenticated
  USING (public.can_manage_team(team_id))
  WITH CHECK (public.can_manage_team(team_id) AND recorded_by = auth.uid());

DROP POLICY IF EXISTS "matches_staff_manage" ON public.matches;
CREATE POLICY "matches_staff_manage" ON public.matches FOR ALL TO authenticated
  USING (public.can_manage_team(team_id))
  WITH CHECK (public.can_manage_team(team_id) AND created_by = auth.uid());

DROP POLICY IF EXISTS "equipment_sizes_coach_read" ON public.equipment_sizes;
CREATE POLICY "equipment_sizes_coach_read" ON public.equipment_sizes FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'coach') AND public.coach_sees_player(player_id));

CREATE OR REPLACE FUNCTION public.set_player_dorsal(_player_id uuid, _team_id uuid, _dorsal integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_manage_team(_team_id) THEN
    RAISE EXCEPTION 'No autorizado para asignar dorsales en este equipo' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.player_teams (player_id, team_id, dorsal)
  VALUES (_player_id, _team_id, _dorsal)
  ON CONFLICT (player_id, team_id) DO UPDATE SET dorsal = EXCLUDED.dorsal;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'El dorsal % ya está asignado en este equipo', _dorsal;
END $$;

-- 12. S-16 · Acceso a canales sin parámetro de usuario.
CREATE OR REPLACE FUNCTION public.can_access_channel(_team_id uuid, _channel text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.user_can_access_team_channel(auth.uid(), _team_id, _channel)
$$;
REVOKE ALL ON FUNCTION public.can_access_channel(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_channel(uuid, text) TO authenticated;

DROP POLICY IF EXISTS "team_messages_select" ON public.team_messages;
CREATE POLICY "team_messages_select" ON public.team_messages FOR SELECT TO authenticated
  USING (public.can_access_channel(team_id, channel_type));

DROP POLICY IF EXISTS "team_messages_insert" ON public.team_messages;
CREATE POLICY "team_messages_insert" ON public.team_messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND public.can_access_channel(team_id, channel_type)
    AND public.chat_channel_open(channel_type, team_id)
    AND (channel_type <> 'broadcast'
         OR public.has_role(auth.uid(), 'admin')
         OR EXISTS (SELECT 1 FROM public.coach_teams WHERE user_id = auth.uid()))
  );

REVOKE EXECUTE ON FUNCTION public.user_can_access_team_channel(uuid, uuid, text) FROM PUBLIC, anon, authenticated;

-- 13. S-11 · Límites de Storage.
UPDATE storage.buckets
   SET file_size_limit = 10485760,  -- 10 MB
       allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','application/pdf']
 WHERE id = 'player-docs';
UPDATE storage.buckets
   SET file_size_limit = 3145728,   -- 3 MB (igual que LogoSettings)
       allowed_mime_types = ARRAY['image/png','image/jpeg','image/gif']
 WHERE id = 'branding';
