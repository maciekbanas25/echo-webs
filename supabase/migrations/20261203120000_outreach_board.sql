-- Outreach board on echowebs.co.uk/admin/outreach (the hub's Classic board).
--
-- One shared board for everyone with outreach access: the 'admin' role, or
-- 'moderator' (used for callers: it opens only the outreach page). Leads are
-- one row each; the client writes only what changed.
--
-- outreach_places_usage counts Google Places calls per month for the
-- outreach-places edge function's cap. Service role only (RLS on, no policies).

CREATE TABLE public.outreach_prospects (
  id          text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 64),
  data        jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object' AND octet_length(data::text) <= 20000),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid DEFAULT auth.uid()
);

CREATE OR REPLACE FUNCTION public.outreach_touch()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  NEW.updated_by := auth.uid();
  IF TG_OP = 'UPDATE' THEN
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER outreach_prospects_touch
BEFORE INSERT OR UPDATE ON public.outreach_prospects
FOR EACH ROW EXECUTE FUNCTION public.outreach_touch();

CREATE OR REPLACE FUNCTION public.has_outreach_access(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(_user_id, 'admin') OR public.has_role(_user_id, 'moderator')
$$;

REVOKE ALL ON FUNCTION public.has_outreach_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_outreach_access(uuid) TO authenticated, service_role;

ALTER TABLE public.outreach_prospects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.outreach_prospects FROM anon;
REVOKE ALL ON public.outreach_prospects FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.outreach_prospects TO authenticated;

CREATE POLICY "Outreach users read the board"
ON public.outreach_prospects FOR SELECT TO authenticated
USING (public.has_outreach_access(auth.uid()));

CREATE POLICY "Outreach users add leads"
ON public.outreach_prospects FOR INSERT TO authenticated
WITH CHECK (public.has_outreach_access(auth.uid()));

CREATE POLICY "Outreach users edit leads"
ON public.outreach_prospects FOR UPDATE TO authenticated
USING (public.has_outreach_access(auth.uid()))
WITH CHECK (public.has_outreach_access(auth.uid()));

CREATE POLICY "Outreach users delete leads"
ON public.outreach_prospects FOR DELETE TO authenticated
USING (public.has_outreach_access(auth.uid()));

CREATE TABLE public.outreach_places_usage (
  month  text PRIMARY KEY CHECK (month ~ '^\d{4}-\d{2}$'),
  count  integer NOT NULL DEFAULT 0
);

ALTER TABLE public.outreach_places_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.outreach_places_usage FROM anon, authenticated;

-- Reserve one Google call if under the cap. Returns the new count, or NULL
-- when the cap is reached. Atomic, so two callers can't both slip past it.
CREATE OR REPLACE FUNCTION public.outreach_take_places_call(p_month text, p_cap integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
BEGIN
  INSERT INTO public.outreach_places_usage (month, count) VALUES (p_month, 0)
  ON CONFLICT (month) DO NOTHING;
  UPDATE public.outreach_places_usage SET count = count + 1
  WHERE month = p_month AND count < p_cap
  RETURNING count INTO n;
  RETURN n;
END;
$$;

REVOKE ALL ON FUNCTION public.outreach_take_places_call(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.outreach_take_places_call(text, integer) TO service_role;
