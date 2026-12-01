-- Give teachers a minimal, per-student presence summary for their own Vetoschool Meet rooms.
CREATE OR REPLACE FUNCTION public.meet_teacher_attendance()
RETURNS TABLE (
  conference_id uuid,
  student_id uuid,
  student_name text,
  joined_at timestamptz,
  connected_now boolean,
  conference_status text,
  scheduled_at timestamptz,
  ended_at timestamptz,
  title text,
  room_id uuid
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT c.id,
    p.user_id,
    coalesce(nullif(btrim(pr.name), ''), 'Ученик'),
    cc.joined_at,
    c.status = 'active'
      AND cc.left_at IS NULL
      AND cc.blocked_at IS NULL
      AND cc.last_seen_at > clock_timestamp() - interval '45 seconds',
    c.status,
    c.scheduled_at,
    c.ended_at,
    c.title,
    c.room_id
  FROM public.video_conferences c
  JOIN public.teachers t ON t.id = c.teacher_id
  JOIN public.conference_participants p ON p.conference_id = c.id
  JOIN public.profiles pr ON pr.id = p.user_id
  LEFT JOIN public.conference_connections cc
    ON cc.conference_id = c.id AND cc.user_id = p.user_id
  WHERE t.teacher_user_id = auth.uid()
    AND t.status = 'active'
    AND private.is_teacher(auth.uid());
$$;

REVOKE ALL ON FUNCTION public.meet_teacher_attendance() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.meet_teacher_attendance() TO authenticated;
NOTIFY pgrst, 'reload schema';
