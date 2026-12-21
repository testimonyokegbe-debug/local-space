"use client";

import { useState } from "react";
import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";
import { ArrowRight, Clock, Mail, MapPin } from "lucide-react";

export default function Contact() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle"
  );
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    setErrorMsg("");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName, lastName, email, phone, message }),
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error ?? "Something went wrong. Please try again.");
        setStatus("error");
        return;
      }

      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");
      setMessage("");
      setStatus("sent");
    } catch {
      setErrorMsg("Network error. Please check your connection.");
      setStatus("error");
    }
  };

  const inputClass =
    "w-full rounded-lg border border-white/20 bg-white/10 px-4 py-3 text-sm text-white placeholder-white/50 outline-none transition focus:border-amber-400 focus:bg-white/15";

  const labelClass = "text-xs font-medium text-white";

  return (
    <section
      id="contact"
      className="relative mx-auto w-full max-w-6xl overflow-hidden rounded-3xl bg-gradient-to-br from-[#1e1b4b] via-[#2e2a7a] to-[#312e81] px-6 py-16 md:px-12 md:py-20"
    >
      {/* background grid + soft circles */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-indigo-400/10" />
      <div className="pointer-events-none absolute -bottom-32 -right-20 h-80 w-80 rounded-full bg-amber-400/10" />

      <div className="relative grid items-center gap-12 lg:grid-cols-2">
        {/* LEFT: info */}
        <div>
          <span className="inline-flex items-center gap-2 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-amber-400">
            <Mail size={12} />
            Get in touch
          </span>

          <h1 className="mt-6 text-4xl font-extrabold leading-tight text-white md:text-5xl">
            Contact Us
            <br />
            Let&apos;s Get in Touch
          </h1>

          <p className="mt-5 max-w-md text-base text-indigo-100">
            Have questions, feedback, or need help? Reach out to our team.
          </p>

          <div className="mt-8 flex flex-col gap-4 text-sm text-indigo-100">
            <a
              href="mailto:okegbetestimony@yahoo.com"
              className="flex items-center gap-3 hover:text-white"
            >
              <Mail size={18} className="text-indigo-200" />
              okegbetestimony@yahoo.com
            </a>
            <p className="flex items-center gap-3">
              <MapPin size={18} className="text-indigo-200" />
              Port Harcourt, Nigeria
            </p>
            <p className="flex items-center gap-3">
              <Clock size={18} className="text-indigo-200" />
              Response within 2 hours
            </p>
          </div>

          {/* decorative nodes */}
          <svg
            className="mt-10 hidden h-28 w-28 md:block"
            viewBox="0 0 120 120"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M10 25 H45 Q55 25 55 35 V55 Q55 65 65 65 H90"
              stroke="#f59e0b"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M55 65 V85 Q55 95 45 95 H30"
              stroke="#818cf8"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="10" cy="25" r="6" fill="#f59e0b" />
            <circle cx="95" cy="65" r="6" fill="#f59e0b" />
            <circle cx="28" cy="95" r="6" fill="#818cf8" />
            <circle cx="95" cy="15" r="6" fill="#818cf8" />
            <path
              d="M95 21 V65"
              stroke="#818cf8"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* RIGHT: form card */}
        <form
          onSubmit={handleSubmit}
          className="flex w-full flex-col gap-5 rounded-3xl border border-white/20 bg-white/10 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_20px_40px_rgba(0,0,0,0.35)] backdrop-blur-xl md:p-8"
        >
          <div>
            <h2 className="text-xl font-bold text-white">Send a Message</h2>
            <p className="text-sm text-indigo-100">
              We&apos;d love to hear from you
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="firstName" className={labelClass}>
                First Name *
              </label>
              <input
                id="firstName"
                type="text"
                required
                placeholder="John"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="lastName" className={labelClass}>
                Last Name *
              </label>
              <input
                id="lastName"
                type="text"
                required
                placeholder="Smith"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className={labelClass}>
                Your Email *
              </label>
              <input
                id="email"
                type="email"
                required
                placeholder="johnsmith@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="phone" className={labelClass}>
                Phone Number *
              </label>
              <PhoneInput
                defaultCountry="NG"
                international
                withCountryCallingCode
                addInternationalOption={false}
                value={phone}
                onChange={(value) => setPhone(value ?? "")}
                className="flex h-[46px] w-full items-center gap-2 rounded-lg !border !border-white/20 !bg-white/10 px-3 text-white focus-within:!border-amber-400 [&_.PhoneInputCountry]:!mr-0 [&_.PhoneInputCountrySelectArrow]:!text-white [&_.PhoneInputCountrySelectArrow]:!opacity-70 [&_input]:!h-full [&_input]:!border-0 [&_input]:!bg-transparent [&_input]:!p-0 [&_input]:!text-sm [&_input]:!text-white [&_input]:!shadow-none [&_input]:!outline-none [&_input::placeholder]:!text-white/50 [&_option]:text-black"
                numberInputProps={{
                  id: "phone",
                  required: true,
                  placeholder: "Phone number",
                }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="message" className={labelClass}>
              Your Message *
            </label>
            <textarea
              id="message"
              rows={5}
              required
              placeholder="How can we help you?"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={`${inputClass} resize-none`}
            />
          </div>

          {status === "sent" && (
            <p className="rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-300">
              Message sent! We&apos;ll get back to you soon.
            </p>
          )}
          {status === "error" && (
            <p className="rounded-lg border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm text-red-300">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={status === "sending"}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-500 to-amber-400 px-8 py-3 text-xs font-bold uppercase tracking-widest text-[#1e1b4b] shadow-lg transition hover:from-amber-400 hover:to-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {status === "sending" ? "Sending..." : "Submit"}
            {status !== "sending" && <ArrowRight size={16} />}
          </button>
        </form>
      </div>
    </section>
  );
}