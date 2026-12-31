import { NextResponse } from "next/server";
import { pool } from "../../../../../lib/db";
import { createClient } from "../../../../../lib/supabase/server";

type Ctx = { params: Promise<{ id: string }> };

// POST = CREATE the business space (turns the saved draft into the real thing, once)
export async function POST(_req: Request, { params }: Ctx) {
  const { id } = await params;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Not logged in." }, { status: 401 });
    }

    const { rows } = await pool.query(
      `UPDATE stores SET is_created = true
       WHERE id = $1 AND owner_id = $2 AND is_created = false
       RETURNING *`,
      [id, user.id]
    );

    if (!rows[0]) {
      const existing = await pool.query(
        "SELECT is_created FROM stores WHERE id = $1 AND owner_id = $2",
        [id, user.id]
      );

      if (existing.rows[0]?.is_created) {
        return NextResponse.json(
          { error: "Your business space is already created." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "Save your business information first." },
        { status: 404 }
      );
    }

    // make the user a seller (never downgrade an admin), from the server
    try {
      const result = await pool.query(
        `UPDATE public.profiles SET role = 'seller'
         WHERE id = $1 AND role IS DISTINCT FROM 'admin'`,
        [user.id]
      );
      if (result.rowCount === 0) {
        console.warn("Seller role not set for user:", user.id);
      }
    } catch (roleError) {
      console.error("Could not set seller role:", roleError);
    }

    return NextResponse.json(rows[0], { status: 201 });
  } catch (err) {
    console.error("POST /api/stores/[id]/create failed:", err);
    return NextResponse.json(
      { error: "Could not create your business space." },
      { status: 500 }
    );
  }
}