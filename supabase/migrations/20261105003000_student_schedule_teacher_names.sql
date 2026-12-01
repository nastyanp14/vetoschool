-- Expose only assigned teacher names; the teachers table contains private staff fields.
CREATE OR REPLACE FUNCTION public.student_schedule_teacher_names(_student_id uuid)
RETURNS TABLE(schedule_id uuid, teacher_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT s.id, nullif(btrim(concat_ws(' ', t.first_name, t.last_name)), '')
  FROM public.schedules s
  LEFT JOIN public.student_groups g ON g.id = s.group_id
  LEFT JOIN public.teachers t ON t.id = coalesce(s.teacher_id, g.teacher_id)
  WHERE auth.uid() IS NOT NULL
    AND (
      auth.uid() = _student_id
      OR private.is_admin(auth.uid())
      OR private.teacher_can_access_student(auth.uid(), _student_id)
    )
    AND (
      s.user_id = _student_id
      OR EXISTS (
        SELECT 1 FROM public.student_group_members m
        WHERE m.group_id = s.group_id AND m.user_id = _student_id
      )
    );
$$;
REVOKE ALL ON FUNCTION public.student_schedule_teacher_names(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.student_schedule_teacher_names(uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';
