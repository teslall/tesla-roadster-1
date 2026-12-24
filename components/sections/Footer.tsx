"use client";

import Link from "next/link";
import { useExperience } from "@/components/navigation/ExperienceProvider";
import { UNOFFICIAL_NOTE } from "@/lib/content";

const footerLinks = [
  { label: "Design", href: "#editorial" },
  { label: "Performance", href: "#performance-configs" },
  { label: "Disclosures", href: "#disclosures" },
  { label: "Support", href: "#support" },
];

export function Footer() {
  const { openReservation, openUpdates } = useExperience();

  return (
    <footer className="border-t border-white/[.1] bg-black">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1fr_auto] md:items-end lg:px-12">
        <div>
          <Link
            href="/"
            className="text-sm font-medium uppercase tracking-[.24em] text-white"
          >
            Roadster
          </Link>
          <nav aria-label="Footer navigation" className="mt-5 flex flex-wrap gap-x-6 gap-y-3">
            {footerLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-xs text-white/55 transition-colors hover:text-white"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <p className="mt-8 max-w-2xl text-xs leading-5 text-white/40">
            {UNOFFICIAL_NOTE}{" "}
            <a
              href="https://www.tesla.com/roadster"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4 transition-colors hover:text-white/70"
            >
              Official Roadster page
            </a>
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            className="cta-button"
            onClick={openUpdates}
          >
            Get updates
          </button>
          <button
            type="button"
            className="cta-button cta-button-primary"
            onClick={() => openReservation()}
          >
            Reserve now
          </button>
        </div>
      </div>
    </footer>
  );
}
