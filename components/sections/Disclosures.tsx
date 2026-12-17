"use client";

import { FOOTNOTE_1, CONFIG_DISCLOSURE } from "@/lib/content";

export function Disclosures() {
  return (
    <section
      className="content-section bg-black border-t border-white/[.06]"
      id="disclosures"
      aria-label="Disclosures and footnotes"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <p className="text-xs text-white/[.4] max-w-4xl mx-auto leading-relaxed">
          {FOOTNOTE_1}
        </p>
        <p className="mt-4 text-xs text-white/[.4] max-w-4xl mx-auto leading-relaxed">
          {CONFIG_DISCLOSURE}
        </p>
      </div>
    </section>
  );
}
