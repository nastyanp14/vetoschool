\set ON_ERROR_STOP on
-- Local disposable database only: verify avatar projections and their audience.
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
SELECT public.meet_save('Portraits','','10000000-0000-0000-0000-000000000002','group',now(),45,
 ARRAY['00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000005']::uuid[]) AS portrait_room_id \gset
SELECT room_id AS portrait_room FROM public.video_conferences WHERE id=:'portrait_room_id' \gset
SELECT public.test_assert(public.meet_list(:'portrait_room')->0->>'teacherAvatarUrl'='teacher/photo.png','admin receives teacher photo');
SELECT public.test_assert(public.meet_list(:'portrait_room')->0->'studentAvatars'->>'00000000-0000-0000-0000-000000000004'='l-princess','admin receives equipped student avatar');
SELECT public.test_assert(public.meet_people()->'teachers' @> '[{"avatarUrl":"teacher/photo.png"}]'::jsonb,'conference teacher picker receives photo');
SELECT public.test_assert(public.meet_people()->'students' @> '[{"id":"00000000-0000-0000-0000-000000000004","avatarId":"l-princess"}]'::jsonb,'conference student picker receives equipped avatar');
SELECT public.meet_transition(:'portrait_room_id',1,'active');
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
SELECT public.test_assert(public.meet_list(:'portrait_room')->0->'studentAvatars'->>'00000000-0000-0000-0000-000000000004'='l-princess','assigned teacher receives student avatar');
SELECT public.meet_join(:'portrait_room_id','70000000-0000-0000-0000-000000000002',false,false);
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
SELECT public.test_assert(public.meet_list(:'portrait_room')->0->>'teacherAvatarUrl'='teacher/photo.png','student receives assigned teacher photo');
SELECT public.test_assert(public.meet_list(:'portrait_room')->0->'studentAvatars'='{}'::jsonb,'student list does not disclose peer avatars');
SELECT public.test_assert(public.meet_people()->'students'='[]'::jsonb,'student still cannot query the directory');
SELECT public.meet_join(:'portrait_room_id','70000000-0000-0000-0000-000000000004',false,false);
SELECT public.test_assert(public.meet_roster(:'portrait_room_id','70000000-0000-0000-0000-000000000004') @> '[{"role":"teacher","avatarUrl":"teacher/photo.png"}]'::jsonb,'connected roster includes teacher photo');
SELECT public.test_assert(public.meet_roster(:'portrait_room_id','70000000-0000-0000-0000-000000000004') @> '[{"role":"student","avatarId":"l-princess"}]'::jsonb,'connected roster includes equipped student avatar');
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000008',false);
SELECT public.test_assert(public.meet_list(:'portrait_room')='[]'::jsonb,'unassigned users cannot retrieve portraits by room');
SELECT public.test_denied(format('SELECT public.meet_roster(%L,%L)',:'portrait_room_id','70000000-0000-0000-0000-000000000004'),'MEET_SESSION','outsider cannot read portrait roster');
SELECT public.test_denied(format('SELECT private.meet_roster_json(%L)',:'portrait_room_id'),'permission denied','private roster projection cannot be called directly');
RESET ROLE;
