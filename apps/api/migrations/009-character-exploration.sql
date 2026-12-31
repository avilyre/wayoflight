CREATE TABLE character_exploration (
  character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
  location_id text,
  area_id text,
  revision integer NOT NULL CHECK (revision >= 0),
  CHECK ((location_id IS NULL) = (area_id IS NULL))
);

UPDATE character_gathering SET stopped = true WHERE NOT stopped;
