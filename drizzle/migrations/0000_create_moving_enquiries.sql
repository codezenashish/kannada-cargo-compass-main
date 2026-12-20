CREATE TABLE public.moving_enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text NOT NULL,
  moving_from text NOT NULL,
  moving_to text NOT NULL,
  moving_date date,
  service text NOT NULL,
  language text NOT NULL DEFAULT 'en',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX moving_enquiries_created_at_idx ON public.moving_enquiries (created_at DESC);
GRANT ALL ON public.moving_enquiries TO service_role;
ALTER TABLE public.moving_enquiries ENABLE ROW LEVEL SECURITY;