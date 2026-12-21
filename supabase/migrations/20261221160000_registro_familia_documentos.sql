-- =============================================================================
-- Registro familiar en dos pasos y documentación de toda la familia
-- (diciembre 2026, ver PRODUCT_SPEC.md §4.1 y §5).
--
--   1. Los documentos del menor (foto y documento de identidad por las dos caras)
--      se pueden aportar ya en el registro. Se guardan en el registro del menor
--      (`registrations` type = 'minor'), igual que los del adulto, y el club los
--      valida en «Validación docs.». Después se aportan o sustituyen desde
--      «Documentación» (política registrations_update_own + registrations_guard,
--      que ya existían: no hace falta ninguna política nueva).
--   2. El identificador de la familia (families_meta.reference_code) sale del
--      PRIMER hijo inscrito, no del mayor.
--   3. has_adult_pin(): saber si la familia ya creó su PIN sin gastar intentos.
--
-- Aditiva e idempotente (se puede ejecutar más de una vez). Requiere M1–M6,
-- 20261221120000_hijos_y_justificantes.sql y 20261221150000_codigo_y_plan_cuota.sql
-- (se aplica DESPUÉS de esta última: redefine compute_family_reference_code con
-- su mismo formato). Se aplica pegándola en el editor SQL de Supabase (ver
-- supabase/pendientes/README.md).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Alta de menores con sus documentos (opcionales).
--    Cada menor del payload puede traer photo_path, dni_front_path y
--    dni_back_path: rutas en la carpeta propia del usuario (Storage player-docs).
--    Los jugadores se insertan con created_at = clock_timestamp() para que el
--    orden de inscripción se conserve dentro de la misma operación (now() es
--    igual para toda la transacción) y el identificador salga del primero.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._register_family_children(
  _uid uuid, _family_id uuid, _adult_reg uuid, _children jsonb, _auth jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _child  jsonb;
  _pid    uuid;
  _path   text;
  _prefix text := _uid::text || '/';
BEGIN
  FOR _child IN SELECT * FROM jsonb_array_elements(_children) LOOP
    -- Los ficheros del menor deben estar en la carpeta del propio usuario.
    FOREACH _path IN ARRAY ARRAY[_child->>'photo_path', _child->>'dni_front_path',
                                 _child->>'dni_back_path'] LOOP
      IF NULLIF(_path, '') IS NOT NULL AND left(_path, length(_prefix)) <> _prefix THEN
        RAISE EXCEPTION 'Ruta de documento no válida';
      END IF;
    END LOOP;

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
                                  id_document_type, id_document_number, created_at)
      VALUES (_family_id, btrim(_child->>'first_name'), btrim(_child->>'last_name'),
              btrim(_child->>'first_name') || ' ' || btrim(_child->>'last_name'),
              (_child->>'birth_date')::date, NULLIF(_child->>'doc_type', ''),
              NULLIF(btrim(_child->>'doc_number'), ''), clock_timestamp())
      RETURNING id INTO _pid;
    END IF;

    INSERT INTO public.registrations (
      user_id, type, full_name, doc_type, doc_number, birth_date,
      photo_url, dni_front_url, dni_back_url,
      auth_image, auth_travel, auth_medical, auth_data_sharing,
      family_id, parent_registration_id, player_id, doc_status, requested_team_id)
    SELECT _uid, 'minor', p.full_name, COALESCE(p.id_document_type, 'DNI'), p.id_document_number, p.birth_date,
           NULLIF(_child->>'photo_path', ''), NULLIF(_child->>'dni_front_path', ''),
           NULLIF(_child->>'dni_back_path', ''),
           COALESCE((_auth->>'image')::boolean, false), COALESCE((_auth->>'travel')::boolean, false),
           COALESCE((_auth->>'medical')::boolean, false), true,
           _family_id, _adult_reg, p.id, 'pending', NULLIF(_child->>'team_id', '')::uuid
      FROM public.players p WHERE p.id = _pid;
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public._register_family_children(uuid, uuid, uuid, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Identificador de la familia: datos del PRIMER hijo inscrito (antes: el
--    mayor). Mismo formato que fijó 20261221150000_codigo_y_plan_cuota
--    («Nombre.A-AA», sin acentos ni símbolos); solo cambia el orden
--    (created_at, que _register_family_children ya fija en orden de inscripción).
--    Como en aquella migración, se recalculan TODOS los códigos (el club
--    confirma que aún no hay datos reales); después solo se recalcula cuando
--    cambia un jugador de la familia (trigger players_refresh_reference_code).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.compute_family_reference_code(_family_id uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _accents   constant text := 'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç';
  _plain     constant text := 'AAAAAEEEEIIIIOOOOOUUUUNCaaaaaeeeeiiiiooooouuuunc';
  _first     text;
  _last      text;
  _yy        text;
  base       text;
  candidate  text;
  n          int := 1;
BEGIN
  SELECT (regexp_split_to_array(btrim(COALESCE(NULLIF(btrim(p.first_name), ''), p.full_name, '')), '\s+'))[1],
         COALESCE(NULLIF(btrim(p.last_name), ''),
                  (regexp_split_to_array(btrim(COALESCE(p.full_name, '')), '\s+'))[2]),
         to_char(p.birth_date, 'YY')
    INTO _first, _last, _yy
    FROM public.players p
   WHERE p.family_id = _family_id AND p.birth_date IS NOT NULL
   ORDER BY p.created_at, p.birth_date, p.id
   LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;

  _first := regexp_replace(translate(COALESCE(_first, ''), _accents, _plain), '[^A-Za-z0-9]', '', 'g');
  _last  := regexp_replace(translate(COALESCE(_last,  ''), _accents, _plain), '[^A-Za-z0-9]', '', 'g');
  IF _first = '' THEN _first := 'Familia'; END IF;

  base := upper(left(_first, 1)) || lower(substr(_first, 2)) || '.'
          || COALESCE(NULLIF(upper(left(_last, 1)), ''), 'X') || '-' || _yy;

  candidate := base;
  WHILE EXISTS (SELECT 1 FROM public.families_meta WHERE reference_code = candidate AND id <> _family_id) LOOP
    n := n + 1;
    candidate := base || '-' || n;
  END LOOP;
  RETURN candidate;
END $$;
REVOKE ALL ON FUNCTION public.compute_family_reference_code(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.compute_family_reference_code(uuid) TO service_role;

-- Recalcular todos los códigos con el criterio nuevo (mismo procedimiento que
-- 20261221150000: se vacían primero para que la numeración -2, -3… salga por
-- antigüedad de la familia y el resultado sea igual si se vuelve a ejecutar).
UPDATE public.families_meta SET reference_code = NULL WHERE reference_code IS NOT NULL;
DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT id FROM public.families_meta ORDER BY created_at, id LOOP
    UPDATE public.families_meta
       SET reference_code = public.compute_family_reference_code(f.id)
     WHERE id = f.id;
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 3. ¿Tiene ya PIN de adultos la familia del usuario? (no cuenta como intento).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_adult_pin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.family_pins fp
      JOIN public.families_meta fm ON fm.id = fp.family_id
     WHERE fm.head_profile_id = auth.uid())
$$;
REVOKE ALL ON FUNCTION public.has_adult_pin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_adult_pin() TO authenticated;
