-- Persist unit icons alongside the existing title and lesson order.
ALTER TABLE public.units
  ADD COLUMN IF NOT EXISTS emoji text,
  ADD COLUMN IF NOT EXISTS image_path text;

COMMENT ON COLUMN public.units.image_path IS 'Relative path in the private workbook-assets bucket for the unit photo.';

NOTIFY pgrst, 'reload schema';
