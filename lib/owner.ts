import { pool } from "./db";
import { createClient } from "./supabase/server";

const currentUserId = async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user?.id ?? null;
};

// is the logged-in person the owner of this store?
export async function ownsStore(storeId: unknown) {
  const userId = await currentUserId();
  const id = Number(storeId);

  if (!userId || !Number.isSafeInteger(id)) return false;

  const { rowCount } = await pool.query(
    "SELECT 1 FROM stores WHERE id = $1 AND owner_id = $2",
    [id, userId]
  );

  return Boolean(rowCount);
}

// does this product belong to one of their stores?
export async function ownsProduct(productId: string) {
  const userId = await currentUserId();

  if (!userId) return false;

  try {
    const { rowCount } = await pool.query(
      `SELECT 1 FROM products p
       JOIN stores s ON s.id = p.store_id
       WHERE p.id = $1 AND s.owner_id = $2`,
      [productId, userId]
    );

    return Boolean(rowCount);
  } catch {
    // a badly formed product id
    return false;
  }
}