"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import {
  PAYMENT_ASSET,
  PAYMENT_NETWORK,
  ROADSTER_CONFIGS,
  type RoadsterConfig,
} from "@/lib/content";
import {
  createReservationRecord,
  formatUsdt,
  RESERVATION_STATUS_LABELS,
  type ReservationRecord,
} from "@/lib/reservation";

type ReservationStep =
  | "configuration"
  | "summary"
  | "confirm"
  | "payment"
  | "invitation";

type ReservationFlowProps = {
  initialKey: RoadsterConfig["key"];
  onClose: () => void;
};

const STEPS = ["Configuration", "Summary", "Confirm", "Payment"] as const;

function getStepIndex(step: ReservationStep) {
  if (step === "configuration") return 0;
  if (step === "summary") return 1;
  if (step === "confirm") return 2;
  return 3;
}

function formatDeadline(timestamp: string) {
  return new Date(timestamp).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function ReservationFlow({
  initialKey,
  onClose,
}: ReservationFlowProps) {
  const [step, setStep] = useState<ReservationStep>("configuration");
  const [selectedKey, setSelectedKey] =
    useState<RoadsterConfig["key"]>(initialKey);
  const [agreementAccepted, setAgreementAccepted] = useState(false);
  const [invitationRequested, setInvitationRequested] = useState(false);
  const [reservationRecord, setReservationRecord] =
    useState<ReservationRecord | null>(null);

  const selectedConfig = ROADSTER_CONFIGS.find(
    (configuration) => configuration.key === selectedKey,
  );
  const schedule = selectedConfig?.reservation;
  const activeStepIndex = getStepIndex(step);

  const handleContinue = () => {
    if (selectedKey === "rocket") {
      setStep("invitation");
      return;
    }

    setStep("summary");
  };

  const handleConfirm = () => {
    if (!agreementAccepted || !schedule) return;

    setReservationRecord(createReservationRecord(selectedKey));
    setStep("payment");
  };

  const handleInvitationRequest = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setInvitationRequested(true);
  };

  return (
    <div>
      <p className="section-eyebrow">Roadster reservation · Frontend preview</p>
      <h2
        id="experience-panel-title"
        className="section-title mb-7 pr-10"
      >
        {step === "configuration"
          ? "Choose your Roadster"
          : step === "summary"
            ? "Reservation summary"
            : step === "confirm"
              ? "Confirm reservation details"
              : step === "invitation"
                ? "Request a Rocket invitation"
                : "Payment stage"}
      </h2>

      {step !== "invitation" && (
        <ol
          aria-label="Reservation steps"
          className="mb-8 grid grid-cols-4 border-y border-white/[.12] py-4 text-[.58rem] font-medium uppercase tracking-[.1em] text-white/45 sm:text-xs"
        >
          {STEPS.map((label, index) => (
            <li
              key={label}
              aria-current={activeStepIndex === index ? "step" : undefined}
              className={activeStepIndex === index ? "text-white" : undefined}
            >
              <span className="mr-1 text-white/35 sm:mr-2">0{index + 1}</span>
              {label}
            </li>
          ))}
        </ol>
      )}

      {step === "configuration" && (
        <>
          <p className="mb-6 max-w-2xl text-sm leading-6 text-white/65">
            Select a vehicle option. Performance and Thrust include a
            reservation payment schedule. Rocket is invite-only.
          </p>
          <div className="grid gap-3 lg:grid-cols-3">
            {ROADSTER_CONFIGS.map((configuration) => {
              const isSelected = configuration.key === selectedKey;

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
                      sizes="(max-width: 1024px) 100vw, 33vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </span>
                  <span className="block p-4">
                    <span className="block text-lg font-medium">
                      {configuration.name}
                    </span>
                    <span className="mt-1 block text-[.62rem] uppercase tracking-[.14em] text-white/50">
                      {configuration.availability}
                    </span>
                    <span className="mt-3 block text-xs leading-5 text-white/55">
                      {configuration.description}
                    </span>
                    <span className="mt-4 block text-xs font-medium uppercase tracking-[.12em] text-white/80">
                      {configuration.reservation
                        ? `${formatUsdt(configuration.reservation.total)} total reservation`
                        : "Invitation required"}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-5 text-xs leading-5 text-white/40">
            Payment asset: {PAYMENT_ASSET}. Payment network:{" "}
            {PAYMENT_NETWORK}. A reservation payment secures reservation
            priority and is not necessarily the final vehicle purchase price.
          </p>
          <div className="mt-7 flex justify-end">
            <button
              type="button"
              className="cta-button cta-button-primary"
              onClick={handleContinue}
            >
              {selectedKey === "rocket"
                ? "Request invitation"
                : "Review reservation"}
            </button>
          </div>
        </>
      )}

      {step === "summary" && selectedConfig && schedule && (
        <div>
          <div className="grid gap-8 md:grid-cols-[minmax(0,.9fr)_minmax(18rem,1.1fr)]">
            <div>
              <div className="relative aspect-[16/10] overflow-hidden bg-white/[.04]">
                <Image
                  src={selectedConfig.image}
                  alt={selectedConfig.alt}
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
              <p className="section-eyebrow mt-6">
                {selectedConfig.availability}
              </p>
              <h3 className="text-2xl font-light tracking-tight">
                {selectedConfig.name}
              </h3>
              <p className="mt-3 text-sm leading-6 text-white/60">
                {selectedConfig.description}
              </p>
              <ul className="mt-5 space-y-2 text-sm text-white/70">
                {selectedConfig.features.map((feature) => (
                  <li key={feature} className="flex gap-3">
                    <span aria-hidden="true" className="text-white/35">
                      —
                    </span>
                    {feature}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs uppercase tracking-[.14em] text-white/45">
                Total reservation
              </p>
              <p className="mt-2 text-4xl font-light tracking-tight">
                {formatUsdt(schedule.total)}
              </p>
              <p className="mt-2 text-xs uppercase tracking-[.12em] text-white/45">
                Payment asset: {PAYMENT_ASSET} · Network: {PAYMENT_NETWORK}
              </p>
              <p className="mt-3 text-xs leading-5 text-white/45">
                This is a reservation payment and is not necessarily the final
                vehicle purchase price.
              </p>

              <dl className="mt-7 border-y border-white/[.14]">
                <div className="flex items-baseline justify-between gap-5 border-b border-white/[.12] py-5">
                  <dt className="text-sm text-white/60">Due today</dt>
                  <dd className="text-xl font-medium">
                    {formatUsdt(schedule.initial)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-5 py-5">
                  <dt className="text-sm text-white/60">
                    Remaining balance
                  </dt>
                  <dd className="text-xl font-medium">
                    {formatUsdt(schedule.remaining)}
                  </dd>
                </div>
              </dl>

              <div className="mt-6 space-y-4 text-sm leading-6 text-white/65">
                <p>
                  <span className="text-white">Payment deadline:</span>{" "}
                  Within {schedule.deadlineDays} days of the initial
                  reservation.
                </p>
                <p>
                  <span className="text-white">Refundability:</span>{" "}
                  {schedule.refundability}
                </p>
                <p>
                  Incomplete payment within {schedule.deadlineDays} days can
                  result in cancellation.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button
              type="button"
              className="cta-button"
              onClick={() => setStep("configuration")}
            >
              Back
            </button>
            <button
              type="button"
              className="cta-button cta-button-primary"
              onClick={() => setStep("confirm")}
            >
              Continue to confirmation
            </button>
          </div>
        </div>
      )}

      {step === "confirm" && selectedConfig && schedule && (
        <div>
          <div className="border-y border-white/[.14] py-5">
            <p className="text-xs uppercase tracking-[.14em] text-white/45">
              {selectedConfig.availability}
            </p>
            <div className="mt-3 flex items-end justify-between gap-5">
              <div>
                <h3 className="text-2xl font-light">{selectedConfig.name}</h3>
                <p className="mt-2 text-sm text-white/55">
                  Total reservation: {formatUsdt(schedule.total)}
                </p>
              </div>
              <p className="text-right text-sm text-white/55">
                Due today
                <br />
                <span className="text-lg text-white">
                  {formatUsdt(schedule.initial)}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-7 space-y-5">
            <p className="text-sm leading-6 text-white/65">
              Confirm that you understand this reservation secures reservation
              priority and is not necessarily the final vehicle purchase
              price.
            </p>
            <label className="flex cursor-pointer gap-3 text-sm leading-6 text-white/75">
              <input
                type="checkbox"
                checked={agreementAccepted}
                onChange={(event) =>
                  setAgreementAccepted(event.target.checked)
                }
                className="mt-1 h-4 w-4 accent-white"
              />
              <span>
                I have reviewed and agree to the reservation details and the{" "}
                <a
                  href="https://www.tesla.com/configurator/api/v4/terms?locale=en_US&model=mt&saleType=PreSale"
                  target="_blank"
                  rel="noreferrer"
                  className="border-b border-white/45 text-white hover:border-white"
                >
                  official reservation agreement
                </a>
                .
              </span>
            </label>
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button
              type="button"
              className="cta-button"
              onClick={() => setStep("summary")}
            >
              Back to summary
            </button>
            <button
              type="button"
              className="cta-button cta-button-primary"
              disabled={!agreementAccepted}
              onClick={handleConfirm}
            >
              Confirm reservation details
            </button>
          </div>
        </div>
      )}

      {step === "payment" && selectedConfig && schedule && reservationRecord && (
        <div>
          <div className="grid gap-6 md:grid-cols-[minmax(0,.8fr)_minmax(18rem,1.2fr)]">
            <div>
              <p className="section-eyebrow">
                {selectedConfig.availability}
              </p>
              <h3 className="text-2xl font-light">{selectedConfig.name}</h3>
              <p className="mt-3 text-sm leading-6 text-white/60">
                Total reservation: {formatUsdt(schedule.total)}
              </p>
              <div className="mt-6 border-y border-white/[.14] py-5">
                <p className="text-xs uppercase tracking-[.14em] text-white/45">
                  Current status
                </p>
                <p className="mt-2 text-lg">
                  {RESERVATION_STATUS_LABELS[reservationRecord.status]}
                </p>
              </div>
            </div>

            <div className="border border-white/[.14] bg-white/[.03] p-5 sm:p-6">
              <p className="text-xs uppercase tracking-[.14em] text-white/45">
                {PAYMENT_ASSET} payment
              </p>
              <h3 className="mt-3 text-xl font-light">
                Payment setup pending
              </h3>
              <p className="mt-3 text-sm leading-6 text-white/65">
                {PAYMENT_ASSET} payment instructions for the{" "}
                {PAYMENT_NETWORK} network will be added in a later phase. No
                wallet address, transaction hash, or payment verification is
                available here.
              </p>
              <div className="mt-6 border-t border-white/[.12] pt-5">
                <p className="text-xs uppercase tracking-[.14em] text-white/45">
                  Initial payment
                </p>
                <p className="mt-2 text-2xl">
                  {formatUsdt(schedule.initial)}
                </p>
                <p className="mt-2 text-xs leading-5 text-white/45">
                  No payment has been received or verified.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-7 border-y border-white/[.14] py-5">
            <p className="text-sm text-white/60">
              Remaining balance:{" "}
              <span className="text-white">
                {formatUsdt(schedule.remaining)}
              </span>
            </p>
            <p className="mt-2 text-sm text-white/60">
              Deadline:{" "}
              <span className="text-white">
                {formatDeadline(reservationRecord.deadlineTimestamp)}
              </span>
            </p>
            <p className="mt-2 text-xs leading-5 text-white/45">
              This deadline is calculated from the actual initial reservation
              timestamp.
            </p>
          </div>

          <p className="mt-6 text-sm leading-6 text-white/65">
            The reservation is not confirmed until the required full reservation
            payment has been received. This frontend preview does not verify
            payments or mark a reservation as paid.
          </p>

          <div className="mt-8 flex justify-end">
            <button
              type="button"
              className="cta-button cta-button-primary"
              onClick={onClose}
            >
              Done
            </button>
          </div>
        </div>
      )}

      {step === "invitation" && selectedConfig && (
        <div className="max-w-2xl">
          <p className="section-eyebrow">{selectedConfig.availability}</p>
          <h3 className="text-2xl font-light">{selectedConfig.name}</h3>
          <p className="mt-3 text-sm leading-6 text-white/65">
            {selectedConfig.description}
          </p>

          {invitationRequested ? (
            <div
              role="status"
              className="mt-8 border border-white/[.15] bg-white/[.04] p-5 sm:p-6"
            >
              <p className="text-sm font-medium text-white">
                Invitation request previewed
              </p>
              <p className="mt-2 text-sm leading-6 text-white/65">
                Your request was recorded in this frontend preview only. No
                invitation or payment has been submitted.
              </p>
            </div>
          ) : (
            <form
              className="mt-8 space-y-5"
              onSubmit={handleInvitationRequest}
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
              <p className="text-xs leading-5 text-white/45">
                Rocket is invite-only. This request does not start a public
                payment checkout.
              </p>
              <button
                type="submit"
                className="cta-button cta-button-primary"
              >
                Request invitation
              </button>
            </form>
          )}

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button
              type="button"
              className="cta-button"
              onClick={() => setStep("configuration")}
            >
              Back
            </button>
            {invitationRequested && (
              <button
                type="button"
                className="cta-button cta-button-primary"
                onClick={onClose}
              >
                Done
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
