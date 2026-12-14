ALTER TABLE characters ADD COLUMN inventory_revision integer NOT NULL DEFAULT 0
  CHECK (inventory_revision >= 0);

CREATE TABLE character_items (
  id uuid PRIMARY KEY,
  character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  item_id text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  equipped_slot text CHECK (equipped_slot IS NULL OR (equipped_slot IN ('weapon', 'armor') AND quantity = 1)),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (character_id, equipped_slot)
);

CREATE INDEX character_items_order ON character_items(character_id, created_at, id);
