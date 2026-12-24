CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- The address is encrypted. The HMAC allows lookup without storing it in the clear.
  email_enc     text,
  email_hmac    text UNIQUE,
  password_hash text,
  is_demo       boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (is_demo OR (email_enc IS NOT NULL AND email_hmac IS NOT NULL AND password_hash IS NOT NULL))
);

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX ON sessions (user_id);

CREATE TABLE consents (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  purpose    text NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE UNIQUE INDEX one_active_consent ON consents (user_id) WHERE revoked_at IS NULL;

CREATE TABLE reports (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq        bigint GENERATED ALWAYS AS IDENTITY,
  user_id    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  consent_id uuid NOT NULL REFERENCES consents ON DELETE CASCADE,
  source     text NOT NULL CHECK (source IN ('sample', 'simulated')),
  sample_id  text NOT NULL,
  data       jsonb NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX ON reports (user_id, seq DESC);
CREATE INDEX ON reports (expires_at);

CREATE TABLE plans (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  report_id      uuid NOT NULL UNIQUE REFERENCES reports ON DELETE CASCADE,
  engine_version text NOT NULL,
  cash_paise     bigint NOT NULL CHECK (cash_paise >= 0),
  plan           jsonb NOT NULL,
  outcome        jsonb,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE plan_actions_done (
  plan_id    uuid NOT NULL REFERENCES plans ON DELETE CASCADE,
  action_key text NOT NULL,
  done_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (plan_id, action_key)
);

CREATE TABLE disputes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  report_id   uuid NOT NULL REFERENCES reports ON DELETE CASCADE,
  account_id  text NOT NULL,
  lender      text NOT NULL,
  kind        text NOT NULL,
  letter      text NOT NULL,
  filed_on    date NOT NULL,
  resolved_on date,
  UNIQUE (report_id, account_id),
  CHECK (resolved_on >= filed_on)
);
CREATE INDEX ON disputes (user_id);

-- Records who did what. It holds no personal data and survives account deletion.
CREATE TABLE audit_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    uuid,
  event      text NOT NULL,
  subject_id uuid,
  at         timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION audit_log_is_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only';
END $$;
CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_is_append_only();
