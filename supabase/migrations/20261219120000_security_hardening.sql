-- Security hardening
--
-- Closes privilege-escalation paths that the earlier migrations left open:
--   * SECURITY DEFINER functions that trusted a client-supplied user id
--     (secure_rate_argument, update_user_reputation*, check_rate_limit*, ...)
--     and were executable by anon/authenticated through PostgREST.
--   * Users could write their own reputation_score, insert arbitrary
--     reputation_transactions and argument_ratings, and edit, move or backdate
--     arguments and debates.
--   * argumente.autor_name was taken from the client (impersonation).
--
-- Model after this migration:
--   * Clients only get the table privileges they need; every write that awards
--     points goes through public.rate_argument(), which derives the actor from
--     auth.uid() and runs atomically.
--   * Content rules (length, rate limits, parent consistency, author name,
--     server timestamps) are enforced by BEFORE triggers, so they hold for every
--     client, not just the web app.
--   * Internal helpers live in the schema "private", which PostgREST does not
--     expose.

-- ---------------------------------------------------------------------------
-- Private helper schema
-- ---------------------------------------------------------------------------

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- SECURITY DEFINER so that policies on user_roles can call it without
-- recursing into user_roles' own RLS.
CREATE OR REPLACE FUNCTION private.has_role(_role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = (SELECT auth.uid())
      AND role = _role
  );
$$;

REVOKE ALL ON FUNCTION private.has_role(public.app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.has_role(public.app_role) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Remove functions that accepted a caller-chosen user id
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "Admins can manage all roles" ON public.user_roles;

DROP FUNCTION IF EXISTS public.has_role(uuid, public.app_role);
DROP FUNCTION IF EXISTS public.get_user_role(uuid);
DROP FUNCTION IF EXISTS public.secure_rate_argument(uuid, text, uuid);
DROP FUNCTION IF EXISTS public.update_user_reputation_secure(uuid, integer, text, uuid, uuid);
DROP FUNCTION IF EXISTS public.update_user_reputation(uuid, integer, text, uuid, uuid);
DROP FUNCTION IF EXISTS public.validate_argument_creation(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.get_user_recent_arguments(uuid, integer);
DROP FUNCTION IF EXISTS public.get_user_debate_arguments(uuid, uuid);
DROP FUNCTION IF EXISTS public.check_rate_limit(uuid, text, integer, integer);
DROP FUNCTION IF EXISTS public.check_rate_limit_optimized(uuid, text, integer, integer);
DROP FUNCTION IF EXISTS public.log_security_event(text, uuid, jsonb);

-- Maintenance only (cron / service role).
REVOKE ALL ON FUNCTION public.cleanup_old_rate_limits() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_old_rate_limits() TO service_role;

-- ---------------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT role
  FROM public.user_roles
  WHERE user_id = (SELECT auth.uid())
  ORDER BY CASE role WHEN 'admin' THEN 3 WHEN 'moderator' THEN 2 ELSE 1 END DESC
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_my_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated, service_role;

CREATE POLICY "Admins can manage all roles"
  ON public.user_roles
  FOR ALL
  TO authenticated
  USING ((SELECT private.has_role('admin')))
  WITH CHECK ((SELECT private.has_role('admin')));

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

-- Profiles are created by the auth trigger only.
DROP POLICY IF EXISTS "Users can create their own profile" ON public.profiles;

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- NOT VALID: legacy rows are not re-checked, every new write is.
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_username_length
  CHECK (char_length(btrim(username)) BETWEEN 2 AND 50) NOT VALID;

-- Sign-up must never fail because of the optional username: clamp it and
-- fall back to a generated name when it is unusable or already taken.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_fallback text := 'user_' || substring(NEW.id::text, 1, 8);
  v_username text := left(btrim(coalesce(NEW.raw_user_meta_data ->> 'username', '')), 50);
BEGIN
  IF char_length(v_username) < 2 THEN
    v_username := v_fallback;
  END IF;

  BEGIN
    INSERT INTO public.profiles (id, username) VALUES (NEW.id, v_username);
  EXCEPTION WHEN unique_violation THEN
    INSERT INTO public.profiles (id, username) VALUES (NEW.id, v_fallback);
  END;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user_role() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Debates
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "Angemeldete Benutzer können Debatten erstellen" ON public.debatten;
CREATE POLICY "Authenticated users can create debates"
  ON public.debatten
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = erstellt_von);

DROP POLICY IF EXISTS "Ersteller können ihre Debatten aktualisieren" ON public.debatten;
CREATE POLICY "Creators can update their debates"
  ON public.debatten
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = erstellt_von)
  WITH CHECK ((SELECT auth.uid()) = erstellt_von);

CREATE OR REPLACE FUNCTION private.enforce_debate_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_recent integer;
BEGIN
  NEW.titel := btrim(NEW.titel);
  NEW.beschreibung := nullif(btrim(NEW.beschreibung), '');

  IF char_length(NEW.titel) NOT BETWEEN 3 AND 200 THEN
    RAISE EXCEPTION 'debate_title_length' USING ERRCODE = 'check_violation';
  END IF;

  IF char_length(NEW.beschreibung) > 2000 THEN
    RAISE EXCEPTION 'debate_description_length' USING ERRCODE = 'check_violation';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    NEW.erstellt_von := OLD.erstellt_von;
    NEW.erstellt_am := OLD.erstellt_am;
    NEW.aktualisiert_am := now();
    RETURN NEW;
  END IF;

  -- Requests without a user (service role, SQL editor, seeding) are trusted.
  IF v_uid IS NOT NULL THEN
    NEW.erstellt_am := now();
    NEW.aktualisiert_am := now();

    -- Serialize per author so concurrent inserts cannot slip past the limit.
    PERFORM pg_advisory_xact_lock(hashtextextended('debate_insert:' || NEW.erstellt_von::text, 0));

    SELECT count(*) INTO v_recent
    FROM public.debatten
    WHERE erstellt_von = NEW.erstellt_von
      AND erstellt_am > now() - interval '1 hour';

    IF v_recent >= 5 THEN
      RAISE EXCEPTION 'debate_rate_limited' USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.enforce_debate_rules() FROM PUBLIC;

DROP TRIGGER IF EXISTS enforce_debate_rules ON public.debatten;
CREATE TRIGGER enforce_debate_rules
  BEFORE INSERT OR UPDATE ON public.debatten
  FOR EACH ROW EXECUTE FUNCTION private.enforce_debate_rules();

CREATE INDEX IF NOT EXISTS idx_debatten_erstellt_von_erstellt_am
  ON public.debatten (erstellt_von, erstellt_am DESC);

-- ---------------------------------------------------------------------------
-- Arguments
-- ---------------------------------------------------------------------------

-- Arguments are immutable once posted: ratings refer to the text as it was.
DROP POLICY IF EXISTS "Authors can update their arguments" ON public.argumente;

DROP POLICY IF EXISTS "Authenticated users can create arguments" ON public.argumente;
CREATE POLICY "Authenticated users can create arguments"
  ON public.argumente
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = benutzer_id);

CREATE OR REPLACE FUNCTION private.enforce_argument_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_parent_debate uuid;
  v_recent integer;
  v_in_debate integer;
BEGIN
  NEW.argument_text := btrim(NEW.argument_text);

  IF char_length(NEW.argument_text) NOT BETWEEN 10 AND 2000 THEN
    RAISE EXCEPTION 'argument_length' USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.eltern_id IS NOT NULL THEN
    SELECT debatten_id INTO v_parent_debate
    FROM public.argumente
    WHERE id = NEW.eltern_id;

    IF v_parent_debate IS DISTINCT FROM NEW.debatten_id THEN
      RAISE EXCEPTION 'argument_parent_mismatch' USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  SELECT username INTO NEW.autor_name
  FROM public.profiles
  WHERE id = NEW.benutzer_id;

  IF v_uid IS NOT NULL THEN
    NEW.erstellt_am := now();
    NEW.aktualisiert_am := now();

    PERFORM pg_advisory_xact_lock(hashtextextended('argument_insert:' || NEW.benutzer_id::text, 0));

    SELECT count(*) INTO v_recent
    FROM public.argumente
    WHERE benutzer_id = NEW.benutzer_id
      AND erstellt_am > now() - interval '10 minutes';

    IF v_recent >= 10 THEN
      RAISE EXCEPTION 'argument_rate_limited' USING ERRCODE = 'check_violation';
    END IF;

    SELECT count(*) INTO v_in_debate
    FROM public.argumente
    WHERE benutzer_id = NEW.benutzer_id
      AND debatten_id = NEW.debatten_id;

    IF v_in_debate >= 50 THEN
      RAISE EXCEPTION 'argument_debate_limit' USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.enforce_argument_rules() FROM PUBLIC;

DROP TRIGGER IF EXISTS enforce_argument_rules ON public.argumente;
CREATE TRIGGER enforce_argument_rules
  BEFORE INSERT ON public.argumente
  FOR EACH ROW EXECUTE FUNCTION private.enforce_argument_rules();

-- ---------------------------------------------------------------------------
-- Ratings and reputation
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "Angemeldete Benutzer können bewerten" ON public.argument_ratings;
DROP POLICY IF EXISTS "System kann Reputation-Transaktionen erstellen" ON public.reputation_transactions;

-- Rates an argument as the calling user and awards the author's reputation in
-- the same transaction. Expected failures are returned as codes, not raised,
-- so the client can show a precise message.
CREATE OR REPLACE FUNCTION public.rate_argument(p_argument_id uuid, p_rating_type text)
RETURNS json
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_rater uuid := auth.uid();
  v_author uuid;
  v_recent integer;
  v_rating_id uuid;
  v_points integer;
BEGIN
  IF v_rater IS NULL THEN
    RETURN json_build_object('success', false, 'code', 'not_authenticated');
  END IF;

  IF p_rating_type IS NULL OR p_rating_type NOT IN ('insightful', 'concede_point') THEN
    RETURN json_build_object('success', false, 'code', 'invalid_rating_type');
  END IF;

  SELECT benutzer_id INTO v_author
  FROM public.argumente
  WHERE id = p_argument_id;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'code', 'argument_not_found');
  END IF;

  IF v_author = v_rater THEN
    RETURN json_build_object('success', false, 'code', 'self_rating');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_rater) THEN
    RETURN json_build_object('success', false, 'code', 'profile_missing');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('rate_argument:' || v_rater::text, 0));

  SELECT count(*) INTO v_recent
  FROM public.argument_ratings
  WHERE rated_by_user_id = v_rater
    AND created_at > now() - interval '5 minutes';

  IF v_recent >= 10 THEN
    RETURN json_build_object('success', false, 'code', 'rate_limited');
  END IF;

  INSERT INTO public.argument_ratings (argument_id, rated_by_user_id, rating_type)
  VALUES (p_argument_id, v_rater, p_rating_type)
  ON CONFLICT (argument_id, rated_by_user_id, rating_type) DO NOTHING
  RETURNING id INTO v_rating_id;

  IF v_rating_id IS NULL THEN
    RETURN json_build_object('success', false, 'code', 'already_rated');
  END IF;

  v_points := CASE p_rating_type WHEN 'insightful' THEN 5 ELSE 20 END;

  UPDATE public.profiles
  SET reputation_score = reputation_score + v_points,
      updated_at = now()
  WHERE id = v_author;

  IF FOUND THEN
    INSERT INTO public.reputation_transactions (user_id, points, reason, related_argument_id, granted_by_user_id)
    VALUES (v_author, v_points, 'rating_' || p_rating_type, p_argument_id, v_rater);
  ELSE
    -- Authors without a profile row cannot hold reputation.
    v_points := 0;
  END IF;

  RETURN json_build_object('success', true, 'points_awarded', v_points);
END;
$$;

REVOKE ALL ON FUNCTION public.rate_argument(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rate_argument(uuid, text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Operational tables
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "System can manage rate limits" ON public.rate_limits;

DROP POLICY IF EXISTS "Only admins can view security logs" ON public.security_log;
CREATE POLICY "Only admins can view security logs"
  ON public.security_log
  FOR SELECT
  TO authenticated
  USING ((SELECT private.has_role('admin')));

-- ---------------------------------------------------------------------------
-- Table privileges: least privilege for the API roles. RLS still applies on
-- top of these grants.
-- ---------------------------------------------------------------------------

REVOKE ALL ON TABLE
  public.profiles,
  public.debatten,
  public.argumente,
  public.argument_ratings,
  public.reputation_transactions,
  public.rate_limits,
  public.security_log,
  public.user_roles
FROM anon, authenticated;

GRANT SELECT ON TABLE
  public.profiles,
  public.debatten,
  public.argumente,
  public.argument_ratings,
  public.reputation_transactions
TO anon, authenticated;

GRANT UPDATE (username) ON public.profiles TO authenticated;

GRANT INSERT (titel, beschreibung, erstellt_von) ON public.debatten TO authenticated;
GRANT UPDATE (titel, beschreibung) ON public.debatten TO authenticated;

GRANT INSERT (debatten_id, eltern_id, argument_text, argument_typ, benutzer_id) ON public.argumente TO authenticated;

GRANT SELECT ON TABLE public.rate_limits, public.security_log TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_roles TO authenticated;
