CREATE TABLE character_achievements (
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  achievement_id text NOT NULL,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  acknowledged_at timestamptz,
  PRIMARY KEY (character_id, achievement_id)
);

INSERT INTO character_achievements (character_id, achievement_id, unlocked_at, acknowledged_at)
SELECT c.id, a.achievement_id, a.unlocked_at, a.acknowledged_at
FROM user_achievements a
JOIN characters c ON c.user_id = a.user_id;

CREATE TABLE character_achievement_slots_new (
  character_id uuid NOT NULL,
  slot integer NOT NULL CHECK (slot BETWEEN 1 AND 3),
  achievement_id text NOT NULL,
  PRIMARY KEY (character_id, slot),
  UNIQUE (character_id, achievement_id),
  FOREIGN KEY (character_id, achievement_id)
    REFERENCES character_achievements(character_id, achievement_id) ON DELETE CASCADE
);

INSERT INTO character_achievement_slots_new (character_id, slot, achievement_id)
SELECT character_id, slot, achievement_id FROM character_achievement_slots;

DROP TABLE character_achievement_slots;
ALTER TABLE character_achievement_slots_new RENAME TO character_achievement_slots;
DROP TABLE user_achievements;
ALTER TABLE characters DROP CONSTRAINT characters_id_user_id_key;
