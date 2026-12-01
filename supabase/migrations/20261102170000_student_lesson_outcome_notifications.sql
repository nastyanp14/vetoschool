-- Return only the caller's own attendance after the teacher completes a Meet lesson.
-- Connection records survive leaving/reconnecting and terminal media cleanup.
BEGIN;
CREATE OR REPLACE FUNCTION public.meet_list(_room text DEFAULT NULL, _offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT coalesce(jsonb_agg(item ORDER BY scheduled_at,id),'[]'::jsonb) FROM (
 SELECT c.scheduled_at,c.id,jsonb_build_object(
 'id',c.id,'title',c.title,'description',c.description,'teacherId',coalesce(c.teacher_id::text,''),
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
 'studentIds',CASE WHEN private.meet_manager(c.id) THEN
 (SELECT coalesce(jsonb_agg(p.user_id),'[]') FROM public.conference_participants p WHERE p.conference_id=c.id)
 ELSE '[]'::jsonb END) item
 FROM public.video_conferences c LEFT JOIN public.teachers t ON t.id=c.teacher_id
 WHERE auth.uid() IS NOT NULL AND private.meet_visible(c.id)
 AND (_room IS NULL OR c.room_id::text=_room OR c.code=upper(_room))
 ORDER BY c.scheduled_at,c.id LIMIT 100 OFFSET greatest(0,coalesce(_offset,0))
 ) rows
$$;
REVOKE ALL ON FUNCTION public.meet_list(text,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.meet_list(text,integer) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
