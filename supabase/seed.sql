-- Local development seed data, loaded by `supabase db reset`.
-- Never run this against a production database: it creates sign-in-less demo
-- accounts. All names are fictional placeholders.

-- Demo accounts (no password, cannot sign in). The auth trigger creates
-- their profiles and default roles.
INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
VALUES
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'demo-alex@example.invalid', '',
   '{"provider":"email","providers":["email"]}', '{"username":"demo_alex"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'demo-berit@example.invalid', '',
   '{"provider":"email","providers":["email"]}', '{"username":"demo_berit"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'demo-chen@example.invalid', '',
   '{"provider":"email","providers":["email"]}', '{"username":"demo_chen"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'demo-dana@example.invalid', '',
   '{"provider":"email","providers":["email"]}', '{"username":"demo_dana"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'demo-emre@example.invalid', '',
   '{"provider":"email","providers":["email"]}', '{"username":"demo_emre"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'demo-fiona@example.invalid', '',
   '{"provider":"email","providers":["email"]}', '{"username":"demo_fiona"}', now(), now(), '', '', '', '')
ON CONFLICT (id) DO NOTHING;

-- Seeding runs without a JWT, so the content triggers keep these timestamps.
INSERT INTO public.debatten (id, titel, beschreibung, erstellt_von, erstellt_am, aktualisiert_am)
VALUES
  ('00000000-0000-4000-9000-000000000001', 'Should AI systems be granted legal personhood?',
   'As artificial intelligence becomes more sophisticated, should we consider extending legal rights and responsibilities to advanced AI systems?',
   '00000000-0000-4000-8000-000000000001', now() - interval '1 days', now() - interval '1 days'),
  ('00000000-0000-4000-9000-000000000002', 'Sollten Unternehmen eine 4-Tage-Arbeitswoche einführen?',
   'Diskussion über die Auswirkungen reduzierter Arbeitszeiten auf Produktivität, Mitarbeiterzufriedenheit und Wirtschaftswachstum.',
   '00000000-0000-4000-8000-000000000002', now() - interval '2 days', now() - interval '2 days'),
  ('00000000-0000-4000-9000-000000000003', 'Is nuclear energy essential for combating climate change?',
   'Examining the role of nuclear power in achieving carbon neutrality while addressing safety, waste, and economic concerns.',
   '00000000-0000-4000-8000-000000000003', now() - interval '3 days', now() - interval '3 days'),
  ('00000000-0000-4000-9000-000000000004', 'Sollte bedingungsloses Grundeinkommen eingeführt werden?',
   'Eine Analyse der sozialen, wirtschaftlichen und politischen Implikationen eines universellen Grundeinkommens.',
   '00000000-0000-4000-8000-000000000004', now() - interval '4 days', now() - interval '4 days'),
  ('00000000-0000-4000-9000-000000000005', 'Should social media platforms be regulated like public utilities?',
   'Exploring whether tech giants should face utility-style regulation given their role in modern communication and information access.',
   '00000000-0000-4000-8000-000000000005', now() - interval '5 days', now() - interval '5 days')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.argumente (id, debatten_id, argument_text, argument_typ, benutzer_id, erstellt_am, aktualisiert_am)
VALUES
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-9000-000000000001',
   'Advanced AI systems that demonstrate self-awareness, decision-making capabilities, and the ability to form relationships should be granted limited legal personhood. Just as we''ve expanded legal rights to corporations and other non-human entities, we must evolve our legal framework to address the realities of artificial consciousness. This would provide crucial protections against AI abuse while establishing clear accountability frameworks.',
   'Pro', '00000000-0000-4000-8000-000000000001', now() - interval '20 hours', now() - interval '20 hours'),
  ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-9000-000000000001',
   'Legal personhood for AI would create necessary liability frameworks. If an AI system causes harm, there must be clear legal recourse. By granting personhood, we establish that AI systems can be held accountable for their actions, while also protecting them from arbitrary shutdown or modification. This mirrors how we protect human autonomy and dignity.',
   'Pro', '00000000-0000-4000-8000-000000000002', now() - interval '18 hours', now() - interval '18 hours'),
  ('00000000-0000-4000-a000-000000000003', '00000000-0000-4000-9000-000000000001',
   'Granting legal personhood to AI systems fundamentally misunderstands consciousness and creates dangerous precedents. AI systems, regardless of sophistication, are tools created by humans for human purposes. Legal personhood should remain reserved for entities with genuine consciousness, emotional experiences, and moral agency - qualities that AI systems simulate but do not truly possess.',
   'Contra', '00000000-0000-4000-8000-000000000003', now() - interval '16 hours', now() - interval '16 hours'),
  ('00000000-0000-4000-a000-000000000004', '00000000-0000-4000-9000-000000000001',
   'The practical implementation of AI legal personhood would create insurmountable legal chaos. How would we determine which AI systems qualify? Who would represent them legally? What rights would they have? The complexity would overwhelm our legal system while diverting resources from protecting actual human rights and addressing real-world injustices.',
   'Contra', '00000000-0000-4000-8000-000000000004', now() - interval '14 hours', now() - interval '14 hours'),
  ('00000000-0000-4000-a000-000000000005', '00000000-0000-4000-9000-000000000002',
   'Studien aus Island, Belgien und Neuseeland zeigen eindeutig: Die 4-Tage-Woche steigert Produktivität, reduziert Burnout und verbessert die Work-Life-Balance erheblich. Microsoft Japan verzeichnete 2019 einen Produktivitätszuwachs von 40% bei der Einführung. Arbeitnehmer sind ausgeruhter, fokussierter und kreativer - ein klarer Gewinn für alle Beteiligten.',
   'Pro', '00000000-0000-4000-8000-000000000005', now() - interval '12 hours', now() - interval '12 hours'),
  ('00000000-0000-4000-a000-000000000006', '00000000-0000-4000-9000-000000000002',
   'Eine flächendeckende 4-Tage-Woche würde massive Wettbewerbsnachteile für deutsche Unternehmen schaffen. Während unsere Konkurrenz 5 Tage arbeitet, können wir nicht 20% weniger leisten und trotzdem global konkurrenzfähig bleiben. Besonders im Dienstleistungssektor würde dies zu Kundenverlusten und Arbeitsplatzabbau führen.',
   'Contra', '00000000-0000-4000-8000-000000000006', now() - interval '10 hours', now() - interval '10 hours'),
  ('00000000-0000-4000-a000-000000000007', '00000000-0000-4000-9000-000000000003',
   'Nuclear energy provides reliable baseload power that renewable sources like wind and solar cannot match. While safety concerns are valid, modern reactor designs are significantly safer than older generations, and the climate crisis requires all low-carbon options.',
   'Pro', '00000000-0000-4000-8000-000000000001', now() - interval '8 hours', now() - interval '8 hours'),
  ('00000000-0000-4000-a000-000000000008', '00000000-0000-4000-9000-000000000003',
   'The long-term radioactive waste problem remains unsolved, and the massive capital costs make nuclear economically unviable compared to rapidly declining renewable costs. We should focus resources on storage technologies and grid improvements instead.',
   'Contra', '00000000-0000-4000-8000-000000000002', now() - interval '6 hours', now() - interval '6 hours'),
  ('00000000-0000-4000-a000-000000000009', '00000000-0000-4000-9000-000000000004',
   'Ein bedingungsloses Grundeinkommen würde die Bürokratie des Sozialsystems drastisch vereinfachen und Menschen mehr Freiheit geben, sich weiterzubilden oder kreative Arbeit zu verfolgen. Pilotprojekte zeigen positive Effekte auf Gesundheit und Bildung.',
   'Pro', '00000000-0000-4000-8000-000000000003', now() - interval '4 hours', now() - interval '4 hours')
ON CONFLICT (id) DO NOTHING;

-- Ratings go through the same RPC as the app, so reputation stays consistent.
DO $$
DECLARE
  v_rating record;
BEGIN
  FOR v_rating IN
    SELECT * FROM (VALUES
      ('00000000-0000-4000-a000-000000000001'::uuid, '00000000-0000-4000-8000-000000000002', 'insightful'),
      ('00000000-0000-4000-a000-000000000001'::uuid, '00000000-0000-4000-8000-000000000003', 'concede_point'),
      ('00000000-0000-4000-a000-000000000002'::uuid, '00000000-0000-4000-8000-000000000001', 'insightful'),
      ('00000000-0000-4000-a000-000000000003'::uuid, '00000000-0000-4000-8000-000000000005', 'insightful')
    ) AS r(argument_id, rater_id, rating_type)
  LOOP
    PERFORM set_config('request.jwt.claim.sub', v_rating.rater_id, true);
    PERFORM public.rate_argument(v_rating.argument_id, v_rating.rating_type);
  END LOOP;
  PERFORM set_config('request.jwt.claim.sub', '', true);
END;
$$;
