-- Additive storage for AI Tutor conversation history. This migration creates no user data
-- and does not change existing tables or policies.
CREATE TABLE IF NOT EXISTS public.ai_tutor_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 64),
  messages jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(messages) = 'array' AND jsonb_array_length(messages) <= 500 AND pg_column_size(messages) <= 524288),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ai_tutor_conversations_owner_updated_idx
  ON public.ai_tutor_conversations (user_id, updated_at DESC);

ALTER TABLE public.ai_tutor_conversations ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_tutor_conversations TO authenticated;

DROP POLICY IF EXISTS ai_tutor_conversations_select_own ON public.ai_tutor_conversations;
CREATE POLICY ai_tutor_conversations_select_own
  ON public.ai_tutor_conversations FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND EXISTS (
      SELECT 1 FROM public.user_roles AS roles
      WHERE roles.user_id = auth.uid() AND roles.role = 'student'::public.app_role
    ));

DROP POLICY IF EXISTS ai_tutor_conversations_insert_own ON public.ai_tutor_conversations;
CREATE POLICY ai_tutor_conversations_insert_own
  ON public.ai_tutor_conversations FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND EXISTS (
      SELECT 1 FROM public.user_roles AS roles
      WHERE roles.user_id = auth.uid() AND roles.role = 'student'::public.app_role
    ));

DROP POLICY IF EXISTS ai_tutor_conversations_update_own ON public.ai_tutor_conversations;
CREATE POLICY ai_tutor_conversations_update_own
  ON public.ai_tutor_conversations FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND EXISTS (
      SELECT 1 FROM public.user_roles AS roles
      WHERE roles.user_id = auth.uid() AND roles.role = 'student'::public.app_role
    ))
  WITH CHECK (user_id = auth.uid() AND EXISTS (
      SELECT 1 FROM public.user_roles AS roles
      WHERE roles.user_id = auth.uid() AND roles.role = 'student'::public.app_role
    ));

DROP POLICY IF EXISTS ai_tutor_conversations_delete_own ON public.ai_tutor_conversations;
CREATE POLICY ai_tutor_conversations_delete_own
  ON public.ai_tutor_conversations FOR DELETE TO authenticated
  USING (user_id = auth.uid() AND EXISTS (
      SELECT 1 FROM public.user_roles AS roles
      WHERE roles.user_id = auth.uid() AND roles.role = 'student'::public.app_role
    ));
