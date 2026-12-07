-- =============================================================================
-- M3 · Integridad referencial y de catálogo, índices, partidos.
-- =============================================================================

-- 1. Limpiar huérfanos (datos de prueba) antes de crear las FK.
DELETE FROM public.registrations r
 WHERE r.user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = r.user_id);
UPDATE public.registrations r SET family_id = NULL
 WHERE family_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.families_meta f WHERE f.id = r.family_id);
UPDATE public.registrations r SET parent_registration_id = NULL
 WHERE parent_registration_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.registrations x WHERE x.id = r.parent_registration_id);
UPDATE public.payments p SET family_id = NULL
 WHERE family_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.families_meta f WHERE f.id = p.family_id);
UPDATE public.payments p SET player_id = NULL
 WHERE player_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.players x WHERE x.id = p.player_id);
UPDATE public.provisioned_credentials c SET family_id = NULL
 WHERE family_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.families_meta f WHERE f.id = c.family_id);

-- 2. Claves foráneas.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registrations_user_id_fkey') THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registrations_family_id_fkey') THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_family_id_fkey
      FOREIGN KEY (family_id) REFERENCES public.families_meta(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registrations_parent_registration_id_fkey') THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_parent_registration_id_fkey
      FOREIGN KEY (parent_registration_id) REFERENCES public.registrations(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_family_id_fkey') THEN
    ALTER TABLE public.payments ADD CONSTRAINT payments_family_id_fkey
      FOREIGN KEY (family_id) REFERENCES public.families_meta(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_player_id_fkey') THEN
    ALTER TABLE public.payments ADD CONSTRAINT payments_player_id_fkey
      FOREIGN KEY (player_id) REFERENCES public.players(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'provisioned_credentials_family_id_fkey') THEN
    ALTER TABLE public.provisioned_credentials ADD CONSTRAINT provisioned_credentials_family_id_fkey
      FOREIGN KEY (family_id) REFERENCES public.families_meta(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 3. Catálogos (CHECK). Se crean NOT VALID y se validan después para que el
--    error, si lo hay, sea explícito.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_status_check') THEN
    ALTER TABLE public.payments ADD CONSTRAINT payments_status_check
      CHECK (status IN ('pending','paid','rejected')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registrations_type_check') THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_type_check
      CHECK (type IN ('adult','minor')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registrations_doc_type_check') THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_doc_type_check
      CHECK (doc_type IS NULL OR doc_type IN ('DNI','NIE','Pasaporte','DNI tutor')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registrations_statuses_check') THEN
    ALTER TABLE public.registrations ADD CONSTRAINT registrations_statuses_check CHECK (
      (doc_status        IS NULL OR doc_status        IN ('pending','approved','rejected')) AND
      (photo_status      IS NULL OR photo_status      IN ('pending','approved','rejected')) AND
      (dni_front_status  IS NULL OR dni_front_status  IN ('pending','approved','rejected')) AND
      (dni_back_status   IS NULL OR dni_back_status   IN ('pending','approved','rejected')) AND
      (signature_status  IS NULL OR signature_status  IN ('pending','approved','rejected')) AND
      (federativa_status IS NULL OR federativa_status IN ('pending','approved','rejected'))
    ) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'convocatorias_type_check') THEN
    ALTER TABLE public.convocatorias ADD CONSTRAINT convocatorias_type_check
      CHECK (type IN ('training','match')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'convocatoria_responses_status_check') THEN
    ALTER TABLE public.convocatoria_responses ADD CONSTRAINT convocatoria_responses_status_check
      CHECK (status IN ('pending','confirmed','problem')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attendance_status_check') THEN
    ALTER TABLE public.attendance ADD CONSTRAINT attendance_status_check CHECK (
      status IN ('present','late','absent')
      AND (absent_reason IS NULL OR absent_reason IN ('justified','unjustified'))
    ) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'matches_status_check') THEN
    ALTER TABLE public.matches ADD CONSTRAINT matches_status_check
      CHECK (status IN ('scheduled','played','cancelled')) NOT VALID;
  END IF;
END $$;

ALTER TABLE public.payments               VALIDATE CONSTRAINT payments_status_check;
ALTER TABLE public.registrations          VALIDATE CONSTRAINT registrations_type_check;
ALTER TABLE public.registrations          VALIDATE CONSTRAINT registrations_doc_type_check;
ALTER TABLE public.registrations          VALIDATE CONSTRAINT registrations_statuses_check;
ALTER TABLE public.convocatorias          VALIDATE CONSTRAINT convocatorias_type_check;
ALTER TABLE public.convocatoria_responses VALIDATE CONSTRAINT convocatoria_responses_status_check;
ALTER TABLE public.attendance             VALIDATE CONSTRAINT attendance_status_check;
ALTER TABLE public.matches                VALIDATE CONSTRAINT matches_status_check;

-- 4. matches.match_number: UNIQUE real (no parcial) para que PostgREST pueda
--    hacer upsert ON CONFLICT (match_number). Los NULL no colisionan entre sí.
DROP INDEX IF EXISTS public.matches_match_number_key;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'matches_match_number_unique') THEN
    ALTER TABLE public.matches ADD CONSTRAINT matches_match_number_unique UNIQUE (match_number);
  END IF;
END $$;

-- 5. Convocatoria ↔ partido (I-06).
ALTER TABLE public.convocatorias
  ADD COLUMN IF NOT EXISTS match_id uuid REFERENCES public.matches(id) ON DELETE SET NULL;

-- 6. Índices para las subconsultas de RLS y las consultas frecuentes.
CREATE INDEX IF NOT EXISTS players_family_id_idx              ON public.players(family_id);
CREATE INDEX IF NOT EXISTS players_team_id_idx                ON public.players(team_id);
CREATE INDEX IF NOT EXISTS coach_teams_team_idx               ON public.coach_teams(team_id);
CREATE INDEX IF NOT EXISTS convocatoria_responses_player_idx  ON public.convocatoria_responses(player_id);
CREATE INDEX IF NOT EXISTS convocatorias_team_date_idx        ON public.convocatorias(team_id, date);
CREATE INDEX IF NOT EXISTS convocatorias_match_idx            ON public.convocatorias(match_id);
-- Una familia por adulto responsable (loadFamily usa maybeSingle()).
CREATE UNIQUE INDEX IF NOT EXISTS families_meta_head_profile_unique
  ON public.families_meta(head_profile_id) WHERE head_profile_id IS NOT NULL;
