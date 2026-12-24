import {
  ReservationAccessError,
} from "@/lib/server/payment/reservation-service";
import {
  isRecoveryToken,
  recoveryTokenMatches,
} from "@/lib/server/payment/recovery";
import {
  getReservationStore,
  toPublicReservation,
  type ReservationStore,
} from "@/lib/server/payment/reservation-store";
import {
  getTelegramPaymentNotifier,
  type PaymentNotifier,
  TelegramNotificationError,
} from "@/lib/server/payment/telegram";
import {
  getHeliusPaymentVerificationProvider,
  type PaymentVerificationProvider,
} from "@/lib/server/payment/verification-provider";
import type {
  NotificationRetryInput,
  PaymentSubmissionInput,
  PaymentSubmissionResult,
  PaymentVerificationResult,
  PersistentReservationRecord,
} from "@/lib/server/payment/types";

export class PaymentValidationError extends Error {}

export class PaymentConfigurationError extends Error {}

export class DuplicatePaymentError extends Error {}

export class PaymentVerificationError extends Error {
  constructor(
    message: string,
    readonly reason: string,
  ) {
    super(message);
  }
}

export class PaymentNotificationError extends Error {}

export function validatePaymentSubmission(
  input: PaymentSubmissionInput,
) {
  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const signaturePattern =
    /^[1-9A-HJ-NP-Za-km-z]{87,88}$/;
  const recoveryTokenPattern =
    /^[A-Za-z0-9_-]{43}$/;

  if (!uuidPattern.test(input.reservationId)) {
    throw new PaymentValidationError(
      "A valid reservation reference is required.",
    );
  }

  if (!recoveryTokenPattern.test(input.recoveryToken)) {
    throw new PaymentValidationError(
      "A valid recovery token is required.",
    );
  }

  if (!signaturePattern.test(input.transactionSignature)) {
    throw new PaymentValidationError(
      "A valid Solana transaction signature is required.",
    );
  }
}

export class PaymentVerificationService {
  constructor(
    private readonly provider: PaymentVerificationProvider,
    private readonly notifier: PaymentNotifier,
    private readonly store: ReservationStore,
  ) {}

  async submit(
    input: PaymentSubmissionInput,
  ): Promise<PaymentSubmissionResult> {
    validatePaymentSubmission(input);

    if (!this.provider.isConfigured) {
      throw new PaymentConfigurationError(
        "Solana payment verification is not configured.",
      );
    }

    const reservation = await this.getAuthorized(
      input.reservationId,
      input.recoveryToken,
    );

    const paymentStage = reservation.paymentStage;

    if (
      paymentStage !== "initial" &&
      paymentStage !== "remaining"
    ) {
      throw new PaymentValidationError(
        "This reservation does not have a payable balance.",
      );
    }

    const expectedAmount =
      paymentStage === "initial"
        ? reservation.expectedInitialAmount
        : reservation.expectedRemainingAmount;

    if (expectedAmount === null) {
      throw new PaymentValidationError(
        "This reservation does not have a valid payment schedule.",
      );
    }

    const claimed = await this.store.claimTransaction(
      input.transactionSignature,
      {
        reservationId: input.reservationId,
        paymentStage,
      },
    );

    if (!claimed) {
      throw new DuplicatePaymentError(
        "This transaction signature has already been processed.",
      );
    }

    let verification;

    try {
      verification = await this.provider.verify({
        reservationId: input.reservationId,
        recoveryToken: input.recoveryToken,
        transactionSignature: input.transactionSignature,
        paymentStage,
        reservationTier: reservation.tier,
        expectedAmount,
      });
    } catch (error) {
      throw error;
    }

    if (verification.status === "pending") {
      await this.store.releaseTransaction(
        input.transactionSignature,
      );
      return {
        status: "payment_pending",
        reservationId: input.reservationId,
        transactionSignature: input.transactionSignature,
        paymentStage,
        reservationStatus:
          paymentStage === "initial"
            ? "awaiting_initial_payment"
            : "awaiting_remaining_balance",
        notificationStatus: "failed",
        notificationRetryAvailable: false,
        record: toPublicReservation(reservation),
      };
    }

    if (verification.status === "failed") {
      await this.store.releaseTransaction(
        input.transactionSignature,
      );
      throw new PaymentVerificationError(
        this.getVerificationFailureMessage(
          verification.reason,
        ),
        verification.reason,
      );
    }

    let updated: PersistentReservationRecord | null = null;

    try {
      updated =
        await this.store.updateReservation(
          input.reservationId,
          (record) =>
            this.applyVerifiedPayment(
              record,
              paymentStage,
              verification,
            ),
        );

      if (!updated) {
        throw new PaymentValidationError(
          "The reservation could not be updated.",
        );
      }
    } catch (error) {
      throw error;
    }

    try {
      await this.store.recordVerifiedTransaction(
        input.transactionSignature,
        {
          verifiedAt: verification.verifiedAt,
          verifiedAmount: verification.verifiedAmount,
        },
      );
    } catch (error) {
      console.error(
        "Failed to persist verified transaction metadata.",
        error,
      );
    }

    let notificationStatus: "sent" | "failed" = "failed";

    try {
      await this.notifier.send({
        reservationId: input.reservationId,
        reservationTier: reservation.tier,
        paymentStage,
        verification,
      });
      notificationStatus = "sent";
    } catch (error) {
      if (
        !(error instanceof TelegramNotificationError)
      ) {
        throw error;
      }
    }

    try {
      await this.store.updateNotificationStatus(
        input.reservationId,
        notificationStatus,
      );
    } catch (error) {
      console.error(
        "Failed to persist notification status.",
        error,
      );
      notificationStatus = "failed";
    }

    const deadlineTimestamp =
      paymentStage === "initial"
        ? new Date(
            new Date(verification.verifiedAt).getTime() +
              10 * 24 * 60 * 60 * 1000,
          ).toISOString()
        : undefined;

    return {
      status: "payment_verified",
      reservationId: input.reservationId,
      transactionSignature: input.transactionSignature,
      paymentStage,
      reservationStatus:
        paymentStage === "initial"
          ? "awaiting_remaining_balance"
          : "fully_paid",
      verifiedAmount: verification.verifiedAmount,
      verifiedAt: verification.verifiedAt,
      deadlineTimestamp,
      notificationStatus,
      notificationRetryAvailable:
        notificationStatus === "failed",
      record: toPublicReservation(updated),
    };
  }

  async retryNotification(
    input: NotificationRetryInput,
  ) {
    const reservation = await this.getAuthorized(
      input.reservationId,
      input.recoveryToken,
    );

    const verification =
      this.getVerificationForSignature(
        reservation,
        input.transactionSignature,
      );

    if (!verification) {
      throw new PaymentValidationError(
        "No verified payment is available for this transaction signature.",
      );
    }

    if (reservation.notificationStatus === "sent") {
      return { status: "notification_sent" as const };
    }

    const paymentStage =
      reservation.initialTransactionSignature ===
      input.transactionSignature
        ? "initial"
        : "remaining";

    try {
      await this.notifier.send({
        reservationId: reservation.reservationId,
        reservationTier: reservation.tier,
        paymentStage,
        verification,
      });
      try {
        await this.store.updateNotificationStatus(
          reservation.reservationId,
          "sent",
        );
      } catch (error) {
        console.error(
          "Failed to persist notification status.",
          error,
        );
      }
      return { status: "notification_sent" as const };
    } catch (error) {
      if (
        error instanceof TelegramNotificationError
      ) {
        try {
          await this.store.updateNotificationStatus(
            reservation.reservationId,
            "failed",
          );
        } catch (statusError) {
          console.error(
            "Failed to persist notification status.",
            statusError,
          );
        }
        throw new PaymentNotificationError(
          "The administrator notification could not be delivered.",
        );
      }

      throw error;
    }
  }

  private applyVerifiedPayment(
    record: PersistentReservationRecord,
    paymentStage: "initial" | "remaining",
    verification: Extract<
      PaymentVerificationResult,
      { status: "verified" }
    >,
  ) {
    if (
      paymentStage === "initial" &&
      record.paymentStage === "initial" &&
      record.status === "awaiting_initial_payment"
    ) {
      return {
        ...record,
        status: "awaiting_remaining_balance" as const,
        paymentStage: "remaining" as const,
        initialTransactionSignature:
          verification.transactionSignature,
        initialPaymentVerification: verification,
        amountPaid: verification.verifiedAmount,
        outstandingBalance:
          record.expectedRemainingAmount ?? 0,
        initialPaymentVerifiedAt:
          verification.verifiedAt,
        remainingPaymentDeadline:
          new Date(
            new Date(verification.verifiedAt).getTime() +
              10 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        notificationStatus: "failed" as const,
      };
    }

    if (
      paymentStage === "remaining" &&
      record.paymentStage === "remaining" &&
      record.status === "awaiting_remaining_balance"
    ) {
      return {
        ...record,
        status: "fully_paid" as const,
        paymentStage: "complete" as const,
        remainingTransactionSignature:
          verification.transactionSignature,
        remainingPaymentVerification: verification,
        amountPaid:
          (record.expectedInitialAmount ?? 0) +
          verification.verifiedAmount,
        outstandingBalance: 0,
        remainingPaymentVerifiedAt:
          verification.verifiedAt,
        finalPaymentCompletedAt:
          verification.verifiedAt,
        notificationStatus: "failed" as const,
      };
    }

    throw new PaymentValidationError(
      "The reservation payment stage changed during verification.",
    );
  }

  private async getAuthorized(
    reservationId: string,
    recoveryToken: string,
  ) {
    if (!isRecoveryToken(recoveryToken)) {
      throw new ReservationAccessError(
        "The reservation credentials are invalid.",
      );
    }

    const record = await this.store.get(reservationId);

    if (
      !record ||
      !recoveryTokenMatches(
        recoveryToken,
        record.recoveryTokenHash,
      )
    ) {
      throw new ReservationAccessError(
        "The reservation credentials are invalid.",
      );
    }

    return record;
  }

  private getVerificationForSignature(
    record: PersistentReservationRecord,
    transactionSignature: string,
  ): Extract<
    PaymentVerificationResult,
    { status: "verified" }
  > | null {
    if (
      record.initialTransactionSignature ===
      transactionSignature
    ) {
      return record.initialPaymentVerification;
    }

    if (
      record.remainingTransactionSignature ===
      transactionSignature
    ) {
      return record.remainingPaymentVerification;
    }

    return null;
  }

  private getVerificationFailureMessage(reason: string) {
    switch (reason) {
      case "transaction_not_found":
        return "The transaction signature was not found on Solana Mainnet.";
      case "transaction_failed":
        return "The transaction executed unsuccessfully.";
      case "unsupported_token":
        return "The transaction did not transfer the official USDT mint.";
      case "wrong_receiving_wallet":
        return "The USDT transfer was not sent to the configured receiving wallet.";
      case "incorrect_amount":
        return "The verified USDT amount does not match the payment stage.";
      default:
        return "The transaction could not be verified.";
    }
  }
}

export function getPaymentVerificationService() {
  return new PaymentVerificationService(
    getHeliusPaymentVerificationProvider(),
    getTelegramPaymentNotifier(),
    getReservationStore(),
  );
}
