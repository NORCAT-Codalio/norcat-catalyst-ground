DROP POLICY IF EXISTS "Anyone can check invite validity" ON public.invites;

CREATE OR REPLACE FUNCTION public.validate_invite(_code text, _email text)
RETURNS TABLE(id uuid, expires_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT i.id, i.expires_at FROM public.invites i
  WHERE i.invite_code = _code AND lower(i.email) = lower(_email) AND coalesce(i.used,false) = false
  LIMIT 1;
$$;
REVOKE EXECUTE ON FUNCTION public.validate_invite(text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.validate_invite(text, text) TO anon, authenticated;

DROP POLICY IF EXISTS "Users can insert companies" ON public.companies;
CREATE POLICY "Approved users without a company can insert" ON public.companies
FOR INSERT TO authenticated
WITH CHECK (
  public.is_approved_user((select auth.uid()))
  AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = (select auth.uid()) AND p.company_id IS NOT NULL)
);

DROP POLICY IF EXISTS "Anyone can submit contact form" ON public.contact_submissions;
CREATE POLICY "Anyone can submit a valid contact form" ON public.contact_submissions
FOR INSERT TO anon, authenticated
WITH CHECK (
  status = 'new'
  AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  AND length(email) <= 255
  AND length(first_name) BETWEEN 1 AND 100
  AND length(last_name) BETWEEN 1 AND 100
  AND length(topic) BETWEEN 1 AND 200
  AND length(message) BETWEEN 1 AND 5000
  AND (phone IS NULL OR length(phone) <= 50)
  AND (company IS NULL OR length(company) <= 200)
);