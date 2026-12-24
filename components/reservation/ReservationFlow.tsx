"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import {
  PAYMENT_ASSET,
  PAYMENT_NETWORK,
  PAYMENT_NETWORK_WARNING,
  PAYMENT_WALLET,
  ROADSTER_CONFIGS,
  USDT_MINT,
  type RoadsterConfig,
} from "@/lib/content";
import {
  formatUsdt,
  RESERVATION_STATUS_LABELS,
  type ReservationRecord,
} from "@/lib/reservation";
import type {
  PublicReservationRecord,
} from "@/lib/server/payment/types";

type ReservationStep =
  | "configuration"
  | "summary"
  | "confirm"
  | "payment"
  | "recover"
  | "invitation";

type ReservationFlowProps = {
  initialKey: RoadsterConfig["key"];
  onClose: () => void;
};

const STEPS = ["Configuration", "Summary", "Confirm", "Payment"] as const;

function mapReservationRecord(
  record: PublicReservationRecord,
): ReservationRecord {
  return {
    reservationId: record.reservationId,
    optionKey: record.tier,
    status: record.status,
    paymentStage: record.paymentStage,
    initialReservationTimestamp: record.createdAt,
    deadlineTimestamp:
      record.remainingPaymentDeadline,
    initialPaymentReceived:
      record.initialPaymentVerification !== null,
    remainingPaymentReceived:
      record.remainingPaymentVerification !== null,
    reservationConfirmed:
      record.status === "fully_paid",
    submittedTransactionSignature:
      record.remainingTransactionSignature ??
      record.initialTransactionSignature,
    paymentSubmittedAt:
      record.remainingPaymentVerifiedAt ??
      record.initialPaymentVerifiedAt,
    amountPaid: record.amountPaid,
    outstandingBalance: record.outstandingBalance,
    initialPaymentVerifiedAt:
      record.initialPaymentVerifiedAt,
    remainingPaymentVerifiedAt:
      record.remainingPaymentVerifiedAt,
    finalPaymentCompletedAt:
      record.finalPaymentCompletedAt,
    notificationStatus: record.notificationStatus,
  };
}

function getStepIndex(step: ReservationStep) {
  if (step === "configuration") return 0;
  if (step === "summary") return 1;
  if (step === "confirm") return 2;
  return 3;
}

function formatDeadline(timestamp: string | null) {
  if (!timestamp) {
    return "Starts after initial payment is verified";
  }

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
  const [transactionSignature, setTransactionSignature] = useState("");
  const [transactionError, setTransactionError] = useState("");
  const [submissionError, setSubmissionError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verificationSuccess, setVerificationSuccess] =
    useState(false);
  const [verifiedAmount, setVerifiedAmount] = useState<number | null>(
    null,
  );
  const [notificationStatus, setNotificationStatus] = useState<
    "sent" | "failed" | null
  >(null);
  const [notificationError, setNotificationError] = useState("");
  const [recoveryToken, setRecoveryToken] = useState("");
  const [recoveryReference, setRecoveryReference] =
    useState("");
  const [recoveryTokenInput, setRecoveryTokenInput] =
    useState("");
  const [recoveryError, setRecoveryError] = useState("");
  const [isRecovering, setIsRecovering] = useState(false);
  const [isRetryingNotification, setIsRetryingNotification] =
    useState(false);
  const [copyStatus, setCopyStatus] = useState<
    "idle" | "copied" | "error"
  >("idle");
  const [recoveryCopyStatus, setRecoveryCopyStatus] =
    useState<"idle" | "copied" | "error">("idle");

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

  const handleConfirm = async () => {
    if (!agreementAccepted || !schedule) return;

    setSubmissionError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier: selectedKey }),
      });
      const body = (await response.json()) as {
        error?: string;
        record?: PublicReservationRecord;
        recoveryToken?: string;
      };

      if (
        !response.ok ||
        !body.record ||
        !body.recoveryToken
      ) {
        setSubmissionError(
          body.error ??
            "The reservation could not be created.",
        );
        return;
      }

      setReservationRecord(
        mapReservationRecord(body.record),
      );
      setRecoveryToken(body.recoveryToken);
      setRecoveryReference(body.record.reservationId);
      setStep("payment");
    } catch {
      setSubmissionError(
        "The reservation could not be created. Check your connection and try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInvitationRequest = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setSubmissionError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier: "rocket" }),
      });
      const body = (await response.json()) as {
        error?: string;
        record?: PublicReservationRecord;
        recoveryToken?: string;
      };

      if (
        !response.ok ||
        !body.record ||
        !body.recoveryToken
      ) {
        setSubmissionError(
          body.error ??
            "The invitation request could not be saved.",
        );
        return;
      }

      setReservationRecord(
        mapReservationRecord(body.record),
      );
      setRecoveryToken(body.recoveryToken);
      setRecoveryReference(body.record.reservationId);
      setInvitationRequested(true);
    } catch {
      setSubmissionError(
        "The invitation request could not be saved. Check your connection and try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRecover = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setRecoveryError("");
    setIsRecovering(true);

    try {
      const response = await fetch(
        "/api/reservations/recover",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reservationId: recoveryReference.trim(),
            recoveryToken: recoveryTokenInput.trim(),
          }),
        },
      );
      const body = (await response.json()) as {
        error?: string;
        record?: PublicReservationRecord;
      };

      if (!response.ok || !body.record) {
        setRecoveryError(
          body.error ??
            "The reservation credentials were not accepted.",
        );
        return;
      }

      setReservationRecord(
        mapReservationRecord(body.record),
      );
      setSelectedKey(body.record.tier);
      setRecoveryToken(recoveryTokenInput.trim());
      setRecoveryReference(body.record.reservationId);

      if (body.record.tier === "rocket") {
        setInvitationRequested(true);
        setStep("invitation");
      } else {
        setStep("payment");
      }
    } catch {
      setRecoveryError(
        "The reservation could not be recovered. Check your connection and try again.",
      );
    } finally {
      setIsRecovering(false);
    }
  };

  const handleCopyWallet = async () => {
    try {
      await navigator.clipboard.writeText(PAYMENT_WALLET);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  };

  const handleCopyRecovery = async () => {
    try {
      await navigator.clipboard.writeText(
        `Reservation reference: ${recoveryReference}\nRecovery token: ${recoveryToken}`,
      );
      setRecoveryCopyStatus("copied");
    } catch {
      setRecoveryCopyStatus("error");
    }
  };

  const handleTransactionSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (!reservationRecord) return;

    const signature = transactionSignature.trim();
    const isBase58Signature =
      signature.length >= 87 &&
      signature.length <= 88 &&
      /^[1-9A-HJ-NP-Za-km-z]+$/.test(signature);

    if (!isBase58Signature) {
      setTransactionError(
        "Enter a valid Solana transaction signature.",
      );
      return;
    }

    setTransactionError("");
    setSubmissionError("");
    setNotificationError("");
    setVerificationSuccess(false);
    setIsSubmitting(true);

    try {
      const response = await fetch(
        "/api/reservations/payments/verify",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reservationId: reservationRecord.reservationId,
            recoveryToken,
            transactionSignature: signature,
          }),
        },
      );

      const responseBody = (await response.json()) as {
        error?: string;
        status?: "payment_verified" | "payment_pending";
        reservationStatus?: ReservationRecord["status"];
        verifiedAmount?: number;
        verifiedAt?: string;
        deadlineTimestamp?: string;
        notificationStatus?: "sent" | "failed";
        record?: PublicReservationRecord;
      };

      if (!response.ok) {
        setSubmissionError(
          responseBody.error ??
            "The transaction could not be submitted.",
        );
        return;
      }

      const verifiedReservationStatus =
        responseBody.status === "payment_verified"
          ? responseBody.reservationStatus
          : undefined;

      if (
        responseBody.status !== "payment_pending" &&
        !verifiedReservationStatus
      ) {
        setSubmissionError(
          "The verification response was incomplete.",
        );
        return;
      }

      if (responseBody.status === "payment_pending") {
        setSubmissionError(
          "Verification is pending. The transaction has not reached finality yet. Please retry safely after a short time.",
        );
        setReservationRecord((record) =>
          record
            ? {
                ...record,
                status: "payment_submitted_awaiting_verification",
                submittedTransactionSignature: signature,
                paymentSubmittedAt: new Date().toISOString(),
              }
            : record,
        );
        return;
      }

      if (!verifiedReservationStatus) {
        setSubmissionError(
          "The verification response was incomplete.",
        );
        return;
      }

      setVerificationSuccess(true);
      setVerifiedAmount(responseBody.verifiedAmount ?? null);
      setNotificationStatus(
        responseBody.notificationStatus ?? "failed",
      );

      if (responseBody.notificationStatus === "failed") {
        setNotificationError(
          "Payment verified, but the administrator notification could not be delivered.",
        );
      }

      if (responseBody.record) {
        setReservationRecord(
          mapReservationRecord(responseBody.record),
        );
      } else {
        setReservationRecord((record) =>
          record
            ? {
                ...record,
                status: verifiedReservationStatus,
                submittedTransactionSignature: signature,
                paymentSubmittedAt:
                  responseBody.verifiedAt ??
                  new Date().toISOString(),
              }
            : record,
        );
      }
    } catch {
      setSubmissionError(
        "The transaction could not be submitted. Check your connection and try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNotificationRetry = async () => {
    if (!reservationRecord) return;

    setNotificationError("");
    setIsRetryingNotification(true);

    try {
      const response = await fetch(
        "/api/reservations/payments/notify",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reservationId:
              reservationRecord.reservationId,
            recoveryToken,
            transactionSignature:
              reservationRecord.submittedTransactionSignature,
          }),
        },
      );

      if (!response.ok) {
        setNotificationError(
          "The administrator notification could not be retried.",
        );
        return;
      }

      setNotificationStatus("sent");
    } catch {
      setNotificationError(
        "The administrator notification could not be retried.",
      );
    } finally {
      setIsRetryingNotification(false);
    }
  };

  return (
    <div>
      <p className="section-eyebrow">Roadster reservation</p>
      <h2
        id="experience-panel-title"
        className="section-title mb-7 pr-10"
      >
        {step === "configuration"
          ? "Choose your Roadster"
          : step === "recover"
            ? "Continue existing reservation"
          : step === "summary"
            ? "Reservation summary"
            : step === "confirm"
              ? "Confirm reservation details"
              : step === "invitation"
                ? "Request a Rocket invitation"
                : "Payment instructions"}
      </h2>

      {step !== "invitation" && step !== "recover" && (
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
          <div className="mt-5 border-t border-white/[.12] pt-5 text-center">
            <button
              type="button"
              className="cta-button"
              onClick={() => setStep("recover")}
            >
              Continue an existing reservation
            </button>
          </div>
        </>
      )}

      {step === "recover" && (
        <form
          className="mt-8 max-w-xl space-y-5"
          onSubmit={handleRecover}
        >
          <p className="text-sm leading-6 text-white/65">
            Enter the reservation reference and recovery token shown when
            you created the reservation.
          </p>
          <label className="block text-xs font-medium uppercase tracking-[.14em] text-white/70">
            Reservation reference
            <input
              type="text"
              required
              value={recoveryReference}
              onChange={(event) =>
                setRecoveryReference(event.target.value)
              }
              className="mt-2 min-h-12 w-full border border-white/[.2] bg-transparent px-4 text-base normal-case tracking-normal text-white"
            />
          </label>
          <label className="block text-xs font-medium uppercase tracking-[.14em] text-white/70">
            Recovery token
            <input
              type="text"
              required
              value={recoveryTokenInput}
              onChange={(event) =>
                setRecoveryTokenInput(event.target.value)
              }
              autoComplete="off"
              className="mt-2 min-h-12 w-full border border-white/[.2] bg-transparent px-4 text-base normal-case tracking-normal text-white"
            />
          </label>
          {recoveryError && (
            <p role="alert" className="text-xs text-white/75">
              {recoveryError}
            </p>
          )}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button
              type="button"
              className="cta-button"
              onClick={() => setStep("configuration")}
            >
              Back
            </button>
            <button
              type="submit"
              className="cta-button cta-button-primary"
              disabled={isRecovering}
            >
              {isRecovering
                ? "Recovering..."
                : "Continue reservation"}
            </button>
          </div>
        </form>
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

          {submissionError && (
            <p role="alert" className="mt-5 text-xs text-white/75">
              {submissionError}
            </p>
          )}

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
              disabled={!agreementAccepted || isSubmitting}
              onClick={handleConfirm}
            >
              {isSubmitting
                ? "Creating reservation..."
                : "Confirm reservation details"}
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
                <p aria-live="polite" className="mt-2 text-lg">
                  {RESERVATION_STATUS_LABELS[reservationRecord.status]}
                </p>
              </div>
            </div>

            <div className="border border-white/[.14] bg-white/[.03] p-5 sm:p-6">
              <p className="text-xs uppercase tracking-[.14em] text-white/45">
                {PAYMENT_ASSET} payment
              </p>
              <h3 className="mt-3 text-xl font-light">
                Send USDT on Solana
              </h3>
              <p className="mt-3 text-sm leading-6 text-white/65">
                Send the required {PAYMENT_ASSET} to the receiving wallet below
                using the {PAYMENT_NETWORK} network.
              </p>
              <div className="mt-6 border-t border-white/[.12] pt-5">
                <p className="text-xs uppercase tracking-[.14em] text-white/45">
                  {!reservationRecord.initialPaymentReceived
                    ? "Initial payment"
                    : reservationRecord.remainingPaymentReceived
                      ? "Reservation payment"
                      : "Remaining payment"}
                </p>
                <p className="mt-2 text-2xl">
                  {formatUsdt(
                    !reservationRecord.initialPaymentReceived
                      ? schedule.initial
                      : reservationRecord.remainingPaymentReceived
                        ? schedule.total
                        : schedule.remaining,
                  )}
                </p>
                <p className="mt-2 text-xs leading-5 text-white/45">
                  {!reservationRecord.initialPaymentReceived
                    ? "Initial payment due today"
                    : reservationRecord.remainingPaymentReceived
                      ? "Full reservation payment received"
                      : "Remaining payment due by the saved deadline"}
                </p>
              </div>
              <dl className="mt-5 border-t border-white/[.12] pt-5">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-sm text-white/60">
                    Amount paid
                  </dt>
                  <dd className="text-lg text-white">
                    {formatUsdt(
                      reservationRecord.amountPaid,
                    )}
                  </dd>
                </div>
                <div className="mt-4 flex items-baseline justify-between gap-4">
                  <dt className="text-sm text-white/60">
                    Remaining balance
                  </dt>
                  <dd className="text-lg text-white">
                    {formatUsdt(
                      reservationRecord.outstandingBalance,
                    )}
                  </dd>
                </div>
                <div className="mt-4 flex items-baseline justify-between gap-4">
                  <dt className="text-sm text-white/60">
                    Total reservation
                  </dt>
                  <dd className="text-lg text-white">
                    {formatUsdt(schedule.total)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="mt-7 border-y border-white/[.14] py-6">
            <dl className="grid gap-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-[.14em] text-white/45">
                  Asset
                </dt>
                <dd className="mt-2 text-lg">{PAYMENT_ASSET}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[.14em] text-white/45">
                  Network
                </dt>
                <dd className="mt-2 text-lg">{PAYMENT_NETWORK}</dd>
              </div>
            </dl>
            <div className="mt-6">
              <p className="text-xs uppercase tracking-[.14em] text-white/45">
                Receiving wallet
              </p>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
                <code className="min-w-0 flex-1 break-all text-sm leading-6 text-white">
                  {PAYMENT_WALLET}
                </code>
                <button
                  type="button"
                  className="cta-button shrink-0"
                  onClick={handleCopyWallet}
                >
                  {copyStatus === "copied"
                    ? "Wallet copied"
                    : "Copy wallet address"}
                </button>
              </div>
              {copyStatus === "error" && (
                <p role="alert" className="mt-3 text-xs text-white/65">
                  Copy failed. Select the wallet address and copy it manually.
                </p>
              )}
            </div>
            <div className="mt-6 border-t border-white/[.12] pt-5">
              <p className="text-xs uppercase tracking-[.14em] text-white/45">
                USDT token mint
              </p>
              <code className="mt-2 block break-all text-sm leading-6 text-white/75">
                {USDT_MINT}
              </code>
            </div>
          </div>

          <div
            role="alert"
            className="mt-7 border-l-2 border-white bg-white/[.05] px-5 py-4 text-sm leading-6 text-white/75"
          >
            {PAYMENT_NETWORK_WARNING}
          </div>

          <div className="mt-7 border-y border-white/[.14] py-5">
            <p className="text-sm text-white/60">
              Remaining balance:{" "}
              <span className="text-white">
                {formatUsdt(reservationRecord.outstandingBalance)}
              </span>
            </p>
            <p className="mt-2 text-sm text-white/60">
              Deadline:{" "}
              <span className="text-white">
                {formatDeadline(reservationRecord.deadlineTimestamp)}
              </span>
            </p>
            <p className="mt-2 text-xs leading-5 text-white/45">
              The 10-day countdown starts only after the initial payment is
              verified.
            </p>
          </div>

          {recoveryToken && (
            <div className="mt-7 border border-white/[.18] bg-white/[.04] p-5">
              <p className="text-sm font-medium text-white">
                Save your reservation recovery information
              </p>
              <p className="mt-2 text-xs leading-5 text-white/55">
                Keep both values. They are required to continue this
                reservation from another browser or device.
              </p>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-white/45">
                    Reservation reference
                  </dt>
                  <dd className="mt-1 break-all text-white">
                    {recoveryReference}
                  </dd>
                </div>
                <div>
                  <dt className="text-white/45">Recovery token</dt>
                  <dd className="mt-1 break-all text-white">
                    {recoveryToken}
                  </dd>
                </div>
              </dl>
              <button
                type="button"
                className="cta-button mt-4"
                onClick={handleCopyRecovery}
              >
                {recoveryCopyStatus === "copied"
                  ? "Recovery details copied"
                  : "Copy recovery details"}
              </button>
              {recoveryCopyStatus === "error" && (
                <p role="alert" className="mt-3 text-xs text-white/65">
                  Copy failed. Copy both values manually.
                </p>
              )}
            </div>
          )}

          {reservationRecord.status !== "fully_paid" && (
            <form
              className="mt-7"
              onSubmit={handleTransactionSubmit}
            >
            <label
              htmlFor="transaction-signature"
              className="block text-xs font-medium uppercase tracking-[.14em] text-white/70"
            >
              {!reservationRecord.initialPaymentReceived
                ? "Initial payment transaction signature"
                : "Remaining balance transaction signature"}
            </label>
            <input
              id="transaction-signature"
              name="transactionSignature"
              type="text"
              autoComplete="off"
              required
              value={transactionSignature}
              onChange={(event) => {
                setTransactionSignature(event.target.value);
                setTransactionError("");
              }}
              aria-describedby="transaction-signature-help"
              className="mt-2 min-h-12 w-full border border-white/[.2] bg-transparent px-4 text-sm text-white placeholder:text-white/35"
              placeholder="Paste your transaction signature"
            />
            <p
              id="transaction-signature-help"
              className="mt-3 text-xs leading-5 text-white/45"
            >
              The server verifies the transaction, USDT mint, receiving wallet,
              amount, and finality before updating this reservation.
            </p>
            {transactionError && (
              <p role="alert" className="mt-3 text-xs text-white/75">
                {transactionError}
              </p>
            )}
            {submissionError && (
              <p role="alert" className="mt-3 text-xs text-white/75">
                {submissionError}
              </p>
            )}
            {verificationSuccess && (
              <div
                role="status"
                className="mt-5 border border-white/[.18] bg-white/[.05] px-5 py-4"
              >
                <p className="text-sm font-medium text-white">
                  Payment successfully verified. Your payment has been
                  received.
                </p>
                {verifiedAmount !== null && (
                  <p className="mt-2 text-sm text-white/65">
                    Verified amount: {formatUsdt(verifiedAmount)}
                  </p>
                )}
              </div>
            )}
            {notificationError && (
              <div
                role="alert"
                className="mt-5 border border-white/[.18] px-5 py-4"
              >
                <p className="text-sm text-white/65">
                  {notificationError}
                </p>
                {notificationStatus === "failed" && (
                  <button
                    type="button"
                    className="cta-button mt-4"
                    disabled={isRetryingNotification}
                    onClick={handleNotificationRetry}
                  >
                    {isRetryingNotification
                      ? "Retrying..."
                      : "Retry administrator notification"}
                  </button>
                )}
              </div>
            )}
            <button
              type="submit"
              className="cta-button cta-button-primary mt-5"
              disabled={
                isSubmitting
              }
            >
              {isSubmitting
                ? "Verifying payment..."
                : reservationRecord.status ===
                    "payment_submitted_awaiting_verification"
                  ? "Retry verification"
                  : "Verify Payment"}
            </button>
            </form>
          )}

          <p className="mt-6 text-sm leading-6 text-white/65">
            The reservation is not confirmed until the required full reservation
            payment has been received and verified.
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
                Invitation request ready
              </p>
              <p className="mt-2 text-sm leading-6 text-white/65">
                Your invitation request has been saved. No payment is due
                for this invite-only reservation.
              </p>
              {reservationRecord && recoveryToken && (
                <div className="mt-5 border-t border-white/[.12] pt-5">
                  <p className="text-sm font-medium text-white">
                    Save your invitation recovery information
                  </p>
                  <p className="mt-2 break-all text-sm text-white/65">
                    Reference: {recoveryReference}
                  </p>
                  <p className="mt-2 break-all text-sm text-white/65">
                    Recovery token: {recoveryToken}
                  </p>
                  <button
                    type="button"
                    className="cta-button mt-4"
                    onClick={handleCopyRecovery}
                  >
                    {recoveryCopyStatus === "copied"
                      ? "Recovery details copied"
                      : "Copy recovery details"}
                  </button>
                </div>
              )}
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
              {submissionError && (
                <p role="alert" className="text-xs text-white/75">
                  {submissionError}
                </p>
              )}
              <button
                type="submit"
                className="cta-button cta-button-primary"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? "Saving request..."
                  : "Request invitation"}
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
