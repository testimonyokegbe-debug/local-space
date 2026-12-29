"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const STRONG = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/;

export default function ResetPassword() {
  const [supabase] = useState(() => createClient());
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");

  const save = async () => {
    if (!STRONG.test(password)) {
      return setMessage("Use 8+ characters with upper case, lower case, a number and a symbol.");
    }
    if (password !== confirm) return setMessage("Passwords do not match.");
    setMessage("Saving...");
    const { error } = await supabase.auth.updateUser({ password });
    setMessage(error ? error.message : "Password changed.");
  };

  const input =
    "w-full rounded-lg border border-white/30 bg-black/20 px-4 py-2 outline-none focus:ring-2 focus:ring-[#c4b5fd]";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#1e1b4b] p-6">
      <div className="flex w-full max-w-sm flex-col gap-4 rounded-3xl border border-white/20 bg-white/10 p-8 text-white">
        <h1 className="text-2xl font-bold">New password</h1>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
          placeholder="New password" className={input} />
        <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
          placeholder="Confirm password" className={input} />
        <button onClick={save} className="rounded-full bg-[#c4b5fd] py-2.5 font-medium text-gray-900">
          Save password
        </button>
        {message && <p className="text-sm text-gray-200">{message}</p>}
        <Link href="/customer" className="text-center text-sm text-[#c4b5fd] hover:underline">
          Continue
        </Link>
      </div>
    </main>
  );
}