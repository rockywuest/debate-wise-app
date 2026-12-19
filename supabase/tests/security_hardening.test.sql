-- Row-level security, privilege and business-rule tests for the hardened
-- schema. Run with scripts/test-db.sh; any failed expectation aborts the run.
\set ON_ERROR_STOP 1
SET client_min_messages = warning;
CREATE SCHEMA tst;
GRANT USAGE ON SCHEMA tst TO PUBLIC;
CREATE FUNCTION tst.as_user(uid text) RETURNS void LANGUAGE sql AS $$ SELECT set_config('request.jwt.claim.sub', coalesce(uid, ''), false) $$;
CREATE FUNCTION tst.expect_error(stmt text, pattern text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE stmt;
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM !~* pattern THEN RAISE EXCEPTION 'FAIL [%]: expected /%/, got: %', stmt, pattern, SQLERRM; END IF;
    RAISE NOTICE 'ok   % -> %', left(stmt, 70), SQLERRM;
    RETURN;
  END;
  RAISE EXCEPTION 'FAIL [%]: expected error /%/, statement succeeded', stmt, pattern;
END $$;
CREATE FUNCTION tst.expect_eq(label text, actual text, expected text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM expected THEN RAISE EXCEPTION 'FAIL [%]: expected %, got %', label, expected, actual; END IF;
  RAISE NOTICE 'ok   % = %', label, actual;
END $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA tst TO PUBLIC;

-- Fixtures (as postgres)
INSERT INTO auth.users (id, raw_user_meta_data) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', jsonb_build_object('username', 'alice' || repeat('x', 80))),
  ('bbbbbbbb-0000-0000-0000-000000000002', '{"username":"bob"}'),
  ('cccccccc-0000-0000-0000-000000000003', '{"username":"carol"}'),
  ('dddddddd-0000-0000-0000-000000000004', '{"username":"bob"}'),
  ('eeeeeeee-0000-0000-0000-000000000005', '{"username":" "}');
UPDATE public.user_roles SET role = 'admin' WHERE user_id = 'cccccccc-0000-0000-0000-000000000003';
INSERT INTO public.security_log (event_type) VALUES ('fixture');
-- Trusted (service-side) inserts may set ids; API clients cannot.
INSERT INTO public.debatten (id, titel, erstellt_von) VALUES ('d0000000-0000-0000-0000-000000000001', 'Debate one', 'aaaaaaaa-0000-0000-0000-000000000001');
INSERT INTO public.argumente (id, debatten_id, argument_text, argument_typ, benutzer_id, autor_name)
VALUES ('a0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'Alice''s opening argument', 'These', 'aaaaaaaa-0000-0000-0000-000000000001', 'spoofed');

SET client_min_messages = notice;
SELECT tst.expect_eq('clamped username length', (SELECT char_length(username)::text FROM profiles WHERE id = 'aaaaaaaa-0000-0000-0000-000000000001'), '50');
SELECT tst.expect_eq('duplicate username fallback', (SELECT username FROM profiles WHERE id = 'dddddddd-0000-0000-0000-000000000004'), 'user_dddddddd');
SELECT tst.expect_eq('blank username fallback', (SELECT username FROM profiles WHERE id = 'eeeeeeee-0000-0000-0000-000000000005'), 'user_eeeeeeee');

-- No public function may still take a caller-chosen user id
SELECT tst.expect_eq('public functions executable by authenticated',
  (SELECT string_agg(p.oid::regprocedure::text, ', ' ORDER BY 1) FROM pg_proc p
   WHERE p.pronamespace = 'public'::regnamespace AND has_function_privilege('authenticated', p.oid, 'EXECUTE') AND p.prorettype <> 'trigger'::regtype),
  'consume_ai_quota(text), get_my_role(), rate_argument(uuid,text)');
SELECT tst.expect_eq('public functions executable by anon',
  (SELECT coalesce(string_agg(p.oid::regprocedure::text, ', '), '') FROM pg_proc p
   WHERE p.pronamespace = 'public'::regnamespace AND has_function_privilege('anon', p.oid, 'EXECUTE') AND p.prorettype <> 'trigger'::regtype),
  '');

-- ===== Alice (authenticated)
SET ROLE authenticated;
SELECT tst.as_user('aaaaaaaa-0000-0000-0000-000000000001');
SELECT tst.expect_error($$UPDATE profiles SET reputation_score = 9999 WHERE id = auth.uid()$$, 'permission denied');
UPDATE profiles SET username = 'alice' WHERE id = auth.uid();
SELECT tst.expect_eq('own username updated', (SELECT username FROM profiles WHERE id = auth.uid()), 'alice');
UPDATE profiles SET username = 'hijacked' WHERE id = 'bbbbbbbb-0000-0000-0000-000000000002';
SELECT tst.expect_eq('foreign username untouched', (SELECT username FROM profiles WHERE id = 'bbbbbbbb-0000-0000-0000-000000000002'), 'bob');
SELECT tst.expect_error($$UPDATE profiles SET username = 'x' WHERE id = auth.uid()$$, 'profiles_username_length');
SELECT tst.expect_error($$INSERT INTO profiles (id, username) VALUES (gen_random_uuid(), 'ghost')$$, 'permission denied');
SELECT tst.expect_error($$INSERT INTO reputation_transactions (user_id, points, reason) VALUES (auth.uid(), 1000, 'x')$$, 'permission denied');
SELECT tst.expect_error($$INSERT INTO argument_ratings (argument_id, rated_by_user_id, rating_type) VALUES (gen_random_uuid(), auth.uid(), 'insightful')$$, 'permission denied');
SELECT tst.expect_error($$SELECT update_user_reputation(auth.uid(), 1000, 'x')$$, 'does not exist');
SELECT tst.expect_error($$SELECT secure_rate_argument(gen_random_uuid(), 'insightful', auth.uid())$$, 'does not exist');
SELECT tst.expect_error($$SELECT has_role(auth.uid(), 'admin')$$, 'does not exist');
SELECT tst.expect_eq('get_my_role alice', get_my_role()::text, 'user');
SELECT tst.expect_error($$INSERT INTO user_roles (user_id, role) VALUES (auth.uid(), 'admin')$$, 'row-level security');
SELECT tst.expect_eq('alice sees no security log', (SELECT count(*)::text FROM security_log), '0');

-- Debates
SELECT tst.expect_error($$INSERT INTO debatten (titel, erstellt_von, erstellt_am) VALUES ('Backdated', auth.uid(), now() - interval '1 year')$$, 'permission denied');
SELECT tst.expect_error($$INSERT INTO debatten (titel, erstellt_von) VALUES ('  ab ', auth.uid())$$, 'debate_title_length');
SELECT tst.expect_error($$INSERT INTO debatten (titel, beschreibung, erstellt_von) VALUES ('Valid title', repeat('d', 2001), auth.uid())$$, 'debate_description_length');
SELECT tst.expect_error($$INSERT INTO debatten (titel, erstellt_von) VALUES ('Not mine', 'bbbbbbbb-0000-0000-0000-000000000002')$$, 'row-level security');
SELECT tst.expect_error($$INSERT INTO debatten (id, titel, erstellt_von) VALUES (gen_random_uuid(), 'Chosen id', auth.uid())$$, 'permission denied');
INSERT INTO debatten (titel, beschreibung, erstellt_von) VALUES ('  Debate trimmed  ', '   ', auth.uid());
SELECT tst.expect_eq('title trimmed, blank description nulled', (SELECT titel || '|' || coalesce(beschreibung, '<null>') FROM debatten WHERE titel LIKE 'Debate trimmed%'), 'Debate trimmed|<null>');
INSERT INTO debatten (titel, erstellt_von) SELECT 'Debate ' || g, auth.uid() FROM generate_series(2, 4) g;
SELECT tst.expect_error($$INSERT INTO debatten (titel, erstellt_von) VALUES ('Debate six', auth.uid())$$, 'debate_rate_limited');
UPDATE debatten SET titel = 'Debate one (edited)' WHERE id = 'd0000000-0000-0000-0000-000000000001';
SELECT tst.expect_error($$UPDATE debatten SET erstellt_von = 'bbbbbbbb-0000-0000-0000-000000000002' WHERE id = 'd0000000-0000-0000-0000-000000000001'$$, 'permission denied');
SELECT tst.expect_error($$DELETE FROM debatten WHERE id = 'd0000000-0000-0000-0000-000000000001'$$, 'permission denied');

-- Arguments
SELECT tst.expect_error($$INSERT INTO argumente (debatten_id, argument_text, argument_typ, benutzer_id, autor_name) VALUES ('d0000000-0000-0000-0000-000000000001', 'A long enough argument', 'Pro', auth.uid(), 'bob')$$, 'permission denied');
SELECT tst.expect_error($$INSERT INTO argumente (debatten_id, argument_text, argument_typ, benutzer_id) VALUES ('d0000000-0000-0000-0000-000000000001', '   short   ', 'Pro', auth.uid())$$, 'argument_length');
SELECT tst.expect_error($$INSERT INTO argumente (debatten_id, argument_text, argument_typ, benutzer_id) VALUES ('d0000000-0000-0000-0000-000000000001', 'Posting as someone else', 'Pro', 'bbbbbbbb-0000-0000-0000-000000000002')$$, 'row-level security');
SELECT tst.expect_eq('trusted insert autor_name from profile', (SELECT autor_name FROM argumente WHERE id = 'a0000000-0000-0000-0000-000000000001'), 'alice' || repeat('x', 45));
INSERT INTO argumente (debatten_id, argument_text, argument_typ, benutzer_id)
VALUES ('d0000000-0000-0000-0000-000000000001', '  Follow-up argument 1  ', 'Pro', auth.uid());
SELECT tst.expect_eq('autor_name from profile, text trimmed', (SELECT autor_name || '|' || argument_text FROM argumente WHERE argument_text LIKE 'Follow-up argument 1%'), 'alice|Follow-up argument 1');
SELECT tst.expect_error($$UPDATE argumente SET argument_text = 'Bait and switch text' WHERE id = 'a0000000-0000-0000-0000-000000000001'$$, 'permission denied');
SELECT tst.expect_eq('alice rates own argument', rate_argument('a0000000-0000-0000-0000-000000000001', 'insightful')::jsonb ->> 'code', 'self_rating');
INSERT INTO argumente (debatten_id, argument_text, argument_typ, benutzer_id)
SELECT 'd0000000-0000-0000-0000-000000000001', 'Follow-up argument ' || g, 'Pro', auth.uid() FROM generate_series(2, 9) g;
SELECT tst.expect_error($$INSERT INTO argumente (debatten_id, argument_text, argument_typ, benutzer_id) VALUES ('d0000000-0000-0000-0000-000000000001', 'Eleventh argument quickly', 'Pro', auth.uid())$$, 'argument_rate_limited');

-- ===== Bob
SELECT tst.as_user('bbbbbbbb-0000-0000-0000-000000000002');
INSERT INTO debatten (titel, erstellt_von) VALUES ('Bob debate', auth.uid());
SELECT tst.expect_error($$INSERT INTO argumente (debatten_id, eltern_id, argument_text, argument_typ, benutzer_id) VALUES ((SELECT id FROM debatten WHERE titel = 'Bob debate'), 'a0000000-0000-0000-0000-000000000001', 'Reply in the wrong debate', 'Contra', auth.uid())$$, 'argument_parent_mismatch');
INSERT INTO argumente (debatten_id, eltern_id, argument_text, argument_typ, benutzer_id)
VALUES ('d0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'A proper reply from Bob', 'Contra', auth.uid());
SELECT tst.expect_eq('bob rates insightful', rate_argument('a0000000-0000-0000-0000-000000000001', 'insightful')::text, '{"success" : true, "points_awarded" : 5}');
SELECT tst.expect_eq('bob rates twice', rate_argument('a0000000-0000-0000-0000-000000000001', 'insightful')::jsonb ->> 'code', 'already_rated');
SELECT tst.expect_eq('bob concedes', rate_argument('a0000000-0000-0000-0000-000000000001', 'concede_point')::jsonb ->> 'points_awarded', '20');
SELECT tst.expect_eq('invalid type', rate_argument('a0000000-0000-0000-0000-000000000001', 'upvote')::jsonb ->> 'code', 'invalid_rating_type');
SELECT tst.expect_eq('unknown argument', rate_argument(gen_random_uuid(), 'insightful')::jsonb ->> 'code', 'argument_not_found');
SELECT tst.expect_eq('alice reputation', (SELECT reputation_score::text FROM profiles WHERE id = 'aaaaaaaa-0000-0000-0000-000000000001'), '25');
SELECT tst.expect_eq('alice transactions', (SELECT string_agg(reason || ':' || points, ',' ORDER BY points) FROM reputation_transactions WHERE user_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'rating_insightful:5,rating_concede_point:20');
SELECT tst.expect_eq('bob hits rate limit after 10 ratings',
  (SELECT string_agg(coalesce(r ->> 'code', 'ok'), ',' ORDER BY coalesce(r ->> 'code', 'ok'))
   FROM (SELECT rate_argument(id, 'insightful')::jsonb AS r FROM argumente
         WHERE benutzer_id = 'aaaaaaaa-0000-0000-0000-000000000001' AND id <> 'a0000000-0000-0000-0000-000000000001') x),
  'ok,ok,ok,ok,ok,ok,ok,ok,rate_limited');
RESET ROLE;
SELECT tst.expect_eq('bob ratings stored (capped at 10 per 5 min)', (SELECT count(*)::text FROM argument_ratings WHERE rated_by_user_id = 'bbbbbbbb-0000-0000-0000-000000000002'), '10');
SET ROLE authenticated;
SELECT tst.as_user('bbbbbbbb-0000-0000-0000-000000000002');
SELECT tst.expect_eq('bob now rate limited', rate_argument((SELECT id FROM argumente WHERE benutzer_id = 'aaaaaaaa-0000-0000-0000-000000000001' AND argument_text = 'Follow-up argument 9'), 'concede_point')::jsonb ->> 'code', 'rate_limited');

-- AI quota: 10 summaries per hour, counted per user and action
SELECT tst.expect_eq('summary quota',
  (SELECT string_agg(consume_ai_quota('summarize_thread')::text, ',') FROM generate_series(1, 11)),
  'true,true,true,true,true,true,true,true,true,true,false');
SELECT tst.expect_eq('other action has its own quota', consume_ai_quota('validate_steelman')::text, 'true');
SELECT tst.expect_error($$SELECT consume_ai_quota('mine_bitcoin')$$, 'unknown_ai_action');
SELECT tst.expect_error($$UPDATE rate_limits SET count = 0$$, 'permission denied');

-- ===== Carol (admin)
SELECT tst.as_user('cccccccc-0000-0000-0000-000000000003');
SELECT tst.expect_eq('get_my_role carol', get_my_role()::text, 'admin');
INSERT INTO user_roles (user_id, role) VALUES ('bbbbbbbb-0000-0000-0000-000000000002', 'moderator');
SELECT tst.expect_eq('admin sees security log', (SELECT count(*)::text FROM security_log), '1');
SELECT tst.as_user('bbbbbbbb-0000-0000-0000-000000000002');
SELECT tst.expect_eq('get_my_role bob after promotion', get_my_role()::text, 'moderator');

-- ===== Anonymous
RESET ROLE;
SET ROLE anon;
SELECT tst.as_user(NULL);
SELECT tst.expect_eq('anon reads debates', (SELECT (count(*) > 0)::text FROM debatten), 'true');
SELECT tst.expect_error($$SELECT rate_argument('a0000000-0000-0000-0000-000000000001', 'insightful')$$, 'permission denied');
SELECT tst.expect_error($$SELECT get_my_role()$$, 'permission denied');
SELECT tst.expect_error($$SELECT consume_ai_quota('summarize_thread')$$, 'permission denied');
SELECT tst.expect_error($$SELECT * FROM user_roles$$, 'permission denied');
SELECT tst.expect_error($$INSERT INTO debatten (titel, erstellt_von) VALUES ('Anon debate', gen_random_uuid())$$, 'permission denied');
RESET ROLE;
