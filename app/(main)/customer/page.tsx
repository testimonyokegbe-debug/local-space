import Greeting from "./get started";
import MarketPlace from "./market";
import Testimonials from "./testimonials";
import Contact from "./contact";
import { assets } from "@/lib/assets";

export default function CustomerMainPage() {
  return (
    <main className="min-h-[70vh]">
      {/* Greeting + market card, with the background image behind them.
          -mt-20 pulls the photo up behind the navbar; pt-36 keeps the
          content where it was. */}
      <section
        id="get-started"
        className="relative -mt-20 border-b border-[#d4a63a]/60 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${assets.Localspace})` }}
      >
        {/* light neutral shade (no blue tint) so the white text stays readable */}
        <div className="absolute inset-0 bg-black/35" />

        <div className="relative mx-auto max-w-6xl px-6 pb-16 pt-36">
          <Greeting name="Testimony" />

          <div id="market" className="mt-10 scroll-mt-24">
            <MarketPlace />
          </div>
        </div>
      </section>

      {/* Everything below keeps the plain dark blue background */}
      <section className="mx-auto max-w-6xl px-6 pb-16 pt-16">
        <div id="testimonials" className="scroll-mt-24">
          <Testimonials />
        </div>

        <div id="contact" className="mt-16 scroll-mt-24">
          <Contact />
        </div>
      </section>
    </main>
  );
}