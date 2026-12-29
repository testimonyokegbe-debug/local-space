"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const send = async () => {
    if (!email.trim()) return setMessage("Enter your email.");
    setMessage("Sending...");
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setMessage(error ? error.message : "Check your email for the reset link.");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#1e1b4b] p-6">
      <div className="flex w-full max-w-sm flex-col gap-4 rounded-3xl border border-white/20 bg-white/10 p-8 text-white">
        <h1 className="text-2xl font-bold">Forgot password</h1>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="user@example.com"
          className="w-full rounded-lg border border-white/30 bg-black/20 px-4 py-2 outline-none focus:ring-2 focus:ring-[#c4b5fd]"
        />
        <button onClick={send} className="rounded-full bg-[#c4b5fd] py-2.5 font-medium text-gray-900">
          Send reset link
        </button>
        {message && <p className="text-sm text-gray-200">{message}</p>}
        <Link href="/" className="text-center text-sm text-[#c4b5fd] hover:underline">
          Back to home
        </Link>
      </div>
    </main>
  );
}