// Save as: lib/stock.ts
import type { PoolClient } from "pg";

// Call inside a transaction. Takes all the stock for an order, or none of it.
export async function takeStock(client: PoolClient, order: any): Promise<boolean> {
  const lines = order.items?.length
    ? order.items
    : [{ id: order.variant_id, qty: order.quantity }]; // older or single orders

  await client.query("SAVEPOINT stock");
  for (const line of lines) {
    const result = await client.query(
      line.id
        ? "UPDATE product_variants SET quantity = quantity - $1 WHERE id::text = $2 AND quantity >= $1"
        : "UPDATE products SET quantity = quantity - $1 WHERE id = $2 AND quantity >= $1",
      [line.qty, line.id ?? order.product_id]
    );
    if (!result.rowCount) {
      await client.query("ROLLBACK TO SAVEPOINT stock");
      return false;
    }
  }
  return true;
}