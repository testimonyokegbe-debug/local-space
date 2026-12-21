import { NextResponse } from "next/server";
import { pool } from "../../../../lib/db";
import { createClient } from "../../../../lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ businesses: [] }, { status: 401 });
    }

    const { rows } = await pool.query(
      "SELECT * FROM stores WHERE owner_id = $1 ORDER BY id",
      [user.id]
    );

    return NextResponse.json({ businesses: rows });
  } catch {
    return NextResponse.json({ businesses: [] }, { status: 500 });
  }
}