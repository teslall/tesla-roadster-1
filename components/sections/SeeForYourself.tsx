"use client";

import { SEE_FOR_YOURSELF } from "@/lib/content";

export function SeeForYourself() {
  return (
    <section
      className="content-section bg-black relative overflow-hidden"
      id="see-for-yourself"
      aria-label="See For Yourself"
    >
      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="section-title mb-6">
            {SEE_FOR_YOURSELF.headline}
          </h2>
          <p className="section-copy mx-auto max-w-2xl">
            Experience Roadster up close. See the design, the thrust, and the
            engineering that takes it beyond the limits of physics.
          </p>
        </div>
      </div>
    </section>
  );
}
