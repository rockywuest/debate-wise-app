-- Per-user hourly quota for the AI edge functions (analyze-fallacies,
-- summarize-thread, validate-steelman). The functions call this with the
-- caller's JWT, so the quota is always charged to auth.uid().

CREATE OR REPLACE FUNCTION public.consume_ai_quota(p_action text)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_limit integer;
  v_count integer;
BEGIN
  IF v_uid IS NULL THEN
    RETURN false;
  END IF;

  -- Live analysis runs while typing (debounced), hence the higher limit.
  v_limit := CASE p_action
    WHEN 'analyze_argument' THEN 60
    WHEN 'validate_steelman' THEN 20
    WHEN 'summarize_thread' THEN 10
  END;

  IF v_limit IS NULL THEN
    RAISE EXCEPTION 'unknown_ai_action' USING ERRCODE = 'invalid_parameter_value';
  END IF;

  -- Fixed one-hour window; the row lock taken by ON CONFLICT makes it atomic.
  INSERT INTO public.rate_limits AS r (user_id, action_type, count, window_start)
  VALUES (v_uid, 'ai:' || p_action, 1, now())
  ON CONFLICT (user_id, action_type) DO UPDATE
  SET count = CASE WHEN r.window_start <= now() - interval '1 hour' THEN 1 ELSE r.count + 1 END,
      window_start = CASE WHEN r.window_start <= now() - interval '1 hour' THEN now() ELSE r.window_start END
  RETURNING count INTO v_count;

  RETURN v_count <= v_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_ai_quota(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_ai_quota(text) TO authenticated, service_role;
