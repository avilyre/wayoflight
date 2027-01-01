CREATE TABLE market_listings (
  id uuid PRIMARY KEY,
  seller_character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  item_id text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price integer NOT NULL CHECK (unit_price >= 1 AND unit_price <= 999999),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX market_listings_recent_idx ON market_listings (created_at DESC, id DESC);
CREATE INDEX market_listings_seller_idx ON market_listings (seller_character_id, created_at DESC, id DESC);
