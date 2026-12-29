import { NextResponse } from "next/server";
import { pool } from "../../../lib/db";
import { toService, parseService } from "../../../lib/services";
import { getMyBusinessSpaceId } from "../../../lib/businessSpace";

// GET /api/services -> list only MY services (drafts too)
export async function GET() {
  try {
    const businessSpaceId = await getMyBusinessSpaceId();

    if (!businessSpaceId) {
      return NextResponse.json([]);
    }

    const { rows } = await pool.query(
      "SELECT * FROM services WHERE store_id = $1 ORDER BY created_at DESC",
      [businessSpaceId]
    );
    return NextResponse.json(rows.map(toService));
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Could not load services." },
      { status: 500 }
    );
  }
}

// POST /api/services -> add a service to MY business space
export async function POST(req: Request) {
  const businessSpaceId = await getMyBusinessSpaceId();

  if (!businessSpaceId) {
    return NextResponse.json(
      { error: "Create your business space first." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);

  if (!body) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { data, error } = parseService(body);

  if (!data) {
    return NextResponse.json({ error }, { status: 400 });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO services
        (name, price, availability, days, time_from, time_to,
         phone, location, social, image, variants, store_id, status, transport, unit)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       RETURNING *`,
      [
        data.name,
        data.price,
        data.availability,
        data.days,
        data.timeFrom,
        data.timeTo,
        data.phone,
        data.location,
        data.social,
        data.image,
        JSON.stringify(data.variants),
        businessSpaceId,
        data.status,
        JSON.stringify(data.transport),
        data.unit,
      ]
    );

    return NextResponse.json(toService(rows[0]), { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Could not save service." },
      { status: 500 }
    );
  }
}