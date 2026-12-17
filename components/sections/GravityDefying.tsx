"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { GRAVITY_DEFYING } from "@/lib/content";

const itemVariants = {
  hidden: { opacity: 0, y: 30 },
  show: { opacity: 1, y: 0 },
};

export function GravityDefying() {
  return (
    <section
      className="content-section bg-black relative overflow-hidden"
      id="gravity-defying"
      aria-label="Gravity Defying"
    >
      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <motion.div
            variants={itemVariants}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.2 }}
            className="relative overflow-hidden border border-white/[.1] aspect-video lg:aspect-[4/3] order-1 lg:order-2"
            style={{ transitionDelay: "0.1s" }}
          >
            <Image
              src="/images/roadster/roadster-thrusters.jpg"
              alt="Tesla Roadster cold-gas thrusters"
              fill
              sizes="(max-width: 1024px) 100vw, 1024px"
              className="object-cover w-full h-full"
            />
          </motion.div>
          <div className="lg:pl-8 order-2 lg:order-1">
            <p className="section-eyebrow">Precision in flight</p>
            <h2 className="section-title mb-6">
              {GRAVITY_DEFYING.kicker}
            </h2>
            <p className="section-copy">
              {GRAVITY_DEFYING.body}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
