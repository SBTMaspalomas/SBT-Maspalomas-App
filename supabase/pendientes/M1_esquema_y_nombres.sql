-- =============================================================================
-- M1 · Deriva de esquema + nombre/apellidos separados + código de referencia
-- ADITIVO e IDEMPOTENTE.
-- =============================================================================

-- 1. Columnas que existen en la BD real pero no estaban versionadas.
ALTER TABLE public.families_meta ADD COLUMN IF NOT EXISTS adult_pin text;
ALTER TABLE public.profiles      ADD COLUMN IF NOT EXISTS phone text;

-- 2. Nombre y apellidos separados (players y profiles).
ALTER TABLE public.players  ADD COLUMN IF NOT EXISTS first_name text;
ALTER TABLE public.players  ADD COLUMN IF NOT EXISTS last_name  text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS first_name text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_name  text;

-- 3. Partición "Nombre Apellidos" (1ª palabra = nombre, resto = apellidos).
CREATE OR REPLACE FUNCTION public.split_full_name(_full text, OUT first_name text, OUT last_name text)
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT NULLIF(split_part(btrim(_full), ' ', 1), ''),
         NULLIF(btrim(substr(btrim(_full), length(split_part(btrim(_full), ' ', 1)) + 1)), '')
$$;

-- 4. Backfill.
UPDATE public.players
   SET first_name = (public.split_full_name(full_name)).first_name,
       last_name  = (public.split_full_name(full_name)).last_name
 WHERE first_name IS NULL;

UPDATE public.profiles
   SET first_name = (public.split_full_name(full_name)).first_name,
       last_name  = (public.split_full_name(full_name)).last_name
 WHERE first_name IS NULL AND full_name IS NOT NULL;

-- 5. players.full_name se mantiene sincronizado con first_name/last_name
--    (y viceversa si el código antiguo solo envía full_name).
CREATE OR REPLACE FUNCTION public.players_sync_names()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE s record;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF COALESCE(btrim(NEW.first_name), '') <> '' THEN
      NEW.full_name := btrim(concat_ws(' ', btrim(NEW.first_name), NULLIF(btrim(NEW.last_name), '')));
    ELSE
      SELECT * INTO s FROM public.split_full_name(NEW.full_name);
      NEW.first_name := s.first_name;
      NEW.last_name  := s.last_name;
    END IF;
  ELSIF NEW.first_name IS DISTINCT FROM OLD.first_name OR NEW.last_name IS DISTINCT FROM OLD.last_name THEN
    NEW.full_name := btrim(concat_ws(' ', btrim(NEW.first_name), NULLIF(btrim(NEW.last_name), '')));
  ELSIF NEW.full_name IS DISTINCT FROM OLD.full_name THEN
    SELECT * INTO s FROM public.split_full_name(NEW.full_name);
    NEW.first_name := s.first_name;
    NEW.last_name  := s.last_name;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS players_sync_names ON public.players;
CREATE TRIGGER players_sync_names
  BEFORE INSERT OR UPDATE ON public.players
  FOR EACH ROW EXECUTE FUNCTION public.players_sync_names();

-- 6. Código de referencia: usa nombre/apellidos y garantiza unicidad (D-08).
CREATE OR REPLACE FUNCTION public.compute_family_reference_code(_family_id uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE base text; candidate text; n int := 1;
BEGIN
  SELECT COALESCE(p.first_name, split_part(p.full_name, ' ', 1)) || '.' ||
         COALESCE(NULLIF(left(COALESCE(p.last_name, split_part(p.full_name, ' ', 2)), 1), ''), 'X') || '-' ||
         to_char(p.birth_date, 'YY')
    INTO base
    FROM public.players p
   WHERE p.family_id = _family_id AND p.birth_date IS NOT NULL
   ORDER BY p.birth_date, p.created_at
   LIMIT 1;
  IF base IS NULL THEN RETURN NULL; END IF;
  candidate := base;
  WHILE EXISTS (SELECT 1 FROM public.families_meta WHERE reference_code = candidate AND id <> _family_id) LOOP
    n := n + 1;
    candidate := base || '-' || n;
  END LOOP;
  RETURN candidate;
END $$;

-- Refresca la familia nueva Y la antigua cuando un jugador cambia de familia.
CREATE OR REPLACE FUNCTION public.refresh_family_reference_code()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE fid uuid;
BEGIN
  FOREACH fid IN ARRAY ARRAY[
    CASE WHEN TG_OP <> 'DELETE' THEN NEW.family_id END,
    CASE WHEN TG_OP <> 'INSERT' THEN OLD.family_id END
  ] LOOP
    IF fid IS NOT NULL THEN
      UPDATE public.families_meta
         SET reference_code = public.compute_family_reference_code(fid)
       WHERE id = fid;
    END IF;
  END LOOP;
  RETURN NULL;
END $$;

-- Solo se dispara cuando cambian columnas que influyen en el código.
DROP TRIGGER IF EXISTS players_refresh_reference_code ON public.players;
CREATE TRIGGER players_refresh_reference_code
  AFTER INSERT OR DELETE OR UPDATE OF family_id, birth_date, first_name, last_name, full_name
  ON public.players
  FOR EACH ROW EXECUTE FUNCTION public.refresh_family_reference_code();
