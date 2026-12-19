"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { ROADSTER_CONFIGS } from "@/lib/content";
import { useExperience } from "@/components/navigation/ExperienceProvider";

const itemVariants = {
  hidden: { opacity: 0, y: 30 },
  show: { opacity: 1, y: 0 },
};

export function PerformanceConfigs() {
  const { openReservation } = useExperience();

  return (
    <section
      className="content-section bg-black relative overflow-hidden"
      id="performance-configs"
      aria-label="Performance configurations"
    >
      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-12 text-center lg:mb-16">
          <h2 className="section-title mb-5">
            Performance Configurations
          </h2>
          <p className="section-copy mx-auto max-w-2xl">
            Roadster is offered in three configurations. Each builds on the
            last, adding SpaceX-developed components for greater performance.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {ROADSTER_CONFIGS.map((config, index) => (
            <motion.div
              key={config.key}
              variants={itemVariants}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, amount: 0.15 }}
              className="relative overflow-hidden border border-white/[.12] bg-white/[.015] group hover:border-white/[.3] transition-colors"
              style={{ transitionDelay: `${index * 0.1}s` }}
            >
              <div className="relative aspect-video overflow-hidden">
                <Image
                  src={config.image}
                  alt={config.alt}
                  fill
                  sizes="(max-width: 768px) 100vw, 360px"
                  className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-black/[.3]" />
                <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/[.8] to-transparent">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-white/70" />
                    <span className="text-[10px] font-medium text-white/[.8] uppercase tracking-widest">
                      {config.availability}
                    </span>
                  </div>
                </div>
              </div>
              <div className="p-6 pt-4">
                <h3 className="mb-2 text-2xl font-medium text-white tracking-tight">
                  {config.name}
                </h3>
                <p className="text-base text-white/[.6] leading-relaxed">
                  {config.description}
                </p>
                <button
                  type="button"
                  className="mt-6 border-b border-white/45 pb-1 text-xs font-medium uppercase tracking-[.13em] text-white/80 transition-colors hover:border-white hover:text-white"
                  onClick={() => openReservation(config.key)}
                >
                  {config.key === "rocket"
                    ? "Request invitation"
                    : "Reserve configuration"}
                </button>
              </div>
            </motion.div>
          ))}
        </div>

        <p className="mt-10 text-xs text-white/[.4] text-center max-w-2xl mx-auto leading-relaxed">
          Seating and thruster availability vary by configuration and region.
          Not approved for public road use where noted. Reservation
          configurations and availability are subject to the listed terms.
        </p>
      </div>
    </section>
  );
}
