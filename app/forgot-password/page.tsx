"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPassword() {
  const captcha = useRef<TurnstileInstance>(null);
  const [captchaToken, setCaptchaToken] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const send = async () => {
    if (!email.trim()) return setMessage("Enter your email.");
    if (!captchaToken) return setMessage("Please wait for the human check to finish.");
    setMessage("Sending...");
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
      captchaToken,
    });
    setMessage(error ? error.message : "Check your email for the reset link.");
    // each check works once, so get a fresh one
    setCaptchaToken("");
    captcha.current?.reset();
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
        <Turnstile
          ref={captcha}
          siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
          onSuccess={setCaptchaToken}
          onExpire={() => setCaptchaToken("")}
          options={{ size: "flexible" }}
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