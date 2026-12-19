export type PaymentStage = "initial" | "remaining";

export type PaymentSubmissionInput = {
  reservationId: string;
  transactionSignature: string;
  expectedAmount: number;
  paymentStage: PaymentStage;
};

export type PaymentVerificationFailureReason =
  | "transaction_not_found"
  | "transaction_failed"
  | "unsupported_token"
  | "wrong_receiving_wallet"
  | "incorrect_amount"
  | "invalid_transaction_data";

export type PaymentVerificationResult =
  | {
      status: "pending";
      reason: "transaction_pending";
    }
  | {
      status: "failed";
      reason: PaymentVerificationFailureReason;
    }
  | {
      status: "verified";
      verifiedAmount: number;
      verifiedAt: string;
      network: "solana-mainnet";
      mint: string;
      receivingWallet: string;
      transactionSignature: string;
    };

export type PaymentClaimResult =
  | { status: "claimed" }
  | { status: "duplicate" }
  | { status: "conflict" };

export type PaymentSubmissionResult = {
  status: "payment_verified" | "payment_pending";
  reservationId: string;
  transactionSignature: string;
  paymentStage: PaymentStage;
  reservationStatus:
    | "awaiting_initial_payment"
    | "awaiting_remaining_balance"
    | "fully_paid";
  verifiedAmount?: number;
  verifiedAt?: string;
  deadlineTimestamp?: string;
};
