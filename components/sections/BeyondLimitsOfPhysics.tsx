"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { BEYOND_LIMITS } from "@/lib/content";

const itemVariants = {
  hidden: { opacity: 0, y: 30 },
  show: { opacity: 1, y: 0 },
};

export function BeyondLimitsOfPhysics() {
  return (
    <section
      className="content-section bg-black relative overflow-hidden"
      id="beyond-limits"
      aria-label="Beyond The Limits of Physics"
    >
      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <div className="lg:pr-8">
            <p className="section-eyebrow">Roadster engineering</p>
            <h2 className="section-title mb-6">
              {BEYOND_LIMITS.kicker}
            </h2>
            <p className="section-copy">
              {BEYOND_LIMITS.body}
            </p>
          </div>
          <motion.div
            variants={itemVariants}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.2 }}
            className="relative overflow-hidden border border-white/[.1] aspect-video lg:aspect-[4/3]"
            style={{ transitionDelay: "0.1s" }}
          >
            <Image
              src="/images/roadster/roadster-performance.jpg"
              alt="Tesla Roadster multi-mode fan and suction system"
              fill
              sizes="(max-width: 1024px) 100vw, 1024px"
              className="object-cover w-full h-full"
            />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
