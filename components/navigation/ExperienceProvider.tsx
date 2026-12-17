"use client";

import Image from "next/image";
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
import { CONFIG_DISCLOSURE, ROADSTER_CONFIGS } from "@/lib/content";

type Panel = "updates" | "reservation" | null;
type ReservationStep = "configuration" | "review" | "transfer";

type ExperienceContextValue = {
  openUpdates: () => void;
  openReservation: (configurationKey?: string) => void;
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
  const [reservationStep, setReservationStep] =
    useState<ReservationStep>("configuration");
  const [selectedKey, setSelectedKey] = useState(ROADSTER_CONFIGS[0].key);
  const [updatesPreviewed, setUpdatesPreviewed] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const openUpdates = () => {
    setUpdatesPreviewed(false);
    setPanel("updates");
  };

  const openReservation = (configurationKey?: string) => {
    setSelectedKey(configurationKey ?? ROADSTER_CONFIGS[0].key);
    setReservationStep("configuration");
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

  const selectedConfig = ROADSTER_CONFIGS.find(
    (configuration) => configuration.key === selectedKey,
  );

  const handleUpdatesPreview = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setUpdatesPreviewed(true);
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
              className="relative my-auto w-full max-w-3xl border border-white/[.14] bg-[#080808] p-5 text-white shadow-2xl sm:p-8 md:p-10"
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
                  {updatesPreviewed ? (
                    <div
                      role="status"
                      className="mt-8 border border-white/[.15] bg-white/[.04] p-5 sm:p-6"
                    >
                      <p className="text-sm font-medium text-white">
                        Preview complete
                      </p>
                      <p className="mt-2 text-sm leading-6 text-white/65">
                        This demo did not send or store your information. A
                        live Tesla updates service is not connected.
                      </p>
                    </div>
                  ) : (
                    <>
                      <p className="section-copy max-w-lg">
                        Get the latest Roadster news and product updates. This
                        local preview does not submit or store form details.
                      </p>
                      <form
                        className="mt-8 space-y-5"
                        onSubmit={handleUpdatesPreview}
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
                          Preview sign-up
                        </button>
                      </form>
                    </>
                  )}
                  <p className="mt-6 max-w-lg text-xs leading-5 text-white/40">
                    No marketing consent is collected in this preview. Your
                    entry remains in this page only and is cleared when you
                    close it.
                  </p>
                </div>
              ) : (
                <div>
                  <p className="section-eyebrow">Roadster reservation · Preview</p>
                  <h2
                    id="experience-panel-title"
                    className="section-title mb-7 pr-10"
                  >
                    {reservationStep === "configuration"
                      ? "Choose your configuration"
                      : reservationStep === "review"
                        ? "Review your selection"
                        : "Bank transfer setup"}
                  </h2>

                  <ol
                    aria-label="Reservation preview steps"
                    className="mb-8 grid grid-cols-3 border-y border-white/[.12] py-4 text-[.62rem] font-medium uppercase tracking-[.12em] text-white/45 sm:text-xs"
                  >
                    {["Configuration", "Review", "Transfer setup"].map(
                      (step, index) => {
                        const activeIndex =
                          reservationStep === "configuration"
                            ? 0
                            : reservationStep === "review"
                              ? 1
                              : 2;

                        return (
                          <li
                            key={step}
                            aria-current={activeIndex === index ? "step" : undefined}
                            className={
                              activeIndex === index ? "text-white" : undefined
                            }
                          >
                            <span className="mr-2 text-white/40">
                              0{index + 1}
                            </span>
                            {step}
                          </li>
                        );
                      },
                    )}
                  </ol>

                  {reservationStep === "configuration" && (
                    <>
                      <p className="mb-5 text-sm leading-6 text-white/65">
                        Select one of the configurations shown on Tesla&apos;s
                        Roadster page. Pricing is not displayed on the public
                        reference page and is not estimated here.
                      </p>
                      <div className="grid gap-3 md:grid-cols-3">
                        {ROADSTER_CONFIGS.map((configuration) => {
                          const isSelected =
                            configuration.key === selectedKey;

                          return (
                            <button
                              key={configuration.key}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => setSelectedKey(configuration.key)}
                              className={`group overflow-hidden border text-left transition-colors ${
                                isSelected
                                  ? "border-white"
                                  : "border-white/[.16] hover:border-white/55"
                              }`}
                            >
                              <span className="relative block aspect-[16/10] overflow-hidden bg-white/[.04]">
                                <Image
                                  src={configuration.image}
                                  alt=""
                                  fill
                                  sizes="(max-width: 768px) 100vw, 33vw"
                                  className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                />
                              </span>
                              <span className="block p-4">
                                <span className="block text-base font-medium">
                                  {configuration.title}
                                </span>
                                <span className="mt-1 block text-[.62rem] uppercase tracking-[.14em] text-white/50">
                                  {configuration.subtitle}
                                </span>
                                <span className="mt-3 block text-xs text-white/55">
                                  Pricing not shown
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <p className="mt-5 text-xs leading-5 text-white/40">
                        {CONFIG_DISCLOSURE}
                      </p>
                      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-end">
                        <button
                          type="button"
                          className="cta-button cta-button-primary"
                          disabled={!selectedConfig}
                          onClick={() => setReservationStep("review")}
                        >
                          Continue
                        </button>
                      </div>
                    </>
                  )}

                  {reservationStep === "review" && (
                    <div>
                      {selectedConfig ? (
                        <div className="grid gap-6 md:grid-cols-[minmax(0,1.15fr)_minmax(15rem,.85fr)]">
                          <div className="relative aspect-[16/10] overflow-hidden bg-white/[.04]">
                            <Image
                              src={selectedConfig.image}
                              alt={selectedConfig.alt}
                              fill
                              sizes="(max-width: 768px) 100vw, 50vw"
                              className="object-cover"
                            />
                          </div>
                          <div className="flex flex-col justify-center">
                            <p className="section-eyebrow">
                              {selectedConfig.subtitle}
                            </p>
                            <h3 className="text-2xl font-light tracking-tight">
                              {selectedConfig.title}
                            </h3>
                            <p className="mt-3 text-sm leading-6 text-white/60">
                              {selectedConfig.body}
                            </p>
                            <div className="mt-6 border-y border-white/[.14] py-4">
                              <p className="text-xs uppercase tracking-[.13em] text-white/50">
                                Pricing
                              </p>
                              <p className="mt-2 text-lg">Not published</p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <p role="alert" className="text-sm text-white/70">
                          Select a configuration to continue.
                        </p>
                      )}
                      <p className="mt-6 text-xs leading-5 text-white/45">
                        No reservation has been placed. This is a frontend
                        preview only.
                      </p>
                      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                        <button
                          type="button"
                          className="cta-button"
                          onClick={() => setReservationStep("configuration")}
                        >
                          Back to configurations
                        </button>
                        <button
                          type="button"
                          className="cta-button cta-button-primary"
                          disabled={!selectedConfig}
                          onClick={() => setReservationStep("transfer")}
                        >
                          Continue to transfer setup
                        </button>
                      </div>
                    </div>
                  )}

                  {reservationStep === "transfer" && (
                    <div className="border border-white/[.14] bg-white/[.03] p-5 sm:p-8">
                      <p className="section-eyebrow">Not active</p>
                      <h3 className="text-xl font-light tracking-tight sm:text-2xl">
                        Transfer details will be added in a later phase
                      </h3>
                      <p className="mt-3 max-w-xl text-sm leading-6 text-white/60">
                        No bank name or account details are available here. No
                        reservation, payment, or transfer verification has
                        been started.
                      </p>
                      <div className="mt-6 flex items-center gap-3 border-t border-white/[.12] pt-5 text-xs uppercase tracking-[.12em] text-white/45">
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-white/65"
                        />
                        Bank transfer setup pending
                      </div>
                      <button
                        type="button"
                        className="cta-button mt-7"
                        onClick={() => setReservationStep("review")}
                      >
                        Back to review
                      </button>
                    </div>
                  )}
                </div>
              )}
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </ExperienceContext.Provider>
  );
}
