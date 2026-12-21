-- =============================================================================
-- Detalles a valorar (diciembre 2026):
--   7c · Añadir hijos/as después del registro, sin repetir los datos del adulto.
--   8c · Historial de justificantes de pago que la familia no puede modificar.
--
-- Aditiva e idempotente (se puede volver a ejecutar). Se aplica igual que M1–M6:
-- pegándola en el editor SQL de Supabase (ver supabase/pendientes/README.md).
-- Requiere M1–M6 aplicadas.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Alta de menores: lógica común al registro inicial y a «Añadir hijo/a».
--    Función interna (no la llama el cliente): la usan complete_registration y
--    add_family_children, ambas SECURITY DEFINER, tras sus propias comprobaciones.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._register_family_children(
  _uid uuid, _family_id uuid, _adult_reg uuid, _children jsonb, _auth jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _child jsonb;
  _pid   uuid;
BEGIN
  FOR _child IN SELECT * FROM jsonb_array_elements(_children) LOOP
    _pid := NULL;
    IF NULLIF(_child->>'existing_player_id', '') IS NOT NULL THEN
      SELECT id INTO _pid FROM public.players
       WHERE id = (_child->>'existing_player_id')::uuid AND family_id = _family_id;
      IF _pid IS NULL THEN RAISE EXCEPTION 'El jugador indicado no pertenece a tu familia'; END IF;
      IF EXISTS (SELECT 1 FROM public.registrations WHERE player_id = _pid AND type = 'minor') THEN
        RAISE EXCEPTION 'Ese menor ya está registrado';
      END IF;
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

END $$;
REVOKE ALL ON FUNCTION public._register_family_children(uuid, uuid, uuid, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. complete_registration: idéntica a la de M5, salvo que el alta de menores
--    se delega en _register_family_children (que además impide registrar dos
--    veces a un menor que ya existía en la familia).
-- -----------------------------------------------------------------------------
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
    PERFORM public._register_family_children(_uid, _family_id, _adult_reg,
                                             COALESCE(_payload->'children', '[]'::jsonb), _auth);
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

-- -----------------------------------------------------------------------------
-- 3. add_family_children: el adulto responsable ya registrado inscribe a más
--    hijos/as. Reutiliza su registro de adulto (datos, documentos y firma).
--    Payload: { "children": [ { first_name, last_name, birth_date, doc_type,
--               doc_number, team_id } ], "authorizations": { image, travel,
--               medical, data_sharing } }
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.add_family_children(_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid       uuid  := auth.uid();
  _auth      jsonb := COALESCE(_payload -> 'authorizations', '{}'::jsonb);
  _children  jsonb := COALESCE(_payload -> 'children', '[]'::jsonb);
  _family_id uuid;
  _adult_reg uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'No autenticado' USING ERRCODE = '42501'; END IF;
  SELECT id INTO _family_id FROM public.families_meta WHERE head_profile_id = _uid;
  SELECT id INTO _adult_reg FROM public.registrations
   WHERE user_id = _uid AND type = 'adult' AND family_id IS NOT DISTINCT FROM _family_id
   ORDER BY created_at LIMIT 1;
  IF _family_id IS NULL OR _adult_reg IS NULL THEN
    RAISE EXCEPTION 'Primero debes completar tu registro como adulto responsable'
      USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(_children) <> 'array' OR jsonb_array_length(_children) = 0 THEN
    RAISE EXCEPTION 'Añade al menos un menor';
  END IF;
  IF NOT COALESCE((_auth->>'data_sharing')::boolean, false) THEN
    RAISE EXCEPTION 'Debes aceptar la autorización de cesión de datos';
  END IF;

  PERFORM public._register_family_children(_uid, _family_id, _adult_reg, _children, _auth);
  RETURN jsonb_build_object('family_id', _family_id, 'added', jsonb_array_length(_children));
END $$;
REVOKE ALL ON FUNCTION public.add_family_children(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_family_children(jsonb) TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. Justificantes de pago: historial de solo lectura para la familia.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_receipts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id  uuid NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  file_path   text NOT NULL,
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payment_receipts_payment_idx
  ON public.payment_receipts(payment_id, created_at);

ALTER TABLE public.payment_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.payment_receipts FROM anon, authenticated;
GRANT SELECT ON public.payment_receipts TO authenticated;
GRANT ALL ON public.payment_receipts TO service_role;

-- Lectura: el admin todo; la familia / el senior, los de sus cuotas (mismo
-- criterio que payments_select_own). Sin políticas de escritura: solo se
-- añaden mediante add_payment_receipt y nadie (salvo service_role) los cambia.
DROP POLICY IF EXISTS "payment_receipts_select" ON public.payment_receipts;
CREATE POLICY "payment_receipts_select" ON public.payment_receipts FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.payments pay
       WHERE pay.id = payment_receipts.payment_id
         AND (pay.family_id IN (SELECT id FROM public.families_meta WHERE head_profile_id = auth.uid())
              OR pay.player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())))
  );

-- Historial inicial con los justificantes ya subidos.
INSERT INTO public.payment_receipts (payment_id, file_path, uploaded_by, created_at)
SELECT pay.id, public.player_doc_path(pay.receipt_url),
       CASE WHEN split_part(public.player_doc_path(pay.receipt_url), '/', 1)
                 ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
             AND EXISTS (SELECT 1 FROM auth.users u
                          WHERE u.id::text = split_part(public.player_doc_path(pay.receipt_url), '/', 1))
            THEN split_part(public.player_doc_path(pay.receipt_url), '/', 1)::uuid END,
       pay.created_at
  FROM public.payments pay
 WHERE pay.receipt_url IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.payment_receipts r WHERE r.payment_id = pay.id);

-- Subir un justificante: solo a una cuota propia, no pagada, y si no hay otro
-- en revisión (se permite uno nuevo cuando el club rechazó el anterior).
CREATE OR REPLACE FUNCTION public.add_payment_receipt(_payment_id uuid, _path text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _pay public.payments%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No autenticado' USING ERRCODE = '42501'; END IF;
  SELECT * INTO _pay FROM public.payments WHERE id = _payment_id FOR UPDATE;
  IF NOT FOUND OR NOT (
       _pay.family_id IN (SELECT id FROM public.families_meta WHERE head_profile_id = auth.uid())
       OR _pay.player_id IN (SELECT id FROM public.players WHERE user_id = auth.uid())) THEN
    RAISE EXCEPTION 'Esta cuota no es tuya' USING ERRCODE = '42501';
  END IF;
  IF _pay.status = 'paid' THEN
    RAISE EXCEPTION 'Esta cuota ya está pagada' USING ERRCODE = '42501';
  END IF;
  IF _pay.receipt_url IS NOT NULL AND _pay.status <> 'rejected' THEN
    RAISE EXCEPTION 'Ya has enviado un justificante para esta cuota; el club lo está revisando'
      USING ERRCODE = '42501';
  END IF;
  IF NULLIF(_path, '') IS NULL
     OR left(_path, length(auth.uid()::text || '/payments/')) <> auth.uid()::text || '/payments/' THEN
    RAISE EXCEPTION 'Ruta de justificante no válida' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.payment_receipts (payment_id, file_path, uploaded_by)
  VALUES (_payment_id, _path, auth.uid());
  -- payments_guard deja la cuota en 'pending' (a revisar por el club).
  UPDATE public.payments SET receipt_url = _path WHERE id = _payment_id;
END $$;
REVOKE ALL ON FUNCTION public.add_payment_receipt(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_payment_receipt(uuid, text) TO authenticated;

-- La familia ya no actualiza la cuota directamente: solo por add_payment_receipt
-- (así no puede sustituir un justificante). El admin sigue con payments_admin_all.
DROP POLICY IF EXISTS "payments_update_own" ON public.payments;

-- Los ficheros de justificantes no se pueden sobrescribir en Storage. El resto
-- de la carpeta propia (p. ej. avatares) se sigue pudiendo actualizar.
DROP POLICY IF EXISTS "player_docs_update_own_folder" ON storage.objects;
CREATE POLICY "player_docs_update_own_folder"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'player-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND COALESCE((storage.foldername(name))[2], '') <> 'payments'
  )
  WITH CHECK (
    bucket_id = 'player-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND COALESCE((storage.foldername(name))[2], '') <> 'payments'
  );
