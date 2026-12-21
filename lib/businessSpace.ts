import { pool } from "./db";
import { createClient } from "./supabase/server";

// returns the id of the logged-in user's business that can have SERVICES:
// a service business, or a duo business (duo has both sections)
export async function getMyBusinessSpaceId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { rows } = await pool.query(
    `SELECT id FROM stores
     WHERE owner_id = $1
       AND is_created = true
       AND (seller_type = 'service' OR business_mode = 'duo')
     ORDER BY (seller_type = 'service') DESC
     LIMIT 1`,
    [user.id]
  );

  return rows[0]?.id ?? null;
}