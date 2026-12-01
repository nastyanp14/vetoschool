-- Avatar metadata follows the existing conference visibility and roster access rules.
BEGIN;
CREATE OR REPLACE FUNCTION public.meet_list(_room text DEFAULT NULL, _offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT coalesce(jsonb_agg(item ORDER BY scheduled_at,id),'[]'::jsonb) FROM (
 SELECT c.scheduled_at,c.id,jsonb_build_object(
 'id',c.id,'title',c.title,'description',c.description,'teacherId',coalesce(c.teacher_id::text,''),
 'teacherAvatarUrl',t.avatar_url,
 'teacherName',coalesce(nullif(concat_ws(' ',t.first_name,t.last_name),''),'—'),'type',c.conference_type,
 'scheduledAt',c.scheduled_at,'duration',c.duration_minutes,'status',c.status,'roomId',c.room_id,
 'code',c.code,'version',c.version,'scheduleId',c.schedule_id,'startedAt',c.started_at,'endedAt',c.ended_at,
 'attendance',CASE WHEN c.status='completed' AND EXISTS (
   SELECT 1 FROM public.conference_participants p WHERE p.conference_id=c.id AND p.user_id=auth.uid()
 ) THEN CASE WHEN EXISTS (
   SELECT 1 FROM public.conference_connections x WHERE x.conference_id=c.id AND x.user_id=auth.uid()
     AND x.participant_role='student' AND NOT x.observer_only AND x.joined_at<=c.ended_at
 ) THEN 'present' ELSE 'absent' END ELSE NULL END,
 'studentNames',CASE WHEN private.meet_manager(c.id) THEN
 (SELECT coalesce(jsonb_object_agg(p.user_id,pr.name),'{}') FROM public.conference_participants p JOIN public.profiles pr ON pr.id=p.user_id WHERE p.conference_id=c.id)
 ELSE '{}'::jsonb END,
 'studentAvatars',CASE WHEN private.meet_manager(c.id) THEN
 (SELECT coalesce(jsonb_object_agg(p.user_id,pr.avatar_id),'{}') FROM public.conference_participants p JOIN public.profiles pr ON pr.id=p.user_id WHERE p.conference_id=c.id)
 ELSE '{}'::jsonb END,
 'studentIds',CASE WHEN private.meet_manager(c.id) THEN
 (SELECT coalesce(jsonb_agg(p.user_id),'[]') FROM public.conference_participants p WHERE p.conference_id=c.id)
 ELSE '[]'::jsonb END) item
 FROM public.video_conferences c LEFT JOIN public.teachers t ON t.id=c.teacher_id
 WHERE auth.uid() IS NOT NULL AND private.meet_visible(c.id)
 AND (_room IS NULL OR c.room_id::text=_room OR c.code=upper(_room))
 ORDER BY c.scheduled_at,c.id LIMIT 100 OFFSET greatest(0,coalesce(_offset,0))
 ) rows
$$;

CREATE OR REPLACE FUNCTION public.meet_people() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT jsonb_build_object('teachers',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'name',concat_ws(' ',first_name,last_name),'avatarUrl',avatar_url))
 FROM public.teachers WHERE status='active' AND teacher_user_id IS NOT NULL AND private.is_teacher(teacher_user_id)
 AND (private.is_admin(auth.uid()) OR (private.is_teacher(auth.uid()) AND teacher_user_id=auth.uid()))),'[]'),
 'students',coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'avatarId',p.avatar_id)) FROM public.profiles p
 WHERE EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=p.id AND r.role::text='student')
 AND (private.is_admin(auth.uid()) OR (private.is_teacher(auth.uid()) AND private.teacher_can_access_student(auth.uid(),p.id)))),'[]'))
$$;

CREATE OR REPLACE FUNCTION private.meet_roster_json(_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object(
   'userId',x.user_id,'connectionId',x.connection_id,'name',x.display_name,'role',x.participant_role,
   'avatarId',pr.avatar_id,'avatarUrl',CASE WHEN x.participant_role='teacher' THEN t.avatar_url ELSE NULL END,
   'observerOnly',x.observer_only,'camera',x.camera_enabled,'microphone',x.microphone_enabled,
   'handRaised',x.hand_raised,'sharingScreen',x.sharing_screen,'joinedAt',x.joined_at
 ) ORDER BY CASE x.participant_role WHEN 'teacher' THEN 0 WHEN 'student' THEN 1 ELSE 2 END,x.joined_at),'[]'::jsonb)
 FROM public.conference_connections x
 LEFT JOIN public.profiles pr ON pr.id=x.user_id
 LEFT JOIN public.teachers t ON t.teacher_user_id=x.user_id
 WHERE x.conference_id=_id AND x.left_at IS NULL AND x.blocked_at IS NULL
   AND x.last_seen_at > clock_timestamp()-interval '45 seconds'
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
