CREATE TABLE characters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (name COLLATE "C" ~ '^[A-Za-z]{3,20}$'),
  model_id text NOT NULL CHECK (model_id = 'male-01'),
  level integer NOT NULL CHECK (level >= 1),
  experience integer NOT NULL CHECK (experience >= 0),
  strength numeric(12,2) NOT NULL CHECK (strength >= 0),
  defense numeric(12,2) NOT NULL CHECK (defense >= 0),
  speed numeric(12,2) NOT NULL CHECK (speed >= 0),
  current_hp integer NOT NULL CHECK (current_hp >= 0 AND current_hp <= max_hp),
  max_hp integer NOT NULL CHECK (max_hp > 0),
  gold integer NOT NULL CHECK (gold >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX characters_name_key ON characters (lower(name COLLATE "C"));
