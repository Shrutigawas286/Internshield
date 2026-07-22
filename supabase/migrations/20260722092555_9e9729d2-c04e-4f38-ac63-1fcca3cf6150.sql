
CREATE TABLE public.scam_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text,
  recruiter_email text,
  recruiter_phone text,
  offer_text text NOT NULL,
  risk_score integer NOT NULL,
  risk_level text NOT NULL,
  fraud_indicators jsonb NOT NULL DEFAULT '[]'::jsonb,
  ai_explanation text,
  user_comments text,
  reported_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'Pending'
);

GRANT SELECT, INSERT ON public.scam_reports TO anon, authenticated;
GRANT ALL ON public.scam_reports TO service_role;

ALTER TABLE public.scam_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view scam reports"
  ON public.scam_reports FOR SELECT
  USING (true);

CREATE POLICY "Anyone can submit scam reports"
  ON public.scam_reports FOR INSERT
  WITH CHECK (
    length(offer_text) > 0
    AND length(offer_text) <= 20000
    AND risk_score BETWEEN 0 AND 100
    AND risk_level IN ('Safe','Suspicious','High Risk')
  );
