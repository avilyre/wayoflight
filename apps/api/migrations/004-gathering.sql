CREATE TABLE character_gathering (
  character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
  id uuid NOT NULL,
  item_id text NOT NULL,
  target integer NOT NULL CHECK (target BETWEEN 1 AND 10),
  collected integer NOT NULL DEFAULT 0 CHECK (collected BETWEEN 0 AND target),
  revision integer NOT NULL,
  duration_ms integer NOT NULL CHECK (duration_ms > 0),
  ready_at timestamptz NOT NULL,
  stopped boolean NOT NULL DEFAULT false
);
