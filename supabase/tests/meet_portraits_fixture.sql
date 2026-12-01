-- Add existing production avatar columns to the disposable test schema.
ALTER TABLE public.profiles ADD COLUMN avatar_id text;
ALTER TABLE public.teachers ADD COLUMN avatar_url text;
UPDATE public.profiles SET avatar_id='l-princess' WHERE id='00000000-0000-0000-0000-000000000004';
UPDATE public.teachers SET avatar_url='teacher/photo.png' WHERE id='10000000-0000-0000-0000-000000000002';
