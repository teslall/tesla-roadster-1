"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { EDITORIAL_ITEMS } from "@/lib/content";

const itemVariants = {
  hidden: { opacity: 0, y: 30 },
  show: { opacity: 1, y: 0 },
};

export function EditorialShowcase() {
  return (
    <section
      className="content-section bg-black relative overflow-hidden"
      id="editorial"
      aria-label="Editorial showcase"
    >
      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-12 text-center lg:mb-16">
          <h2 className="section-title mb-5">
            A True Pilot&rsquo;s Car
          </h2>
          <p className="section-copy mx-auto max-w-2xl">
            Roadster can perform at levels unlike any other production car. It
            goes beyond Plaid to unlock an entirely new dimension of driving.
            It challenges the limits of design, engineering and physics to
            deliver an expertly crafted extra-terrestrial vehicle.
          </p>
        </div>

        <div className="space-y-24 lg:space-y-32">
          {EDITORIAL_ITEMS.map((item, index) => (
            <motion.div
              key={item.key}
              variants={itemVariants}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, amount: 0.2 }}
              className="relative group"
              style={{ transitionDelay: `${index * 0.1}s` }}
            >
              <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
                {index % 2 === 0 ? (
                  <>
                    <div className="lg:pr-8">
                      <h3 className="section-title mb-5 text-3xl lg:text-4xl">
                        {item.title}
                      </h3>
                      <p className="section-copy">
                        {item.body}
                      </p>
                    </div>
                    <div className="relative overflow-hidden border border-white/[.1] aspect-video lg:aspect-[4/3]">
                      <Image
                        src={item.image}
                        alt={item.alt}
                        fill
                        sizes="(max-width: 1024px) 100vw, 1024px"
                        className="object-cover w-full h-full"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="relative overflow-hidden border border-white/[.1] aspect-video lg:aspect-[4/3] order-1 lg:order-2">
                      <Image
                        src={item.image}
                        alt={item.alt}
                        fill
                        sizes="(max-width: 1024px) 100vw, 1024px"
                        className="object-cover w-full h-full"
                      />
                    </div>
                    <div className="lg:pl-8 order-2 lg:order-1">
                      <h3 className="section-title mb-5 text-3xl lg:text-4xl">
                        {item.title}
                      </h3>
                      <p className="section-copy">
                        {item.body}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
