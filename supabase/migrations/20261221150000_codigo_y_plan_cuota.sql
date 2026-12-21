-- =============================================================================
-- «Detalles a valorar» del club (2026-12-21), decisiones 5 y 8a.
--
--   5  · Identificador de familia con el formato «Nombre.A-AA»: nombre del
--        hijo/a mayor con la inicial en mayúscula y el resto en minúsculas,
--        inicial del apellido en mayúscula y año de nacimiento. Sin acentos ni
--        símbolos (el mismo criterio que los usuarios que crea el club en la
--        Edge Function admin-provision-parents). Se recalculan TODOS los
--        códigos (el club confirma que aún no hay datos reales).
--   8a · Tipo de cuota (tres pagos o pago único) elegido y CONFIRMADO por la
--        familia / el senior. Tras confirmarlo, la familia ya no lo cambia; el
--        admin puede cambiarlo en cualquier momento.
--          - Tabla payment_plans (una fila por jugador y temporada).
--          - RPC choose_payment_plan, que sustituye a choose_single_payment.
--          - emit_season_fees no vuelve a emitir plazos si el plan es único.
--          - add_payment_receipt exige el tipo de cuota confirmado.
--
-- Requiere M1–M6 (supabase/pendientes) y 20261221120000_hijos_y_justificantes.
-- Independiente de 20261221130000_calendarios y 20261221140000_avisos_horario.
-- Idempotente: se puede ejecutar más de una vez.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 5. Código de familia «Nombre.A-AA»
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
   ORDER BY p.birth_date, p.created_at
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

-- Recalcular todos los códigos con el formato nuevo. Primero se vacían para
-- que la numeración de duplicados (-2, -3…) salga por orden de antigüedad y
-- el resultado sea el mismo si se vuelve a ejecutar.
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
-- 8a. Tipo de cuota confirmado
-- -----------------------------------------------------------------------------
-- Una fila = tipo de cuota confirmado para ese jugador y temporada. Sin fila,
-- la familia aún no ha elegido (ve los plazos emitidos como provisionales).
-- installment_due_dates guarda las fechas de los tres plazos al pasar a pago
-- único, para poder volver a tres pagos con las mismas fechas.
CREATE TABLE IF NOT EXISTS public.payment_plans (
  player_id             uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  season                text NOT NULL,
  plan                  text NOT NULL CHECK (plan IN ('installments', 'single')),
  installment_due_dates date[],
  confirmed_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  confirmed_at          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, season)
);

ALTER TABLE public.payment_plans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.payment_plans FROM anon, authenticated;
GRANT SELECT ON public.payment_plans TO authenticated;
GRANT ALL ON public.payment_plans TO service_role;

-- Lectura: admin todo; familia / senior, lo de sus jugadores. Sin políticas de
-- escritura: solo se escribe mediante choose_payment_plan.
DROP POLICY IF EXISTS "payment_plans_select" ON public.payment_plans;
CREATE POLICY "payment_plans_select" ON public.payment_plans FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.owns_player(player_id));

-- Elegir / cambiar el tipo de cuota de un jugador en una temporada.
--   · Familia / senior: solo una vez (después queda bloqueado). El pago único
--     solo se puede elegir con los tres plazos sin pagar ni justificante y
--     antes de que venza el primero.
--   · Admin: en cualquier momento. Lo ya pagado se respeta: al pasar a pago
--     único se descuenta de su importe; no se puede pasar a tres pagos si el
--     pago único ya está pagado.
--   · Nadie puede cambiarlo con un justificante pendiente de revisar.
CREATE OR REPLACE FUNCTION public.choose_payment_plan(_player_id uuid, _season text, _plan text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _is_admin boolean := public.has_role(auth.uid(), 'admin');
  _ref      public.payments%ROWTYPE;
  _single   public.payments%ROWTYPE;
  _first    public.payments%ROWTYPE;
  fs        public.fee_schedules%ROWTYPE;
  _current  text;
  _dates    date[];
  _paid     numeric;
  _due      date;
  i         integer;
BEGIN
  IF NOT (_is_admin OR public.owns_player(_player_id)) THEN
    RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
  END IF;
  IF _plan IS NULL OR _plan NOT IN ('installments', 'single') THEN
    RAISE EXCEPTION 'Tipo de cuota no válido';
  END IF;

  -- Bloquea las cuotas de ese jugador y temporada (evita dos cambios a la vez).
  PERFORM 1 FROM public.payments
   WHERE player_id = _player_id AND season = _season AND installment_no BETWEEN 0 AND 3
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Aún no se han emitido las cuotas de esta temporada';
  END IF;

  IF NOT _is_admin AND EXISTS (SELECT 1 FROM public.payment_plans
                                WHERE player_id = _player_id AND season = _season) THEN
    RAISE EXCEPTION 'Ya has confirmado el tipo de cuota. Si necesitas cambiarlo, contacta con el club'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO _ref FROM public.payments
   WHERE player_id = _player_id AND season = _season AND installment_no BETWEEN 0 AND 3
   ORDER BY installment_no LIMIT 1;
  SELECT * INTO fs FROM public.fee_schedules WHERE fee_type = _ref.fee_type;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No hay importes configurados para este tipo de cuota';
  END IF;

  SELECT plan, installment_due_dates INTO _current, _dates
    FROM public.payment_plans WHERE player_id = _player_id AND season = _season;
  _current := COALESCE(_current,
    CASE WHEN EXISTS (SELECT 1 FROM public.payments
                       WHERE player_id = _player_id AND season = _season AND installment_no = 0)
         THEN 'single' ELSE 'installments' END);

  IF _current <> _plan THEN
    IF EXISTS (SELECT 1 FROM public.payments
                WHERE player_id = _player_id AND season = _season AND installment_no BETWEEN 0 AND 3
                  AND status = 'pending' AND receipt_url IS NOT NULL) THEN
      RAISE EXCEPTION 'Hay un justificante pendiente de revisar: valídalo o recházalo antes de cambiar el tipo de cuota';
    END IF;

    IF _plan = 'single' THEN
      SELECT * INTO _first FROM public.payments
       WHERE player_id = _player_id AND season = _season AND installment_no = 1;
      IF NOT _is_admin THEN
        IF (SELECT count(*) FROM public.payments
             WHERE player_id = _player_id AND season = _season AND installment_no BETWEEN 1 AND 3
               AND status = 'pending' AND receipt_url IS NULL) <> 3 THEN
          RAISE EXCEPTION 'Solo es posible antes de pagar el primer plazo';
        END IF;
        IF current_date > _first.due_date THEN
          RAISE EXCEPTION 'Ha vencido el plazo para elegir pago único';
        END IF;
      END IF;

      SELECT array_agg(due_date ORDER BY installment_no) INTO _dates
        FROM public.payments
       WHERE player_id = _player_id AND season = _season AND installment_no BETWEEN 1 AND 3;
      SELECT COALESCE(sum(amount), 0) INTO _paid
        FROM public.payments
       WHERE player_id = _player_id AND season = _season AND installment_no BETWEEN 1 AND 3
         AND status = 'paid';
      SELECT min(due_date) INTO _due
        FROM public.payments
       WHERE player_id = _player_id AND season = _season AND installment_no BETWEEN 1 AND 3
         AND status <> 'paid';

      DELETE FROM public.payments
       WHERE player_id = _player_id AND season = _season AND installment_no BETWEEN 1 AND 3
         AND status <> 'paid';
      IF fs.single_amount - _paid > 0 THEN
        INSERT INTO public.payments (family_id, player_id, player_name, amount, period, status,
                                     season, fee_type, installment_no, due_date)
        VALUES (_ref.family_id, _player_id, _ref.player_name, fs.single_amount - _paid,
                CASE WHEN _paid > 0
                     THEN format('Temporada %s · Pago único (descontado lo ya pagado)', _season)
                     ELSE format('Temporada %s · Pago único', _season) END,
                'pending', _season, _ref.fee_type, 0, COALESCE(_due, _first.due_date));
      END IF;
    ELSE
      SELECT * INTO _single FROM public.payments
       WHERE player_id = _player_id AND season = _season AND installment_no = 0;
      IF FOUND AND _single.status = 'paid' THEN
        RAISE EXCEPTION 'El pago único ya está pagado; no se puede pasar a tres pagos';
      END IF;
      IF COALESCE(array_length(_dates, 1), 0) <> 3 THEN
        RAISE EXCEPTION 'No constan las fechas de los tres plazos de esta temporada';
      END IF;

      DELETE FROM public.payments
       WHERE player_id = _player_id AND season = _season AND installment_no = 0;
      -- Los plazos ya pagados (si los había) se conservan.
      FOR i IN 1..3 LOOP
        INSERT INTO public.payments (family_id, player_id, player_name, amount, period, status,
                                     season, fee_type, installment_no, due_date)
        VALUES (_ref.family_id, _player_id, _ref.player_name,
                CASE i WHEN 1 THEN fs.installment_1 WHEN 2 THEN fs.installment_2 ELSE fs.installment_3 END,
                format('Temporada %s · Plazo %s/3', _season, i), 'pending',
                _season, _ref.fee_type, i, _dates[i])
        ON CONFLICT (player_id, season, installment_no)
          WHERE player_id IS NOT NULL AND season IS NOT NULL DO NOTHING;
      END LOOP;
    END IF;
  END IF;

  INSERT INTO public.payment_plans (player_id, season, plan, installment_due_dates, confirmed_by, confirmed_at)
  VALUES (_player_id, _season, _plan, _dates, auth.uid(), now())
  ON CONFLICT (player_id, season) DO UPDATE
    SET plan                  = EXCLUDED.plan,
        installment_due_dates = COALESCE(EXCLUDED.installment_due_dates,
                                         public.payment_plans.installment_due_dates),
        confirmed_by          = EXCLUDED.confirmed_by,
        confirmed_at          = EXCLUDED.confirmed_at;
END $$;
REVOKE ALL ON FUNCTION public.choose_payment_plan(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.choose_payment_plan(uuid, text, text) TO authenticated;

-- Sustituida por choose_payment_plan.
DROP FUNCTION IF EXISTS public.choose_single_payment(uuid, text);

-- Emisión (M5): tampoco se emiten plazos si el tipo confirmado es pago único
-- (aunque ya no quede fila de pago único porque lo pagado lo cubría).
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
                           WHERE player_id = r.id AND season = _season AND installment_no = 0)
              OR EXISTS (SELECT 1 FROM public.payment_plans
                          WHERE player_id = r.id AND season = _season AND plan = 'single');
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
REVOKE ALL ON FUNCTION public.emit_season_fees(text, date[], uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.emit_season_fees(text, date[], uuid[]) TO authenticated;

-- Justificantes (20261221120000): además, en las cuotas de temporada hay que
-- haber confirmado antes el tipo de cuota.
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
  IF _pay.player_id IS NOT NULL AND _pay.season IS NOT NULL AND _pay.installment_no IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.payment_plans
                      WHERE player_id = _pay.player_id AND season = _pay.season) THEN
    RAISE EXCEPTION 'Antes de enviar el justificante, confirma el tipo de cuota' USING ERRCODE = '42501';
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
