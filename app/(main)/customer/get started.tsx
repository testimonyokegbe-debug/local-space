"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Store, Users, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import Slide from "@/components/Slide";

const MARKET_HREF = "#market";

function getGreeting() {
  const hour = new Date().getHours();

  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const stats = [
  { value: "5+", label: "Registered Businesses", Icon: Store },
  { value: "75+", label: "Active Customers", Icon: Users },
];

export default function GetStarted() {
  const [greeting, setGreeting] = useState("");
  const [name, setName] = useState("");

  useEffect(() => {
    setGreeting(getGreeting());

    // the logged-in person's username
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        const u = data.user;
        if (!u) return;
        setName(
          u.user_metadata?.username ??
            u.user_metadata?.full_name ??
            u.email?.split("@")[0] ??
            ""
        );
      });
  }, []);

  return (
    <>
      {/* Greeting: from the left */}
      <Slide from="left" className="text-white">
        <h1 className="min-h-[1.2em] text-3xl font-bold md:text-5xl">
          {greeting}
          {name ? "," : ""}{" "}
          {name && <span className="text-[#c4b5fd]">{name}</span>}
        </h1>
      </Slide>

      {/* Get Started section */}
      <section id="get-started" className="mx-auto w-full max-w-6xl scroll-mt-28 px-4 py-16">
        {/* Tagline: from the top */}
        <Slide from="top" delay={0.3}>
          <p className="mx-auto max-w-2xl text-center text-xl font-semibold text-white md:text-3xl">
            Explore stores.{" "}
            <span className="text-[#e8960f]">Discover services.</span>{" "}
            <span className="text-[#c4b5fd]">
              Connect with businesses and owners.
            </span>
          </p>
        </Slide>

        {/* Picture to Get started button: from the bottom */}
        <Slide from="bottom" delay={0.6} className="mt-12 grid gap-10 md:grid-cols-2 md:items-stretch">
          <div className="relative min-h-[320px] w-full overflow-hidden rounded-3xl border border-[#e8960f]/40 shadow-xl">
            <Image
              src="/images/philosophy.jpg"
              alt="Welcoming customers to Local Space"
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 50vw"
              priority
            />
          </div>

          <div className="flex flex-col gap-8">
            <div className="grid grid-cols-2 gap-6">
              {stats.map(({ value, label, Icon }) => (
                <div
                  key={label}
                  className="rounded-2xl border border-white/10 bg-[#3b3478]/60 p-6 backdrop-blur"
                >
                  <Icon className="h-9 w-9 text-[#e8960f]" strokeWidth={1.75} />
                  <p className="mt-4 text-5xl font-bold text-white">{value}</p>
                  <p className="mt-1 text-sm text-white/80">{label}</p>
                </div>
              ))}
            </div>

            <p className="text-base leading-relaxed text-white/85">
              LocalSpace is a digital marketplace connecting businesses with
              customers. We help local businesses establish an online presence,
              showcase their products and services, and reach more people.
              Discover more, explore more, all in one place.
            </p>

            <div className="flex flex-col items-start gap-3">
              <p className="text-base font-medium text-white">
                Ready to explore the marketplace? Jump right in.
              </p>
              <Link
                href={MARKET_HREF}
                className="inline-flex items-center gap-2 rounded-full bg-[#e8960f] px-8 py-3 text-base font-semibold text-[#1e1b4b] shadow-lg transition hover:brightness-110"
              >
                Get started
                <ArrowRight className="h-5 w-5" />
              </Link>
            </div>
          </div>
        </Slide>
      </section>
    </>
  );
}