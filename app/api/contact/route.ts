import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { pool } from "../../../lib/db";

const escapeHtml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export async function POST(req: Request) {
  try {
    const b = await req.json();

    const firstName = String(b.firstName ?? "").trim();
    const lastName = String(b.lastName ?? "").trim();
    const email = String(b.email ?? "").trim();
    const phone = String(b.phone ?? "").trim();
    const message = String(b.message ?? "").trim();

    if (!firstName || !lastName || !email || !message) {
      return NextResponse.json(
        { error: "Please fill in all required fields." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (message.length > 3000) {
      return NextResponse.json(
        { error: "Message is too long (max 3000 characters)." },
        { status: 400 }
      );
    }

    // 1. save first, so the message is never lost
    await pool.query(
      `INSERT INTO contact_messages (first_name, last_name, email, phone, message)
       VALUES ($1, $2, $3, $4, $5)`,
      [firstName, lastName, email, phone || null, message]
    );

    // 2. email it to you
const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  // dev only: some antivirus/proxies break the certificate chain on this PC
  tls: {
    rejectUnauthorized: process.env.NODE_ENV === "production",
  },
});

    await transporter.sendMail({
      from: `"Local Space Contact" <${process.env.SMTP_USER}>`,
      to: process.env.CONTACT_TO_EMAIL,
      replyTo: email, // hitting Reply answers the sender directly
      subject: `New message from ${firstName} ${lastName}`,
      text: `Name: ${firstName} ${lastName}\nEmail: ${email}\nPhone: ${
        phone || "-"
      }\n\n${message}`,
      html: `
        <h2>New contact message</h2>
        <p><strong>Name:</strong> ${escapeHtml(firstName)} ${escapeHtml(lastName)}</p>
        <p><strong>Email:</strong> ${escapeHtml(email)}</p>
        <p><strong>Phone:</strong> ${escapeHtml(phone || "-")}</p>
        <p><strong>Message:</strong></p>
        <p>${escapeHtml(message).replace(/\n/g, "<br />")}</p>
      `,
    });
    
    // 3. confirmation to the visitor
    await transporter.sendMail({
      from: `"Local Space" <${process.env.SMTP_USER}>`,
      to: email,
      replyTo: process.env.CONTACT_TO_EMAIL,
      subject: "We received your message",
      text: `Hi ${firstName},\n\nThanks for contacting Local Space. We got your message and will reply soon.\n\nYour message:\n${message}\n\n- Local Space`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/contact failed:", err);
    return NextResponse.json(
      { error: "Could not send your message. Please try again." },
      { status: 500 }
    );
  }
}