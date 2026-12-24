"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useExperience } from "@/components/navigation/ExperienceProvider";

const sectionLinks = [
  { label: "Design", href: "#editorial" },
  { label: "Performance", href: "#performance-configs" },
  { label: "See for yourself", href: "#see-for-yourself" },
  { label: "Support", href: "#support" },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const { openReservation, openUpdates } = useExperience();

  useEffect(() => {
    if (!open) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/[.08] bg-black/55 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <Link href="/" aria-label="Tesla Roadster home" onClick={() => setOpen(false)}>
          <Image
            src="/images/tesla-wordmark.svg"
            alt="Tesla"
            width={279}
            height={45}
            className="block h-[18px] w-auto sm:h-5"
          />
        </Link>

        <button
          type="button"
          className="flex min-h-11 items-center gap-3 px-2 text-xs font-medium tracking-[0.14em] text-white transition-colors hover:text-white/65"
          aria-expanded={open}
          aria-controls="site-navigation"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setOpen((isOpen) => !isOpen)}
        >
          <span>{open ? "CLOSE" : "MENU"}</span>
          <span aria-hidden="true" className="flex w-4 flex-col gap-[5px]">
            <span className={`h-px bg-current transition-transform ${open ? "translate-y-[3px] rotate-45" : ""}`} />
            <span className={`h-px bg-current transition-transform ${open ? "-translate-y-[3px] -rotate-45" : ""}`} />
          </span>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.nav
            id="site-navigation"
            aria-label="Main navigation"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="absolute right-4 top-full w-[min(22rem,calc(100vw-2rem))] border border-white/[.12] bg-black/95 p-5 shadow-2xl backdrop-blur-xl sm:right-8 lg:right-12"
          >
            <div className="mb-5 flex flex-col border-b border-white/[.12] pb-4">
              {sectionLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="py-3 text-sm text-white/75 transition-colors hover:text-white"
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </Link>
              ))}
            </div>
            <div className="flex flex-col gap-3">
              <button
                type="button"
                className="cta-button cta-button-primary"
                onClick={() => {
                  setOpen(false);
                  openReservation();
                }}
              >
                Reserve now
              </button>
              <button
                type="button"
                className="cta-button"
                onClick={() => {
                  setOpen(false);
                  openUpdates();
                }}
              >
                Get updates
              </button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
