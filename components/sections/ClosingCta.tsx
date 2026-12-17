"use client";

import { motion } from "framer-motion";
import { CLOSING_CTA } from "@/lib/content";
import { useExperience } from "@/components/navigation/ExperienceProvider";

const itemVariants = {
  hidden: { opacity: 0, y: 30 },
  show: { opacity: 1, y: 0 },
};

export function ClosingCta() {
  const { openReservation, openUpdates } = useExperience();

  return (
    <section
      className="content-section bg-black relative overflow-hidden"
      id="closing-cta"
      aria-label="Closing CTA"
    >
      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
        <motion.div
          variants={itemVariants}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.3 }}
          className="inline-block mb-8 px-3 py-1 rounded-full border border-white/[.12] bg-white/[.04] text-xs font-medium text-white/[.7] tracking-widest uppercase"
        >
          Reserve your Roadster
        </motion.div>
        <motion.h2
          variants={itemVariants}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.3 }}
          className="section-title mb-6"
        >
          {CLOSING_CTA.headline}
        </motion.h2>
        <motion.p
          variants={itemVariants}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.3 }}
          className="section-copy mx-auto mb-10 max-w-2xl"
        >
          {CLOSING_CTA.body}
        </motion.p>
        <motion.div
          variants={itemVariants}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.3 }}
          className="flex flex-col sm:flex-row gap-4 justify-center"
        >
          <button
            type="button"
            onClick={() => openReservation()}
            className="cta-button cta-button-primary"
          >
            {CLOSING_CTA.primaryLabel}
          </button>
          <button
            type="button"
            onClick={openUpdates}
            className="cta-button"
          >
            {CLOSING_CTA.secondaryLabel}
          </button>
        </motion.div>
        <p className="mt-10 text-xs text-white/[.4] max-w-2xl mx-auto leading-relaxed">
          Independent portfolio recreation. CTA is part of this demo only — it
          does not connect to Tesla&rsquo;s actual reservation checkout.
        </p>
      </div>
    </section>
  );
}
