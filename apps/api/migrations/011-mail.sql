CREATE TABLE character_mail (
  id uuid PRIMARY KEY,
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) > 0),
  body text NOT NULL CHECK (char_length(trim(body)) > 0),
  gold integer NOT NULL DEFAULT 0 CHECK (gold >= 0),
  rewards jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(rewards) = 'array'),
  read_at timestamptz,
  claimed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL DEFAULT clock_timestamp() + interval '30 days'
);

CREATE INDEX character_mail_unread_idx
  ON character_mail (character_id, expires_at)
  WHERE read_at IS NULL;

CREATE INDEX character_mail_character_idx
  ON character_mail (character_id, created_at DESC, id DESC);

CREATE INDEX character_mail_expires_idx
  ON character_mail (expires_at);
