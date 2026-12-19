import { isExpectedPaymentAmount } from "@/lib/server/payment/config";
import {
  getPaymentRepository,
  type PaymentRepository,
} from "@/lib/server/payment/repository";
import {
  getHeliusPaymentVerificationProvider,
  type PaymentVerificationProvider,
} from "@/lib/server/payment/verification-provider";
import type {
  PaymentSubmissionInput,
  PaymentSubmissionResult,
} from "@/lib/server/payment/types";

export class PaymentValidationError extends Error {}

export class PaymentConfigurationError extends Error {}

export class DuplicatePaymentError extends Error {}

export class PaymentConflictError extends Error {}

export class PaymentVerificationError extends Error {
  constructor(
    message: string,
    readonly reason: string,
  ) {
    super(message);
  }
}

export function validatePaymentSubmission(
  input: PaymentSubmissionInput,
) {
  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const signaturePattern =
    /^[1-9A-HJ-NP-Za-km-z]{87,88}$/;

  if (!uuidPattern.test(input.reservationId)) {
    throw new PaymentValidationError(
      "A valid reservation ID is required.",
    );
  }

  if (!signaturePattern.test(input.transactionSignature)) {
    throw new PaymentValidationError(
      "A valid Solana transaction signature is required.",
    );
  }

  if (
    !Number.isSafeInteger(input.expectedAmount) ||
    input.expectedAmount <= 0
  ) {
    throw new PaymentValidationError(
      "Expected payment amount must be a positive integer.",
    );
  }

  if (
    input.paymentStage !== "initial" &&
    input.paymentStage !== "remaining"
  ) {
    throw new PaymentValidationError(
      "A valid payment stage is required.",
    );
  }

  if (
    !isExpectedPaymentAmount(
      input.paymentStage,
      input.expectedAmount,
    )
  ) {
    throw new PaymentValidationError(
      "Expected payment amount does not match the reservation schedule.",
    );
  }
}

export class PaymentVerificationService {
  constructor(
    private readonly repository: PaymentRepository,
    private readonly provider: PaymentVerificationProvider,
  ) {}

  async submit(
    input: PaymentSubmissionInput,
  ): Promise<PaymentSubmissionResult> {
    validatePaymentSubmission(input);

    if (!this.repository.isConfigured) {
      throw new PaymentConfigurationError(
        "Payment storage is not configured.",
      );
    }

    if (!this.provider.isConfigured) {
      throw new PaymentConfigurationError(
        "Solana payment verification is not configured.",
      );
    }

    const claim = await this.repository.claimTransaction(input);

    if (claim.status === "duplicate") {
      throw new DuplicatePaymentError(
        "This transaction signature has already been submitted.",
      );
    }

    if (claim.status === "conflict") {
      throw new PaymentConflictError(
        "This transaction is already associated with another reservation.",
      );
    }

    const verification = await this.provider.verify(input);
    await this.repository.saveVerificationResult(
      input,
      verification,
    );

    if (verification.status === "pending") {
      return {
        status: "payment_pending",
        reservationId: input.reservationId,
        transactionSignature: input.transactionSignature,
        paymentStage: input.paymentStage,
        reservationStatus:
          input.paymentStage === "initial"
            ? "awaiting_initial_payment"
            : "awaiting_remaining_balance",
      };
    }

    if (verification.status === "failed") {
      throw new PaymentVerificationError(
        this.getVerificationFailureMessage(verification.reason),
        verification.reason,
      );
    }

    const deadlineTimestamp =
      input.paymentStage === "initial"
        ? new Date(
            new Date(verification.verifiedAt).getTime() +
              10 * 24 * 60 * 60 * 1000,
          ).toISOString()
        : undefined;

    return {
      status: "payment_verified",
      reservationId: input.reservationId,
      transactionSignature: input.transactionSignature,
      paymentStage: input.paymentStage,
      reservationStatus:
        input.paymentStage === "initial"
          ? "awaiting_remaining_balance"
          : "fully_paid",
      verifiedAmount: verification.verifiedAmount,
      verifiedAt: verification.verifiedAt,
      deadlineTimestamp,
    };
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
    getPaymentRepository(),
    getHeliusPaymentVerificationProvider(),
  );
}
