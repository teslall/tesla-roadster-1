"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { HERO_IMAGE } from "@/lib/assets";
import { HERO_CAPABILITIES } from "@/lib/content";
import { useExperience } from "@/components/navigation/ExperienceProvider";

export function Hero() {
  const { openReservation, openUpdates } = useExperience();

  return (
    <section className="hero-section relative isolate min-h-[100svh] overflow-hidden bg-black">
      <Image
        src={HERO_IMAGE.local}
        alt="Tesla Roadster exterior in a dramatic studio setting"
        fill
        priority
        sizes="100vw"
        className="hero-background object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="hero-vignette pointer-events-none absolute inset-0"
      />
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="hero-content absolute inset-x-0 z-10 flex -translate-y-1/2 flex-col items-center px-5 text-center sm:px-8"
      >
        <h1 className="w-full">
          <Image
            src="/images/roadster-wordmark.svg"
            alt="Roadster"
            width={760}
            height={150}
            priority
            sizes="(max-width: 768px) 96vw, 760px"
            className="hero-wordmark"
          />
        </h1>
        <div className="mt-7 flex w-full max-w-[30rem] flex-col gap-3 sm:mt-9 sm:flex-row sm:justify-center">
          <button
            type="button"
            className="cta-button cta-button-primary"
            onClick={() => openReservation()}
          >
            Reserve now
          </button>
          <button
            type="button"
            className="cta-button"
            onClick={openUpdates}
          >
            Get updates
          </button>
        </div>
      </motion.div>
      <div className="absolute inset-x-0 bottom-5 z-10 px-4 sm:bottom-7">
        <ul className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-x-5 gap-y-2 text-center text-[0.57rem] font-medium uppercase tracking-[0.13em] text-white/65 sm:gap-x-10 sm:text-[0.65rem] sm:tracking-[0.2em]">
          {HERO_CAPABILITIES.map((capability) => (
            <li key={capability}>{capability}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
