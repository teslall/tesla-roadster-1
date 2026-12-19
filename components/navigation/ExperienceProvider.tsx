"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { ReservationFlow } from "@/components/reservation/ReservationFlow";
import {
  ROADSTER_CONFIGS,
  type RoadsterConfig,
} from "@/lib/content";

type Panel = "updates" | "reservation" | null;

type ExperienceContextValue = {
  openUpdates: () => void;
  openReservation: (configurationKey?: RoadsterConfig["key"]) => void;
};

const ExperienceContext = createContext<ExperienceContextValue | null>(null);

export function useExperience() {
  const context = useContext(ExperienceContext);

  if (!context) {
    throw new Error("useExperience must be used within ExperienceProvider.");
  }

  return context;
}

export function ExperienceProvider({ children }: { children: ReactNode }) {
  const [panel, setPanel] = useState<Panel>(null);
  const [selectedKey, setSelectedKey] = useState<RoadsterConfig["key"]>(
    ROADSTER_CONFIGS[0].key,
  );
  const [updatesPrepared, setUpdatesPrepared] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const openUpdates = () => {
    setUpdatesPrepared(false);
    setPanel("updates");
  };

  const openReservation = (configurationKey?: RoadsterConfig["key"]) => {
    setSelectedKey(configurationKey ?? ROADSTER_CONFIGS[0].key);
    setPanel("reservation");
  };

  useEffect(() => {
    if (!panel) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPanel(null);
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [panel]);

  const handleUpdatesRequestSubmit = (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setUpdatesPrepared(true);
  };

  return (
    <ExperienceContext.Provider value={{ openUpdates, openReservation }}>
      {children}
      <AnimatePresence>
        {panel && (
          <motion.div
            className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-md sm:p-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(event) => {
              if (event.target === event.currentTarget) setPanel(null);
            }}
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-labelledby="experience-panel-title"
              initial={{ opacity: 0, y: 18, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.99 }}
              transition={{ duration: 0.2 }}
              className="relative my-auto w-full max-w-4xl border border-white/[.14] bg-[#080808] p-5 text-white shadow-2xl sm:p-8 md:p-10"
            >
              <button
                ref={closeButtonRef}
                type="button"
                aria-label="Close dialog"
                onClick={() => setPanel(null)}
                className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center border border-white/[.16] text-white/75 transition-colors hover:border-white hover:text-white"
              >
                <X aria-hidden="true" size={18} />
              </button>

              {panel === "updates" ? (
                <div className="max-w-xl">
                  <p className="section-eyebrow">Roadster updates</p>
                  <h2
                    id="experience-panel-title"
                    className="section-title mb-4 pr-10"
                  >
                    Stay connected
                  </h2>
                  {updatesPrepared ? (
                    <div
                      role="status"
                      className="mt-8 border border-white/[.15] bg-white/[.04] p-5 sm:p-6"
                    >
                      <p className="text-sm font-medium text-white">
                        Updates request ready
                      </p>
                      <p className="mt-2 text-sm leading-6 text-white/65">
                        Updates sign-up is currently unavailable. Your
                        information was not sent or stored.
                      </p>
                    </div>
                  ) : (
                    <>
                      <p className="section-copy max-w-lg">
                        Get the latest Roadster news and product updates. This
                        updates service is currently unavailable and does not
                        submit or store form details.
                      </p>
                      <form
                        className="mt-8 space-y-5"
                        onSubmit={handleUpdatesRequestSubmit}
                      >
                        <label className="block text-xs font-medium uppercase tracking-[.14em] text-white/70">
                          Email address
                          <input
                            type="email"
                            name="email"
                            autoComplete="email"
                            required
                            placeholder="name@example.com"
                            className="mt-2 min-h-12 w-full border border-white/[.2] bg-transparent px-4 text-base normal-case tracking-normal text-white placeholder:text-white/35"
                          />
                        </label>
                        <button
                          type="submit"
                          className="cta-button cta-button-primary w-full sm:w-auto"
                        >
                          Request updates
                        </button>
                      </form>
                    </>
                  )}
                  <p className="mt-6 max-w-lg text-xs leading-5 text-white/40">
                    No marketing consent is collected. Your entry remains on
                    this page only and is cleared when you close it.
                  </p>
                </div>
              ) : (
                <ReservationFlow
                  initialKey={selectedKey}
                  onClose={() => setPanel(null)}
                />
              )}
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </ExperienceContext.Provider>
  );
}
