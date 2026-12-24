CREATE TABLE character_masteries (
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  family text NOT NULL CHECK (family IN ('sword', 'bow')),
  xp integer NOT NULL CHECK (xp BETWEEN 0 AND 55),
  PRIMARY KEY (character_id, family)
);
