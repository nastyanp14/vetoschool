\set ON_ERROR_STOP on
-- Only for scripts/test-meet-db.py's disposable database.
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
SELECT public.meet_save('Attendance outcome','','10000000-0000-0000-0000-000000000002','group',now(),45,
 ARRAY['00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000005']::uuid[]) AS outcome_id \gset
SELECT room_id AS outcome_room FROM public.video_conferences WHERE id=:'outcome_id' \gset
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
SELECT public.test_assert(public.meet_list(:'outcome_room')->0->>'attendance' IS NULL,'scheduled lesson has no attendance outcome');
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
SELECT public.meet_transition(:'outcome_id',1,'active');
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
SELECT public.meet_join(:'outcome_id','50000000-0000-0000-0000-000000000004',false,false);
SELECT public.meet_leave(:'outcome_id','50000000-0000-0000-0000-000000000004');
SELECT public.test_assert(public.meet_list(:'outcome_room')->0->>'attendance' IS NULL,'active lesson never reports a missed lesson');
SELECT public.meet_join(:'outcome_id','60000000-0000-0000-0000-000000000004',false,false);
SELECT public.meet_leave(:'outcome_id','60000000-0000-0000-0000-000000000004');
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
SELECT public.meet_transition(:'outcome_id',2,'completed');
SELECT public.test_assert(public.meet_list(:'outcome_room')->0->>'attendance' IS NULL,'teacher receives no student attendance projection');
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
SELECT public.test_assert(public.meet_list(:'outcome_room')->0->>'attendance'='present','joining without media, leaving and reconnecting counts as attendance');
SELECT public.test_assert(public.meet_list(:'outcome_room')->0->'studentIds'='[]'::jsonb,'attendance projection does not expose peers');
SELECT public.test_assert((SELECT count(*)=0 FROM public.conference_connections WHERE conference_id=:'outcome_id'),'ended room still hides connection records');
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000005',false);
SELECT public.test_assert(public.meet_list(:'outcome_room')->0->>'attendance'='absent','assigned student who never joined is absent after completion');
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000008',false);
SELECT public.test_assert(public.meet_list(:'outcome_room')='[]'::jsonb,'outsider cannot inspect attendance');
SET ROLE anon;
SELECT public.test_denied('SELECT public.meet_list()','permission denied','anonymous cannot inspect attendance');
RESET ROLE;
