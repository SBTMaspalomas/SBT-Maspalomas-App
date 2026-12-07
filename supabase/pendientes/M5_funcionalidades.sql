-- =============================================================================
-- M5 · Registro transaccional, solicitudes de rol/equipo, PIN seguro,
--      emisión de cuotas, doblados y caducidad de credenciales.
-- =============================================================================

-- 1. Solicitudes de rol y de equipo + vínculo registro ↔ jugador.
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS requested_role text;
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS requested_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL;
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS player_id uuid REFERENCES public.players(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS registrations_player_idx ON public.registrations(player_id);
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registrations_requested_role_check') THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_requested_role_check
      CHECK (requested_role IS NULL OR requested_role IN ('family','senior','coach','staff'));
  END IF;
END $$;

-- 2. Registro completo en UNA transacción (B-01, B-03, B-11, S-01, S-05).
--    Payload:
--    {
--      "adult_type": "responsible" | "senior" | "coach" | "staff",
--      "adult": { first_name, last_name, birth_date, doc_type, doc_number, phone, email,
--                 photo_path, dni_front_path, dni_back_path, signature_path },
--      "senior_team_id": uuid | null,
--      "children": [ { existing_player_id? , first_name, last_name, birth_date,
--                      doc_type, doc_number, team_id } ],
--      "authorizations": { image, travel, medical, data_sharing }
--    }
CREATE OR REPLACE FUNCTION public.complete_registration(_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid       uuid  := auth.uid();
  _type      text  := _payload ->> 'adult_type';
  _adult     jsonb := COALESCE(_payload -> 'adult', '{}'::jsonb);
  _auth      jsonb := COALESCE(_payload -> 'authorizations', '{}'::jsonb);
  _prefix    text;
  _path      text;
  _full      text;
  _family_id uuid;
  _self_pid  uuid;
  _adult_reg uuid;
  _child     jsonb;
  _pid       uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'No autenticado' USING ERRCODE = '42501'; END IF;
  IF _type IS NULL OR _type NOT IN ('responsible','senior','coach','staff') THEN
    RAISE EXCEPTION 'Tipo de usuario no válido';
  END IF;
  IF EXISTS (SELECT 1 FROM public.registrations WHERE user_id = _uid AND type = 'adult') THEN
    RAISE EXCEPTION 'Ya has completado tu registro';
  END IF;
  IF COALESCE(btrim(_adult->>'first_name'), '') = '' OR COALESCE(btrim(_adult->>'last_name'), '') = ''
     OR COALESCE(btrim(_adult->>'doc_number'), '') = '' OR NULLIF(_adult->>'birth_date', '') IS NULL THEN
    RAISE EXCEPTION 'Faltan datos obligatorios del adulto';
  END IF;
  IF (_adult->>'birth_date')::date > (current_date - interval '18 years')::date THEN
    RAISE EXCEPTION 'Debes ser mayor de edad';
  END IF;
  IF NOT COALESCE((_auth->>'data_sharing')::boolean, false) THEN
    RAISE EXCEPTION 'Debes aceptar la autorización de cesión de datos';
  END IF;
  IF NULLIF(_adult->>'signature_path', '') IS NULL THEN RAISE EXCEPTION 'Falta la firma'; END IF;

  -- Los ficheros deben estar en la carpeta del propio usuario.
  _prefix := _uid::text || '/';
  FOREACH _path IN ARRAY ARRAY[_adult->>'photo_path', _adult->>'dni_front_path',
                               _adult->>'dni_back_path', _adult->>'signature_path'] LOOP
    IF NULLIF(_path, '') IS NOT NULL AND left(_path, length(_prefix)) <> _prefix THEN
      RAISE EXCEPTION 'Ruta de documento no válida';
    END IF;
  END LOOP;

  _full := btrim(_adult->>'first_name') || ' ' || btrim(_adult->>'last_name');

  UPDATE public.profiles
     SET first_name = btrim(_adult->>'first_name'),
         last_name  = btrim(_adult->>'last_name'),
         full_name  = _full,
         phone      = NULLIF(btrim(_adult->>'phone'), '')
   WHERE id = _uid;

  -- Familia (responsable de menores).
  IF _type = 'responsible' THEN
    SELECT id INTO _family_id FROM public.families_meta WHERE head_profile_id = _uid;
    IF _family_id IS NULL THEN
      INSERT INTO public.families_meta (head_profile_id, head_email)
      VALUES (_uid, (SELECT email FROM auth.users WHERE id = _uid))
      RETURNING id INTO _family_id;
    END IF;
  END IF;

  -- Ficha de jugador propia (senior). Sin equipo: lo confirma el admin.
  IF _type = 'senior' THEN
    SELECT id INTO _self_pid FROM public.players WHERE user_id = _uid;
    IF _self_pid IS NULL THEN
      INSERT INTO public.players (user_id, first_name, last_name, full_name, birth_date,
                                  id_document_type, id_document_number)
      VALUES (_uid, btrim(_adult->>'first_name'), btrim(_adult->>'last_name'), _full,
              (_adult->>'birth_date')::date, NULLIF(_adult->>'doc_type', ''),
              NULLIF(btrim(_adult->>'doc_number'), ''))
      RETURNING id INTO _self_pid;
    END IF;
  END IF;

  -- Registro del adulto.
  INSERT INTO public.registrations (
    user_id, type, full_name, doc_type, doc_number, birth_date, phone, email,
    photo_url, dni_front_url, dni_back_url, signature_url,
    auth_image, auth_travel, auth_medical, auth_data_sharing,
    family_id, player_id, doc_status, requested_role, requested_team_id)
  VALUES (
    _uid, 'adult', _full, COALESCE(NULLIF(_adult->>'doc_type', ''), 'DNI'), btrim(_adult->>'doc_number'),
    (_adult->>'birth_date')::date, NULLIF(btrim(_adult->>'phone'), ''), NULLIF(btrim(_adult->>'email'), ''),
    NULLIF(_adult->>'photo_path', ''), NULLIF(_adult->>'dni_front_path', ''),
    NULLIF(_adult->>'dni_back_path', ''), _adult->>'signature_path',
    COALESCE((_auth->>'image')::boolean, false), COALESCE((_auth->>'travel')::boolean, false),
    COALESCE((_auth->>'medical')::boolean, false), true,
    _family_id, _self_pid, 'pending',
    CASE _type WHEN 'responsible' THEN 'family' ELSE _type END,
    CASE WHEN _type = 'senior' THEN NULLIF(_payload->>'senior_team_id', '')::uuid END)
  RETURNING id INTO _adult_reg;

  -- Menores (nuevos o ya existentes en la familia, p. ej. cuentas provisionadas).
  IF _type = 'responsible' THEN
    FOR _child IN SELECT * FROM jsonb_array_elements(COALESCE(_payload->'children', '[]'::jsonb)) LOOP
      _pid := NULL;
      IF NULLIF(_child->>'existing_player_id', '') IS NOT NULL THEN
        SELECT id INTO _pid FROM public.players
         WHERE id = (_child->>'existing_player_id')::uuid AND family_id = _family_id;
        IF _pid IS NULL THEN RAISE EXCEPTION 'El jugador indicado no pertenece a tu familia'; END IF;
      ELSE
        IF COALESCE(btrim(_child->>'first_name'), '') = '' OR COALESCE(btrim(_child->>'last_name'), '') = ''
           OR NULLIF(_child->>'birth_date', '') IS NULL THEN
          RAISE EXCEPTION 'Faltan datos de un menor';
        END IF;
        IF (_child->>'birth_date')::date <= (current_date - interval '18 years')::date THEN
          RAISE EXCEPTION 'Un menor no puede tener 18 años o más';
        END IF;
        INSERT INTO public.players (family_id, first_name, last_name, full_name, birth_date,
                                    id_document_type, id_document_number)
        VALUES (_family_id, btrim(_child->>'first_name'), btrim(_child->>'last_name'),
                btrim(_child->>'first_name') || ' ' || btrim(_child->>'last_name'),
                (_child->>'birth_date')::date, NULLIF(_child->>'doc_type', ''),
                NULLIF(btrim(_child->>'doc_number'), ''))
        RETURNING id INTO _pid;
      END IF;

      INSERT INTO public.registrations (
        user_id, type, full_name, doc_type, doc_number, birth_date,
        auth_image, auth_travel, auth_medical, auth_data_sharing,
        family_id, parent_registration_id, player_id, doc_status, requested_team_id)
      SELECT _uid, 'minor', p.full_name, COALESCE(p.id_document_type, 'DNI'), p.id_document_number, p.birth_date,
             COALESCE((_auth->>'image')::boolean, false), COALESCE((_auth->>'travel')::boolean, false),
             COALESCE((_auth->>'medical')::boolean, false), true,
             _family_id, _adult_reg, p.id, 'pending', NULLIF(_child->>'team_id', '')::uuid
        FROM public.players p WHERE p.id = _pid;
    END LOOP;
  END IF;

  -- Roles:
  --  · responsable → 'family'.
  --  · senior      → 'senior' (y se retira 'family' si no es responsable de ninguna familia).
  --  · coach/staff → NO se asigna nada: queda como SOLICITUD (requested_role) que
  --    aprueba el admin. Mientras tanto conserva el rol 'family' que se da a toda
  --    alta nueva (handle_new_user). Si ya tenía el rol (dado por el club), se respeta.
  DELETE FROM public.user_roles WHERE user_id = _uid AND role::text IN ('parent','player');
  IF _type = 'responsible' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (_uid, 'family')
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSIF _type = 'senior' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (_uid, 'senior')
    ON CONFLICT (user_id, role) DO NOTHING;
    IF NOT EXISTS (SELECT 1 FROM public.families_meta WHERE head_profile_id = _uid) THEN
      DELETE FROM public.user_roles WHERE user_id = _uid AND role = 'family';
    END IF;
  END IF;

  RETURN jsonb_build_object('registration_id', _adult_reg, 'family_id', _family_id, 'player_id', _self_pid);
END $$;
REVOKE ALL ON FUNCTION public.complete_registration(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_registration(jsonb) TO authenticated;

-- 3. PIN de adultos (S-06, I-04): hash en tabla NO legible por el cliente.
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.family_pins (
  family_id       uuid PRIMARY KEY REFERENCES public.families_meta(id) ON DELETE CASCADE,
  pin_hash        text NOT NULL,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until    timestamptz,
  updated_at      timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.family_pins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.family_pins FROM anon, authenticated;
GRANT ALL ON public.family_pins TO service_role;
-- Sin políticas: solo accesible desde las funciones SECURITY DEFINER de abajo.

INSERT INTO public.family_pins (family_id, pin_hash)
SELECT id, extensions.crypt(adult_pin, extensions.gen_salt('bf'))
  FROM public.families_meta WHERE adult_pin ~ '^\d{4}$'
ON CONFLICT (family_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.set_adult_pin(_new_pin text, _current_pin text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE _fid uuid; _hash text;
BEGIN
  IF _new_pin IS NULL OR _new_pin !~ '^\d{4}$' THEN RAISE EXCEPTION 'El PIN debe tener 4 dígitos'; END IF;
  SELECT id INTO _fid FROM public.families_meta WHERE head_profile_id = auth.uid();
  IF _fid IS NULL THEN RAISE EXCEPTION 'No tienes una familia asociada' USING ERRCODE = '42501'; END IF;
  SELECT pin_hash INTO _hash FROM public.family_pins WHERE family_id = _fid;
  IF _hash IS NOT NULL AND (_current_pin IS NULL OR crypt(_current_pin, _hash) <> _hash) THEN
    RAISE EXCEPTION 'El PIN actual no es correcto' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.family_pins (family_id, pin_hash)
  VALUES (_fid, crypt(_new_pin, gen_salt('bf')))
  ON CONFLICT (family_id) DO UPDATE
    SET pin_hash = EXCLUDED.pin_hash, failed_attempts = 0, locked_until = NULL, updated_at = now();
END $$;

-- Devuelve 'ok' | 'not_set' | 'invalid' | 'locked'.
CREATE OR REPLACE FUNCTION public.verify_adult_pin(_pin text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE _fid uuid; r public.family_pins%ROWTYPE;
BEGIN
  SELECT id INTO _fid FROM public.families_meta WHERE head_profile_id = auth.uid();
  IF _fid IS NULL THEN RETURN 'invalid'; END IF;
  SELECT * INTO r FROM public.family_pins WHERE family_id = _fid;
  IF NOT FOUND THEN RETURN 'not_set'; END IF;
  IF r.locked_until IS NOT NULL AND r.locked_until > now() THEN RETURN 'locked'; END IF;
  IF crypt(COALESCE(_pin, ''), r.pin_hash) = r.pin_hash THEN
    UPDATE public.family_pins SET failed_attempts = 0, locked_until = NULL WHERE family_id = _fid;
    RETURN 'ok';
  END IF;
  UPDATE public.family_pins
     SET failed_attempts = failed_attempts + 1,
         locked_until = CASE WHEN failed_attempts + 1 >= 5 THEN now() + interval '5 minutes' END
   WHERE family_id = _fid;
  RETURN 'invalid';
END $$;

CREATE OR REPLACE FUNCTION public.reset_adult_pin(_family_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Solo administradores' USING ERRCODE = '42501'; END IF;
  DELETE FROM public.family_pins WHERE family_id = _family_id;
END $$;

REVOKE ALL ON FUNCTION public.set_adult_pin(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.verify_adult_pin(text)    FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reset_adult_pin(uuid)     FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_adult_pin(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_adult_pin(text)    TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_adult_pin(uuid)     TO authenticated;

-- 4. Emisión de cuotas (I-01, P5).
-- B-23: la cuota senior sembrada (120/50/50/50) no coincidía con la acordada
-- (170 único · 100/50/50). Solo se corrige si sigue con el valor de prueba.
UPDATE public.fee_schedules
   SET single_amount = 170, installment_1 = 100, installment_2 = 50, installment_3 = 50
 WHERE fee_type = 'senior' AND single_amount = 120 AND installment_1 = 50;

ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS season text;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS fee_type text;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS installment_no smallint;  -- 0 = pago único; 1..3 = plazos
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS due_date date;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_fee_fields_check') THEN
    ALTER TABLE public.payments ADD CONSTRAINT payments_fee_fields_check CHECK (
      (fee_type IS NULL OR fee_type IN ('senior','federado','escuela'))
      AND (installment_no IS NULL OR installment_no BETWEEN 0 AND 3)
      AND (season IS NULL OR season ~ '^\d{4}-\d{4}$'));
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS payments_player_season_installment_unique
  ON public.payments(player_id, season, installment_no)
  WHERE player_id IS NOT NULL AND season IS NOT NULL;

CREATE OR REPLACE FUNCTION public.fee_type_for_category(_category text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN lower(COALESCE(_category, '')) ~ 's[eé]nior' THEN 'senior'
    WHEN lower(COALESCE(_category, '')) ~ '(escuela|baby.?basket|chupet|pre.?benjam)' THEN 'escuela'
    ELSE 'federado'
  END
$$;

-- Emite los 3 plazos de la temporada a los jugadores con equipo principal
-- (todos, o los indicados). Idempotente: no duplica plazos ya emitidos.
CREATE OR REPLACE FUNCTION public.emit_season_fees(_season text, _due_dates date[], _player_ids uuid[] DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _count integer := 0; _n integer; r record; fs public.fee_schedules%ROWTYPE; i integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Solo administradores' USING ERRCODE = '42501'; END IF;
  IF _season !~ '^\d{4}-\d{4}$' THEN RAISE EXCEPTION 'Temporada con formato AAAA-AAAA'; END IF;
  IF COALESCE(array_length(_due_dates, 1), 0) <> 3 THEN RAISE EXCEPTION 'Indica las 3 fechas límite'; END IF;

  FOR r IN
    SELECT p.id, p.full_name, p.family_id, public.fee_type_for_category(t.category) AS fee_type
      FROM public.players p JOIN public.teams t ON t.id = p.team_id
     WHERE _player_ids IS NULL OR p.id = ANY(_player_ids)
  LOOP
    -- Si ya eligió pago único esta temporada, no se emiten plazos.
    CONTINUE WHEN EXISTS (SELECT 1 FROM public.payments
                           WHERE player_id = r.id AND season = _season AND installment_no = 0);
    SELECT * INTO fs FROM public.fee_schedules WHERE fee_type = r.fee_type;
    CONTINUE WHEN NOT FOUND;
    FOR i IN 1..3 LOOP
      INSERT INTO public.payments (family_id, player_id, player_name, amount, period, status,
                                   season, fee_type, installment_no, due_date)
      VALUES (r.family_id, r.id, r.full_name,
              CASE i WHEN 1 THEN fs.installment_1 WHEN 2 THEN fs.installment_2 ELSE fs.installment_3 END,
              format('Temporada %s · Plazo %s/3', _season, i), 'pending',
              _season, r.fee_type, i, _due_dates[i])
      ON CONFLICT (player_id, season, installment_no)
        WHERE player_id IS NOT NULL AND season IS NOT NULL DO NOTHING;
      GET DIAGNOSTICS _n = ROW_COUNT;
      _count := _count + _n;
    END LOOP;
  END LOOP;
  RETURN _count;
END $$;

-- La familia/senior (o el admin) cambia a pago único antes del primer vencimiento.
CREATE OR REPLACE FUNCTION public.choose_single_payment(_player_id uuid, _season text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE first public.payments%ROWTYPE; fs public.fee_schedules%ROWTYPE;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.owns_player(_player_id)) THEN
    RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
  END IF;
  IF (SELECT count(*) FROM public.payments
       WHERE player_id = _player_id AND season = _season AND installment_no BETWEEN 1 AND 3
         AND status = 'pending' AND receipt_url IS NULL) <> 3 THEN
    RAISE EXCEPTION 'Solo es posible antes de pagar el primer plazo';
  END IF;
  SELECT * INTO first FROM public.payments
   WHERE player_id = _player_id AND season = _season AND installment_no = 1;
  IF current_date > first.due_date THEN RAISE EXCEPTION 'Ha vencido el plazo para elegir pago único'; END IF;
  SELECT * INTO fs FROM public.fee_schedules WHERE fee_type = first.fee_type;
  DELETE FROM public.payments
   WHERE player_id = _player_id AND season = _season AND installment_no BETWEEN 1 AND 3;
  INSERT INTO public.payments (family_id, player_id, player_name, amount, period, status,
                               season, fee_type, installment_no, due_date)
  VALUES (first.family_id, _player_id, first.player_name, fs.single_amount,
          format('Temporada %s · Pago único', _season), 'pending',
          _season, first.fee_type, 0, first.due_date);
END $$;

REVOKE ALL ON FUNCTION public.emit_season_fees(text, date[], uuid[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.choose_single_payment(uuid, text)      FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.emit_season_fees(text, date[], uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.choose_single_payment(uuid, text)      TO authenticated;

-- 5. Jugadores elegibles para "doblar" (el entrenador ya no lee todos los players en M6).
CREATE OR REPLACE FUNCTION public.list_players_for_doubling(_convocatoria_id uuid)
RETURNS TABLE (id uuid, full_name text, team_id uuid, team_name text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  IF NOT public.can_manage_convocatoria(_convocatoria_id) THEN
    RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT p.id, p.full_name, p.team_id, t.name
      FROM public.players p LEFT JOIN public.teams t ON t.id = p.team_id
     ORDER BY p.full_name;
END $$;
REVOKE ALL ON FUNCTION public.list_players_for_doubling(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_players_for_doubling(uuid) TO authenticated;

-- 6. Contraseñas temporales con caducidad (S-10).
ALTER TABLE public.provisioned_credentials
  ADD COLUMN IF NOT EXISTS expires_at timestamptz NOT NULL DEFAULT (now() + interval '14 days');

CREATE OR REPLACE FUNCTION public.purge_expired_credentials()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _n integer;
BEGIN
  IF NOT public.is_privileged_context() THEN RAISE EXCEPTION 'Solo administradores' USING ERRCODE = '42501'; END IF;
  UPDATE public.provisioned_credentials SET temp_password = NULL
   WHERE temp_password IS NOT NULL AND expires_at < now();
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n;
END $$;
REVOKE ALL ON FUNCTION public.purge_expired_credentials() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.purge_expired_credentials() TO authenticated;
