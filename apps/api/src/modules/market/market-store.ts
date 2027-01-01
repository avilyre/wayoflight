import type { Pool, PoolClient } from 'pg'

export interface StoredListing {
  id: string
  sellerCharacterId: string
  itemId: string
  quantity: number
  unitPrice: number
  createdAt: Date
}

export interface ListingWithSellerUser extends StoredListing {
  sellerUserId: string
}

const listingColumns = `
  id,
  seller_character_id AS "sellerCharacterId",
  item_id AS "itemId",
  quantity,
  unit_price AS "unitPrice",
  created_at AS "createdAt"
`

export async function readAllListings(
  pool: Pool | PoolClient,
): Promise<StoredListing[]> {
  const result = await pool.query<StoredListing>(
    `SELECT ${listingColumns}
     FROM market_listings
     ORDER BY created_at DESC, id DESC`,
  )
  return result.rows
}

export async function readSellerListings(
  pool: Pool | PoolClient,
  sellerCharacterId: string,
): Promise<StoredListing[]> {
  const result = await pool.query<StoredListing>(
    `SELECT ${listingColumns}
     FROM market_listings
     WHERE seller_character_id = $1
     ORDER BY created_at DESC, id DESC`,
    [sellerCharacterId],
  )
  return result.rows
}

export async function countSellerListings(
  client: PoolClient,
  sellerCharacterId: string,
): Promise<number> {
  const result = await client.query<{ count: string }>(
    'SELECT count(*)::text AS count FROM market_listings WHERE seller_character_id = $1',
    [sellerCharacterId],
  )
  return Number(result.rows[0]?.count ?? 0)
}

export async function insertListing(
  client: PoolClient,
  listing: {
    id: string
    sellerCharacterId: string
    itemId: string
    quantity: number
    unitPrice: number
  },
): Promise<StoredListing> {
  const result = await client.query<StoredListing>(
    `INSERT INTO market_listings (id, seller_character_id, item_id, quantity, unit_price)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${listingColumns}`,
    [
      listing.id,
      listing.sellerCharacterId,
      listing.itemId,
      listing.quantity,
      listing.unitPrice,
    ],
  )
  return result.rows[0]!
}

export async function readListingSellerUser(
  pool: Pool | PoolClient,
  listingId: string,
): Promise<{ sellerCharacterId: string; sellerUserId: string } | null> {
  const result = await pool.query<{
    sellerCharacterId: string
    sellerUserId: string
  }>(
    `SELECT m.seller_character_id AS "sellerCharacterId", c.user_id AS "sellerUserId"
     FROM market_listings m
     JOIN characters c ON c.id = m.seller_character_id
     WHERE m.id = $1`,
    [listingId],
  )
  return result.rows[0] ?? null
}

export async function lockListing(
  client: PoolClient,
  listingId: string,
): Promise<StoredListing | null> {
  const result = await client.query<StoredListing>(
    `SELECT ${listingColumns}
     FROM market_listings
     WHERE id = $1
     FOR UPDATE`,
    [listingId],
  )
  return result.rows[0] ?? null
}

export async function updateListingQuantity(
  client: PoolClient,
  listingId: string,
  quantity: number,
): Promise<StoredListing> {
  const result = await client.query<StoredListing>(
    `UPDATE market_listings
     SET quantity = $2
     WHERE id = $1
     RETURNING ${listingColumns}`,
    [listingId, quantity],
  )
  return result.rows[0]!
}

export async function deleteListing(client: PoolClient, listingId: string) {
  await client.query('DELETE FROM market_listings WHERE id = $1', [listingId])
}
