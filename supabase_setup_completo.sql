-- =============================================================================
-- DEMOLOGIA / CARNAMAL HUB — SQL COMPLETO DO SUPABASE (NÃO-DESTRUTIVO)
-- =============================================================================
-- Cole tudo no SQL Editor do seu projeto Supabase e clique em RUN.
-- 100% idempotente: pode ser executado várias vezes sem apagar fichas,
-- músicas, criaturas, notas ou documentos existentes.
-- Ao final, executa automaticamente o TESTE DO SUPABASE listando o status
-- de todas as tabelas, funções RPC, Storage e Realtime.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =============================================================================
-- 1. TABELA PRINCIPAL: public.players (Fichas, Estado do Mestre, Grid, Chat,
--    Handouts, Caderno de Campo, Cenas, Tema, Soundboard, Minigames)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.players (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.players REPLICA IDENTITY FULL;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'players_id_length_safe_chk'
      AND conrelid = 'public.players'::regclass
  ) THEN
    ALTER TABLE public.players
      ADD CONSTRAINT players_id_length_safe_chk
      CHECK (char_length(id) > 0 AND char_length(id) <= 128) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'players_data_is_object_chk'
      AND conrelid = 'public.players'::regclass
  ) THEN
    ALTER TABLE public.players
      ADD CONSTRAINT players_data_is_object_chk
      CHECK (data IS NULL OR jsonb_typeof(data) = 'object') NOT VALID;
  END IF;
END
$$;

DROP POLICY IF EXISTS "Permitir leitura pública" ON public.players;
DROP POLICY IF EXISTS "Permitir inserção pública" ON public.players;
DROP POLICY IF EXISTS "Permitir atualização pública" ON public.players;
DROP POLICY IF EXISTS "Permitir delete publico" ON public.players;
DROP POLICY IF EXISTS "enable_read_all" ON public.players;
DROP POLICY IF EXISTS "enable_insert_all" ON public.players;
DROP POLICY IF EXISTS "enable_update_all" ON public.players;
DROP POLICY IF EXISTS "enable_delete_all" ON public.players;
DROP POLICY IF EXISTS "demologia_safe_read_policy" ON public.players;
DROP POLICY IF EXISTS "demologia_safe_insert_policy" ON public.players;
DROP POLICY IF EXISTS "demologia_safe_update_policy" ON public.players;
DROP POLICY IF EXISTS "demologia_safe_delete_policy" ON public.players;

CREATE POLICY "demologia_safe_read_policy"
  ON public.players FOR SELECT
  USING (true);

CREATE POLICY "demologia_safe_insert_policy"
  ON public.players FOR INSERT
  WITH CHECK (
    char_length(id) > 0
    AND char_length(id) <= 128
    AND (data IS NULL OR jsonb_typeof(data) = 'object')
  );

CREATE POLICY "demologia_safe_update_policy"
  ON public.players FOR UPDATE
  USING (true)
  WITH CHECK (
    char_length(id) > 0
    AND char_length(id) <= 128
    AND (data IS NULL OR jsonb_typeof(data) = 'object')
  );

CREATE POLICY "demologia_safe_delete_policy"
  ON public.players FOR DELETE
  USING (
    id NOT IN (
      'MASTER_STATE',
      'MASTER_EVENTS',
      'HANDOUTS_MASTER',
      'HANDOUTS_SHARED',
      'TABLETOP_GRID',
      'CADERNO_CAMPO_SHARED',
      'SCENE_BACKGROUND_GLOBAL'
    )
  );

GRANT ALL ON TABLE public.players TO anon, authenticated, service_role;

-- =============================================================================
-- 2. SISTEMA SINCRONIZADO DE MÚSICA (OST): playback_state, tracks, server_now()
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.playback_state (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id TEXT NOT NULL UNIQUE,
  track_url TEXT,
  started_at TIMESTAMPTZ,
  is_playing BOOLEAN NOT NULL DEFAULT false,
  paused_position FLOAT NOT NULL DEFAULT 0,
  volume FLOAT NOT NULL DEFAULT 1.0,
  loop BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_playback_state_room
  ON public.playback_state (room_id);

CREATE TABLE IF NOT EXISTS public.tracks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id TEXT NOT NULL,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('upload', 'link')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tracks_room
  ON public.tracks (room_id);

CREATE INDEX IF NOT EXISTS idx_tracks_created
  ON public.tracks (created_at DESC);

CREATE OR REPLACE FUNCTION public.server_now()
RETURNS TIMESTAMPTZ
LANGUAGE sql
STABLE
AS $$
  SELECT clock_timestamp();
$$;

ALTER TABLE public.playback_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_read_playback_state" ON public.playback_state;
DROP POLICY IF EXISTS "allow_insert_playback_state" ON public.playback_state;
DROP POLICY IF EXISTS "allow_update_playback_state" ON public.playback_state;
DROP POLICY IF EXISTS "allow_delete_playback_state" ON public.playback_state;

CREATE POLICY "allow_read_playback_state" ON public.playback_state FOR SELECT USING (true);
CREATE POLICY "allow_insert_playback_state" ON public.playback_state FOR INSERT WITH CHECK (true);
CREATE POLICY "allow_update_playback_state" ON public.playback_state FOR UPDATE USING (true);
CREATE POLICY "allow_delete_playback_state" ON public.playback_state FOR DELETE USING (true);

DROP POLICY IF EXISTS "allow_read_tracks" ON public.tracks;
DROP POLICY IF EXISTS "allow_insert_tracks" ON public.tracks;
DROP POLICY IF EXISTS "allow_update_tracks" ON public.tracks;
DROP POLICY IF EXISTS "allow_delete_tracks" ON public.tracks;

CREATE POLICY "allow_read_tracks" ON public.tracks FOR SELECT USING (true);
CREATE POLICY "allow_insert_tracks" ON public.tracks FOR INSERT WITH CHECK (true);
CREATE POLICY "allow_update_tracks" ON public.tracks FOR UPDATE USING (true);
CREATE POLICY "allow_delete_tracks" ON public.tracks FOR DELETE USING (true);

GRANT ALL ON TABLE public.playback_state TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.tracks TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.server_now() TO anon, authenticated, service_role;

-- =============================================================================
-- 3. ANOTAÇÕES PRIVADAS DO MESTRE: public.master_notes
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.master_notes (
  id TEXT PRIMARY KEY CHECK (char_length(id) > 0 AND char_length(id) <= 128),
  master_id TEXT NOT NULL CHECK (char_length(master_id) > 0 AND char_length(master_id) <= 128),
  title TEXT NOT NULL DEFAULT 'Nova anotação' CHECK (char_length(title) <= 200),
  content TEXT NOT NULL DEFAULT '',
  preview TEXT GENERATED ALWAYS AS (
    left(trim(regexp_replace(content, E'[\\r\\n\\t]+', ' ', 'g')), 140)
  ) STORED,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_master_notes_master_updated
  ON public.master_notes (master_id, updated_at DESC);

ALTER TABLE public.master_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "master_notes_select_policy" ON public.master_notes;
DROP POLICY IF EXISTS "master_notes_insert_policy" ON public.master_notes;
DROP POLICY IF EXISTS "master_notes_update_policy" ON public.master_notes;
DROP POLICY IF EXISTS "master_notes_delete_policy" ON public.master_notes;

CREATE POLICY "master_notes_select_policy"
  ON public.master_notes FOR SELECT
  USING ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL);

CREATE POLICY "master_notes_insert_policy"
  ON public.master_notes FOR INSERT
  WITH CHECK (
    char_length(id) > 0 AND char_length(id) <= 128
    AND char_length(master_id) > 0 AND char_length(master_id) <= 128
    AND char_length(title) <= 200
    AND ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL)
  );

CREATE POLICY "master_notes_update_policy"
  ON public.master_notes FOR UPDATE
  USING ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL)
  WITH CHECK (
    char_length(master_id) > 0 AND char_length(master_id) <= 128
    AND char_length(title) <= 200
    AND ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL)
  );

CREATE POLICY "master_notes_delete_policy"
  ON public.master_notes FOR DELETE
  USING ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.master_notes TO anon, authenticated;
GRANT ALL ON TABLE public.master_notes TO service_role;

-- =============================================================================
-- 4. BIBLIOTECA DE CRIATURAS DO MESTRE: folders, creatures (v2), skills
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.master_creature_folders (
  id TEXT PRIMARY KEY CHECK (char_length(id) > 0 AND char_length(id) <= 128),
  master_id TEXT NOT NULL CHECK (char_length(master_id) > 0 AND char_length(master_id) <= 128),
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0 AND char_length(name) <= 80),
  parent_id TEXT NULL REFERENCES public.master_creature_folders(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_master_creature_folders_master
  ON public.master_creature_folders (master_id, name);

CREATE TABLE IF NOT EXISTS public.master_creatures (
  id TEXT PRIMARY KEY CHECK (char_length(id) > 0 AND char_length(id) <= 128),
  master_id TEXT NOT NULL CHECK (char_length(master_id) > 0 AND char_length(master_id) <= 128),
  folder_id TEXT NULL REFERENCES public.master_creature_folders(id) ON DELETE SET NULL,
  name TEXT NOT NULL DEFAULT 'Nova Criatura' CHECK (char_length(name) <= 140),
  description TEXT NOT NULL DEFAULT '',
  description_preview TEXT GENERATED ALWAYS AS (
    left(trim(regexp_replace(description, E'[\\r\\n\\t]+', ' ', 'g')), 140)
  ) STORED,
  variables JSONB NOT NULL DEFAULT '{"VIT":1,"AGL":1,"FOR":1,"OCU":1,"INT":1,"SAN":1}'::jsonb,
  hp_max INTEGER NOT NULL DEFAULT 26 CHECK (hp_max >= 1),
  pe_max INTEGER NOT NULL DEFAULT 10 CHECK (pe_max >= 0),
  sm_max INTEGER NOT NULL DEFAULT 34 CHECK (sm_max >= 1),
  skills_count INTEGER NOT NULL DEFAULT 0 CHECK (skills_count >= 0),
  legacy_extra_id TEXT NULL,
  lv INTEGER NOT NULL DEFAULT 1 CHECK (lv >= 1),
  affiliations JSONB NOT NULL DEFAULT '[]'::jsonb,
  rituals JSONB NOT NULL DEFAULT '[]'::jsonb,
  modes JSONB NOT NULL DEFAULT '[]'::jsonb,
  sheet_blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
  sheet_version INTEGER NOT NULL DEFAULT 2,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.master_creatures
  ADD COLUMN IF NOT EXISTS lv INTEGER NOT NULL DEFAULT 1 CHECK (lv >= 1),
  ADD COLUMN IF NOT EXISTS affiliations JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS rituals JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS modes JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS sheet_blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS sheet_version INTEGER NOT NULL DEFAULT 2;

CREATE INDEX IF NOT EXISTS idx_master_creatures_master_updated
  ON public.master_creatures (master_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_master_creatures_master_folder
  ON public.master_creatures (master_id, folder_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_master_creatures_legacy_dedup
  ON public.master_creatures (master_id, legacy_extra_id)
  WHERE legacy_extra_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.master_creature_skills (
  id TEXT PRIMARY KEY CHECK (char_length(id) > 0 AND char_length(id) <= 128),
  creature_id TEXT NOT NULL REFERENCES public.master_creatures(id) ON DELETE CASCADE,
  master_id TEXT NOT NULL CHECK (char_length(master_id) > 0 AND char_length(master_id) <= 128),
  ownership TEXT NOT NULL CHECK (ownership IN ('exclusive', 'linked')),
  library_skill_id TEXT NULL,
  skill_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_master_creature_skills_creature
  ON public.master_creature_skills (creature_id, position);

ALTER TABLE public.master_creature_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.master_creatures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.master_creature_skills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "master_creature_folders_select" ON public.master_creature_folders;
DROP POLICY IF EXISTS "master_creature_folders_insert" ON public.master_creature_folders;
DROP POLICY IF EXISTS "master_creature_folders_update" ON public.master_creature_folders;
DROP POLICY IF EXISTS "master_creature_folders_delete" ON public.master_creature_folders;

CREATE POLICY "master_creature_folders_select" ON public.master_creature_folders FOR SELECT
  USING ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL);
CREATE POLICY "master_creature_folders_insert" ON public.master_creature_folders FOR INSERT
  WITH CHECK ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL);
CREATE POLICY "master_creature_folders_update" ON public.master_creature_folders FOR UPDATE
  USING ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL)
  WITH CHECK ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL);
CREATE POLICY "master_creature_folders_delete" ON public.master_creature_folders FOR DELETE
  USING ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL);

DROP POLICY IF EXISTS "master_creatures_select" ON public.master_creatures;
DROP POLICY IF EXISTS "master_creatures_insert" ON public.master_creatures;
DROP POLICY IF EXISTS "master_creatures_update" ON public.master_creatures;
DROP POLICY IF EXISTS "master_creatures_delete" ON public.master_creatures;

CREATE POLICY "master_creatures_select" ON public.master_creatures FOR SELECT
  USING ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL);
CREATE POLICY "master_creatures_insert" ON public.master_creatures FOR INSERT
  WITH CHECK ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL);
CREATE POLICY "master_creatures_update" ON public.master_creatures FOR UPDATE
  USING ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL)
  WITH CHECK ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL);
CREATE POLICY "master_creatures_delete" ON public.master_creatures FOR DELETE
  USING ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL);

DROP POLICY IF EXISTS "master_creature_skills_select" ON public.master_creature_skills;
DROP POLICY IF EXISTS "master_creature_skills_insert" ON public.master_creature_skills;
DROP POLICY IF EXISTS "master_creature_skills_update" ON public.master_creature_skills;
DROP POLICY IF EXISTS "master_creature_skills_delete" ON public.master_creature_skills;

CREATE POLICY "master_creature_skills_select" ON public.master_creature_skills FOR SELECT
  USING ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL);
CREATE POLICY "master_creature_skills_insert" ON public.master_creature_skills FOR INSERT
  WITH CHECK ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL);
CREATE POLICY "master_creature_skills_update" ON public.master_creature_skills FOR UPDATE
  USING ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL)
  WITH CHECK ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL);
CREATE POLICY "master_creature_skills_delete" ON public.master_creature_skills FOR DELETE
  USING ((auth.uid() IS NOT NULL AND master_id = auth.uid()::text) OR auth.uid() IS NULL);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.master_creature_folders TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.master_creatures TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.master_creature_skills TO anon, authenticated;
GRANT ALL ON TABLE public.master_creature_folders TO service_role;
GRANT ALL ON TABLE public.master_creatures TO service_role;
GRANT ALL ON TABLE public.master_creature_skills TO service_role;

-- =============================================================================
-- 5. CRIAÇÕES A4 DO MESTRE: public.master_creations
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.master_creations (
  id TEXT PRIMARY KEY,
  master_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT 'Novo Documento A4',
  page_background TEXT NOT NULL DEFAULT '#0d0d12',
  page_border_color TEXT NOT NULL DEFAULT '#242430',
  elements JSONB NOT NULL DEFAULT '[]'::jsonb,
  elements_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_master_creations_master_updated
  ON public.master_creations (master_id, updated_at DESC);

ALTER TABLE public.master_creations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "master_creations_access" ON public.master_creations;
CREATE POLICY "master_creations_access"
  ON public.master_creations FOR ALL
  USING (true)
  WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.master_creations TO anon, authenticated;
GRANT ALL ON TABLE public.master_creations TO service_role;

-- =============================================================================
-- 6. PAUSE DE SESSÃO & ENQUETES EM TEMPO REAL (Tabelas + RPCs Validadas)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.tabletop_session_pauses (
  room_id TEXT PRIMARY KEY CHECK (char_length(room_id) > 0 AND char_length(room_id) <= 64),
  master_id TEXT NOT NULL CHECK (char_length(master_id) > 0 AND char_length(master_id) <= 128),
  master_session_hash TEXT NOT NULL CHECK (char_length(master_session_hash) >= 16),
  is_active BOOLEAN NOT NULL DEFAULT false,
  message TEXT NOT NULL DEFAULT '' CHECK (char_length(message) <= 300),
  allowed_settings JSONB NOT NULL DEFAULT '{"audio":true,"notifications":false,"visual":false}'::jsonb,
  allowed_minigames JSONB NOT NULL DEFAULT '[]'::jsonb,
  activated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tabletop_session_polls (
  id TEXT PRIMARY KEY CHECK (char_length(id) > 0 AND char_length(id) <= 64),
  room_id TEXT NOT NULL CHECK (char_length(room_id) > 0 AND char_length(room_id) <= 64),
  master_id TEXT NOT NULL CHECK (char_length(master_id) > 0 AND char_length(master_id) <= 128),
  master_session_hash TEXT NOT NULL CHECK (char_length(master_session_hash) >= 16),
  question TEXT NOT NULL CHECK (char_length(trim(question)) > 0 AND char_length(question) <= 220),
  options JSONB NOT NULL CHECK (jsonb_typeof(options) = 'array' AND jsonb_array_length(options) BETWEEN 2 AND 8),
  duration_seconds INTEGER NOT NULL CHECK (duration_seconds BETWEEN 15 AND 3600),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at TIMESTAMPTZ NOT NULL,
  closed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tabletop_session_polls_room_started
  ON public.tabletop_session_polls (room_id, started_at DESC);

CREATE TABLE IF NOT EXISTS public.tabletop_poll_votes (
  poll_id TEXT NOT NULL REFERENCES public.tabletop_session_polls(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL CHECK (char_length(room_id) > 0 AND char_length(room_id) <= 64),
  voter_id TEXT NOT NULL CHECK (char_length(voter_id) > 0 AND char_length(voter_id) <= 128),
  option_id TEXT NOT NULL CHECK (char_length(option_id) > 0 AND char_length(option_id) <= 64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (poll_id, voter_id)
);

CREATE INDEX IF NOT EXISTS idx_tabletop_poll_votes_room_poll
  ON public.tabletop_poll_votes (room_id, poll_id);

ALTER TABLE public.tabletop_session_pauses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tabletop_session_polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tabletop_poll_votes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tabletop_pauses_read" ON public.tabletop_session_pauses;
CREATE POLICY "tabletop_pauses_read" ON public.tabletop_session_pauses FOR SELECT USING (true);

DROP POLICY IF EXISTS "tabletop_polls_read" ON public.tabletop_session_polls;
CREATE POLICY "tabletop_polls_read" ON public.tabletop_session_polls FOR SELECT USING (true);

DROP POLICY IF EXISTS "tabletop_poll_votes_read" ON public.tabletop_poll_votes;
CREATE POLICY "tabletop_poll_votes_read" ON public.tabletop_poll_votes FOR SELECT USING (true);

GRANT SELECT ON TABLE public.tabletop_session_pauses TO anon, authenticated;
GRANT SELECT ON TABLE public.tabletop_session_polls TO anon, authenticated;
GRANT SELECT ON TABLE public.tabletop_poll_votes TO anon, authenticated;
GRANT ALL ON TABLE public.tabletop_session_pauses TO service_role;
GRANT ALL ON TABLE public.tabletop_session_polls TO service_role;
GRANT ALL ON TABLE public.tabletop_poll_votes TO service_role;

CREATE OR REPLACE FUNCTION public.set_tabletop_pause(
  p_room_id TEXT,
  p_master_id TEXT,
  p_master_token TEXT,
  p_message TEXT,
  p_allowed_settings JSONB,
  p_allowed_minigames JSONB
)
RETURNS public.tabletop_session_pauses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_token_hash TEXT;
  v_existing public.tabletop_session_pauses;
  v_result public.tabletop_session_pauses;
  v_clean_msg TEXT;
BEGIN
  IF p_room_id IS NULL OR char_length(trim(p_room_id)) = 0 THEN
    RAISE EXCEPTION 'room_id obrigatório';
  END IF;
  IF p_master_id IS NULL OR char_length(trim(p_master_id)) = 0 THEN
    RAISE EXCEPTION 'master_id obrigatório';
  END IF;
  IF p_master_token IS NULL OR char_length(p_master_token) < 16 THEN
    RAISE EXCEPTION 'Token de sessão do Mestre inválido';
  END IF;

  v_clean_msg := trim(coalesce(p_message, ''));
  IF char_length(v_clean_msg) = 0 THEN
    RAISE EXCEPTION 'Informe uma mensagem para o Pause';
  END IF;
  IF char_length(v_clean_msg) > 280 THEN
    v_clean_msg := left(v_clean_msg, 280);
  END IF;

  v_token_hash := encode(digest(p_master_token, 'sha256'), 'hex');

  SELECT * INTO v_existing
  FROM public.tabletop_session_pauses
  WHERE room_id = p_room_id;

  IF FOUND
     AND v_existing.is_active
     AND v_existing.heartbeat_at > (NOW() - INTERVAL '90 seconds')
     AND (v_existing.master_id <> p_master_id OR v_existing.master_session_hash <> v_token_hash)
  THEN
    RAISE EXCEPTION 'Apenas o Mestre que ativou este Pause pode alterá-lo.';
  END IF;

  INSERT INTO public.tabletop_session_pauses (
    room_id, master_id, master_session_hash, is_active, message,
    allowed_settings, allowed_minigames, activated_at, heartbeat_at, updated_at
  )
  VALUES (
    p_room_id, p_master_id, v_token_hash, true, v_clean_msg,
    coalesce(p_allowed_settings, '{"audio":true,"notifications":false,"visual":false}'::jsonb),
    coalesce(p_allowed_minigames, '[]'::jsonb),
    NOW(), NOW(), NOW()
  )
  ON CONFLICT (room_id) DO UPDATE SET
    master_id = EXCLUDED.master_id,
    master_session_hash = EXCLUDED.master_session_hash,
    is_active = true,
    message = EXCLUDED.message,
    allowed_settings = EXCLUDED.allowed_settings,
    allowed_minigames = EXCLUDED.allowed_minigames,
    activated_at = CASE
      WHEN public.tabletop_session_pauses.is_active
           AND public.tabletop_session_pauses.master_id = EXCLUDED.master_id
           AND public.tabletop_session_pauses.master_session_hash = EXCLUDED.master_session_hash
      THEN public.tabletop_session_pauses.activated_at
      ELSE NOW()
    END,
    heartbeat_at = NOW(),
    updated_at = NOW()
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.heartbeat_tabletop_pause(
  p_room_id TEXT,
  p_master_id TEXT,
  p_master_token TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_token_hash TEXT;
  v_rows INTEGER;
BEGIN
  IF p_master_token IS NULL OR char_length(p_master_token) < 16 THEN
    RETURN false;
  END IF;
  v_token_hash := encode(digest(p_master_token, 'sha256'), 'hex');

  UPDATE public.tabletop_session_pauses
  SET heartbeat_at = NOW(), updated_at = NOW()
  WHERE room_id = p_room_id
    AND master_id = p_master_id
    AND master_session_hash = v_token_hash
    AND is_active = true;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.end_tabletop_pause(
  p_room_id TEXT,
  p_master_id TEXT,
  p_master_token TEXT
)
RETURNS public.tabletop_session_pauses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_token_hash TEXT;
  v_result public.tabletop_session_pauses;
BEGIN
  IF p_master_token IS NULL OR char_length(p_master_token) < 16 THEN
    RAISE EXCEPTION 'Token de sessão do Mestre inválido';
  END IF;
  v_token_hash := encode(digest(p_master_token, 'sha256'), 'hex');

  UPDATE public.tabletop_session_pauses
  SET is_active = false, updated_at = NOW()
  WHERE room_id = p_room_id
    AND (
      (master_id = p_master_id AND master_session_hash = v_token_hash)
      OR heartbeat_at <= (NOW() - INTERVAL '90 seconds')
    )
  RETURNING * INTO v_result;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Apenas o Mestre responsável pode encerrar este Pause.';
  END IF;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_tabletop_poll(
  p_poll_id TEXT,
  p_room_id TEXT,
  p_master_id TEXT,
  p_master_token TEXT,
  p_question TEXT,
  p_options JSONB,
  p_duration_seconds INTEGER
)
RETURNS public.tabletop_session_polls
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_token_hash TEXT;
  v_clean_q TEXT;
  v_duration INTEGER;
  v_result public.tabletop_session_polls;
BEGIN
  IF p_poll_id IS NULL OR char_length(trim(p_poll_id)) = 0 OR char_length(p_poll_id) > 64 THEN
    RAISE EXCEPTION 'poll_id inválido';
  END IF;
  IF p_room_id IS NULL OR char_length(trim(p_room_id)) = 0 OR char_length(p_room_id) > 64 THEN
    RAISE EXCEPTION 'room_id obrigatório';
  END IF;
  IF p_master_id IS NULL OR char_length(trim(p_master_id)) = 0 OR char_length(p_master_id) > 128 THEN
    RAISE EXCEPTION 'master_id obrigatório';
  END IF;
  IF p_master_token IS NULL OR char_length(p_master_token) < 16 THEN
    RAISE EXCEPTION 'Token de sessão do Mestre inválido';
  END IF;
  v_clean_q := trim(coalesce(p_question, ''));
  IF char_length(v_clean_q) = 0 OR char_length(v_clean_q) > 220 THEN
    RAISE EXCEPTION 'Pergunta da enquete inválida';
  END IF;
  IF p_options IS NULL OR jsonb_typeof(p_options) <> 'array' OR jsonb_array_length(p_options) NOT BETWEEN 2 AND 8 THEN
    RAISE EXCEPTION 'A enquete deve ter entre 2 e 8 opções';
  END IF;

  v_duration := greatest(15, least(3600, coalesce(p_duration_seconds, 60)));
  v_token_hash := encode(digest(p_master_token, 'sha256'), 'hex');

  UPDATE public.tabletop_session_polls
  SET status = 'closed', closed_at = NOW(), updated_at = NOW()
  WHERE room_id = p_room_id AND status = 'active';

  INSERT INTO public.tabletop_session_polls (
    id, room_id, master_id, master_session_hash, question, options,
    duration_seconds, status, started_at, ends_at, closed_at, updated_at
  )
  VALUES (
    p_poll_id, p_room_id, p_master_id, v_token_hash, v_clean_q, p_options,
    v_duration, 'active', NOW(), NOW() + make_interval(secs => v_duration), NULL, NOW()
  )
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.close_tabletop_poll(
  p_poll_id TEXT,
  p_room_id TEXT,
  p_master_id TEXT,
  p_master_token TEXT
)
RETURNS public.tabletop_session_polls
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_token_hash TEXT;
  v_result public.tabletop_session_polls;
BEGIN
  IF p_master_token IS NULL OR char_length(p_master_token) < 16 THEN
    RAISE EXCEPTION 'Token de sessão do Mestre inválido';
  END IF;
  v_token_hash := encode(digest(p_master_token, 'sha256'), 'hex');

  UPDATE public.tabletop_session_polls
  SET status = 'closed', closed_at = coalesce(closed_at, NOW()), updated_at = NOW()
  WHERE id = p_poll_id
    AND room_id = p_room_id
    AND master_id = p_master_id
    AND master_session_hash = v_token_hash
  RETURNING * INTO v_result;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Apenas o Mestre responsável pode encerrar esta enquete.';
  END IF;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.cast_tabletop_poll_vote(
  p_poll_id TEXT,
  p_room_id TEXT,
  p_voter_id TEXT,
  p_option_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_poll public.tabletop_session_polls;
  v_option_valid BOOLEAN;
  v_inserted INTEGER;
BEGIN
  IF p_voter_id IS NULL OR char_length(trim(p_voter_id)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_voter');
  END IF;

  SELECT * INTO v_poll
  FROM public.tabletop_session_polls
  WHERE id = p_poll_id AND room_id = p_room_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_found');
  END IF;

  IF v_poll.status <> 'active' OR NOW() >= v_poll.ends_at THEN
    UPDATE public.tabletop_session_polls
    SET status = 'closed', closed_at = coalesce(closed_at, ends_at), updated_at = NOW()
    WHERE id = p_poll_id AND status = 'active';
    RETURN jsonb_build_object('ok', false, 'reason', 'closed');
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(v_poll.options) AS opt
    WHERE opt ->> 'id' = p_option_id
  ) INTO v_option_valid;

  IF NOT v_option_valid THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_option');
  END IF;

  INSERT INTO public.tabletop_poll_votes (poll_id, room_id, voter_id, option_id)
  VALUES (p_poll_id, p_room_id, p_voter_id, p_option_id)
  ON CONFLICT (poll_id, voter_id) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  IF v_inserted = 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'already_voted');
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_tabletop_pause(TEXT, TEXT, TEXT, TEXT, JSONB, JSONB) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.heartbeat_tabletop_pause(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.end_tabletop_pause(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_tabletop_poll(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, INTEGER) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.close_tabletop_poll(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cast_tabletop_poll_vote(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

-- =============================================================================
-- 7. SUPABASE STORAGE: Bucket Público `audio-tracks`
--    (Usado para OSTs, Soundboard, Fundos de Cena, Tema e Criações A4)
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, allowed_mime_types)
VALUES ('audio-tracks', 'audio-tracks', true, NULL)
ON CONFLICT (id) DO UPDATE SET public = true, allowed_mime_types = NULL;

DROP POLICY IF EXISTS "Public Read Audio Tracks" ON storage.objects;
DROP POLICY IF EXISTS "Allow Insert Audio Tracks" ON storage.objects;
DROP POLICY IF EXISTS "Allow Update Audio Tracks" ON storage.objects;
DROP POLICY IF EXISTS "Allow Delete Audio Tracks" ON storage.objects;

CREATE POLICY "Public Read Audio Tracks"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'audio-tracks');

CREATE POLICY "Allow Insert Audio Tracks"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'audio-tracks');

CREATE POLICY "Allow Update Audio Tracks"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'audio-tracks');

CREATE POLICY "Allow Delete Audio Tracks"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'audio-tracks');

-- =============================================================================
-- 8. SUPABASE REALTIME: Publicação Idempotente de Todas as Tabelas em Tempo Real
-- =============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'players',
    'playback_state',
    'tracks',
    'tabletop_session_pauses',
    'tabletop_session_polls',
    'tabletop_poll_votes'
  ]
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    EXCEPTION
      WHEN duplicate_object OR undefined_object THEN NULL;
    END;
  END LOOP;
END
$$;

-- =============================================================================
-- 9. TESTE AUTOMÁTICO DO SUPABASE (Verificação Pós-Execução)
--    Mostra o status (OK / FALTANDO) de todas as tabelas, RPCs, Bucket e Realtime
-- =============================================================================
WITH expected_tables(name) AS (
  VALUES
    ('players'),
    ('playback_state'),
    ('tracks'),
    ('master_notes'),
    ('master_creature_folders'),
    ('master_creatures'),
    ('master_creature_skills'),
    ('master_creations'),
    ('tabletop_session_pauses'),
    ('tabletop_session_polls'),
    ('tabletop_poll_votes')
),
expected_rpcs(name) AS (
  VALUES
    ('server_now'),
    ('set_tabletop_pause'),
    ('heartbeat_tabletop_pause'),
    ('end_tabletop_pause'),
    ('create_tabletop_poll'),
    ('close_tabletop_poll'),
    ('cast_tabletop_poll_vote')
),
expected_realtime(name) AS (
  VALUES
    ('players'),
    ('playback_state'),
    ('tracks'),
    ('tabletop_session_pauses'),
    ('tabletop_session_polls'),
    ('tabletop_poll_votes')
)
SELECT
  'TABELA' AS categoria,
  e.name AS item,
  CASE
    WHEN t.table_name IS NOT NULL THEN 'OK'
    ELSE 'FALTANDO'
  END AS status
FROM expected_tables e
LEFT JOIN information_schema.tables t
  ON t.table_schema = 'public' AND t.table_name = e.name

UNION ALL

SELECT
  'RPC' AS categoria,
  e.name AS item,
  CASE
    WHEN p.proname IS NOT NULL THEN 'OK'
    ELSE 'FALTANDO'
  END AS status
FROM expected_rpcs e
LEFT JOIN pg_proc p
  ON p.proname = e.name
  AND p.pronamespace = 'public'::regnamespace

UNION ALL

SELECT
  'STORAGE' AS categoria,
  'audio-tracks' AS item,
  CASE
    WHEN EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'audio-tracks' AND public = true)
    THEN 'OK'
    ELSE 'FALTANDO'
  END AS status

UNION ALL

SELECT
  'REALTIME' AS categoria,
  e.name AS item,
  CASE
    WHEN EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = e.name
    )
    THEN 'OK'
    ELSE 'FALTANDO'
  END AS status
FROM expected_realtime e

ORDER BY categoria, item;
