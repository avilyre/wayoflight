ALTER TABLE characters ALTER COLUMN current_hp TYPE double precision;

CREATE TABLE character_combat (
  character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
  page_id uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  state jsonb NOT NULL
);

CREATE TABLE character_rewards (
  character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
  bundle jsonb NOT NULL
);
