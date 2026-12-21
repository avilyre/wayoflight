ALTER TABLE characters
  ADD COLUMN achievements_revision integer NOT NULL DEFAULT 0,
  ADD UNIQUE (id, user_id);

CREATE TABLE user_achievements (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id text NOT NULL,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  acknowledged_at timestamptz,
  PRIMARY KEY (user_id, achievement_id)
);

CREATE TABLE character_achievement_slots (
  character_id uuid NOT NULL,
  user_id uuid NOT NULL,
  slot integer NOT NULL CHECK (slot BETWEEN 1 AND 3),
  achievement_id text NOT NULL,
  PRIMARY KEY (character_id, slot),
  UNIQUE (character_id, achievement_id),
  FOREIGN KEY (character_id, user_id) REFERENCES characters(id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, achievement_id) REFERENCES user_achievements(user_id, achievement_id) ON DELETE CASCADE
);

INSERT INTO user_achievements (user_id, achievement_id)
SELECT user_id, 'foundation_stone' FROM characters;
