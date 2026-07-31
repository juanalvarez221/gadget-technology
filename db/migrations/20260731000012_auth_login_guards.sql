-- Progressive login guard (account lockout). Identifiers are hashed at the app layer.

CREATE TABLE IF NOT EXISTS public.auth_login_guards (
  subject_hash text PRIMARY KEY,
  failed_count integer NOT NULL DEFAULT 0 CHECK (failed_count >= 0),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS auth_login_guards_locked_until_idx
  ON public.auth_login_guards (locked_until)
  WHERE locked_until IS NOT NULL;

ALTER TABLE public.auth_login_guards ENABLE ROW LEVEL SECURITY;

-- No policies for authenticated/anon: only service_role touches this table.
REVOKE ALL ON public.auth_login_guards FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.auth_login_guards TO service_role;
