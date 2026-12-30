import { assets } from "@/lib/assets";
import AuthCard from "@/components/AuthCard";

export default function Home() {
  return (
    <main>
      <section className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden bg-black text-white md:px-4 md:py-12">
        {/* phones: whole video on top. 768px up: full background */}
        <video
          className="h-auto w-full md:absolute md:inset-0 md:h-full md:object-cover"
          src={assets.landingVideo}
          poster={assets.poster}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
        />
        <div className="absolute inset-0 hidden bg-black/50 md:block" />

        <div className="relative z-10 w-full max-w-4xl px-4 py-6 md:p-0">
          <AuthCard />
        </div>
      </section>
    </main>
  );
}