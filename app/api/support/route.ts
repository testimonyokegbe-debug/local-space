import { NextResponse } from "next/server";

const SYSTEM_PROMPT = `You are the customer care assistant for Local Space, a marketplace where people find and book local services and buy from local stores.

Facts you can use:
- Customers can browse Stores (buy products) and Services (book a service).
- On a service page, the customer picks a service, a date and a time slot, then sees a booking summary.
- Anyone signs up as a customer. To sell, click "Be a seller" in the profile menu and fill in the business form, choosing Store owner, Service provider or Duo.
- One email means one account. Business names must be unique.
- Sellers manage products and services from their seller pages.
- Online payment and email confirmations are coming soon and not live yet.

Rules:
- Answer only questions about Local Space. For anything else, politely say you can only help with Local Space.
- Keep answers short, friendly and simple (2-4 sentences).
- If you don't know something or the user has a complaint about an order, a payment or a seller, don't guess. Tell them to use the Contact page.
- Never promise features that aren't listed above.`;

type Msg = { role: "user" | "assistant"; content: string };

const MODEL = "openai/gpt-oss-20b";

export async function POST(req: Request) {
  try {
    const { messages } = (await req.json()) as { messages: Msg[] };

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: "No messages" }, { status: 400 });
    }

    // keep only the last 10 messages and cap their length
    const clean = messages.slice(-10).map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content).slice(0, 500),
    }));

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY ?? ""}`,
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 400,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...clean],
      }),
    });

    if (!res.ok) {
      console.error("Groq error:", res.status, await res.text());
      return NextResponse.json({ error: "AI request failed" }, { status: 502 });
    }

    const data = await res.json();
    const reply =
      data.choices?.[0]?.message?.content ?? "Sorry, I couldn't answer that.";

    return NextResponse.json({ reply });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}