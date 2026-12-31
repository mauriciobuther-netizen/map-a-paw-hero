CREATE TABLE public.veterinary_coordinates (place_id text PRIMARY KEY, latitude double precision NOT NULL CHECK(latitude BETWEEN -90 AND 90), longitude double precision NOT NULL CHECK(longitude BETWEEN -180 AND 180), verified_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.veterinary_coordinates TO authenticated;
GRANT ALL ON public.veterinary_coordinates TO service_role;
ALTER TABLE public.veterinary_coordinates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed in users read fresh veterinary coordinates" ON public.veterinary_coordinates FOR SELECT TO authenticated USING (verified_at > now() - interval '30 days');
CREATE INDEX veterinary_coordinates_verified_idx ON public.veterinary_coordinates(verified_at);