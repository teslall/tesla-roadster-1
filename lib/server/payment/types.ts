export type PaymentStage = "initial" | "remaining";
export type ReservationTier =
  | "performance"
  | "thrust"
  | "rocket";

export type ReservationPaymentStage =
  | "initial"
  | "remaining"
  | "complete"
  | "none";

export type ReservationStatus =
  | "awaiting_initial_payment"
  | "awaiting_remaining_balance"
  | "fully_paid"
  | "invitation_required";

export type PaymentSubmissionInput = {
  reservationId: string;
  recoveryToken: string;
  transactionSignature: string;
};

export type PaymentVerificationRequest =
  PaymentSubmissionInput & {
    expectedAmount: number;
    paymentStage: PaymentStage;
    reservationTier: ReservationTier;
  };

export type PaymentVerificationFailureReason =
  | "transaction_not_found"
  | "transaction_failed"
  | "unsupported_token"
  | "wrong_receiving_wallet"
  | "incorrect_amount"
  | "invalid_transaction_data";

export type VerifiedPaymentDetails = {
  verifiedAmount: number;
  verifiedAt: string;
  network: "solana-mainnet";
  mint: string;
  receivingWallet: string;
  senderWallet: string;
  transactionSignature: string;
  slot: number;
  blockTime: number | null;
};

export type PaymentVerificationResult =
  | {
      status: "pending";
      reason: "transaction_pending";
    }
  | {
      status: "failed";
      reason: PaymentVerificationFailureReason;
    }
  | ({
      status: "verified";
    } & VerifiedPaymentDetails);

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
  notificationStatus: "sent" | "failed";
  notificationRetryAvailable: boolean;
  record: PublicReservationRecord;
};

export type PersistentReservationRecord = {
  reservationId: string;
  recoveryTokenHash: string;
  tier: ReservationTier;
  status: ReservationStatus;
  paymentStage: ReservationPaymentStage;
  expectedInitialAmount: number | null;
  expectedRemainingAmount: number | null;
  initialTransactionSignature: string | null;
  remainingTransactionSignature: string | null;
  initialPaymentVerification:
    | (VerifiedPaymentDetails & { status: "verified" })
    | null;
  remainingPaymentVerification:
    | (VerifiedPaymentDetails & { status: "verified" })
    | null;
  amountPaid: number;
  outstandingBalance: number;
  createdAt: string;
  initialPaymentVerifiedAt: string | null;
  remainingPaymentVerifiedAt: string | null;
  remainingPaymentDeadline: string | null;
  finalPaymentCompletedAt: string | null;
  notificationStatus: "sent" | "failed" | "not_required";
};

export type PublicReservationRecord = Omit<
  PersistentReservationRecord,
  "recoveryTokenHash"
>;

export type CreateReservationInput = {
  tier: ReservationTier;
};

export type RecoverReservationInput = {
  reservationId: string;
  recoveryToken: string;
};

export type NotificationRetryInput = {
  reservationId: string;
  recoveryToken: string;
  transactionSignature: string;
};

export type PaymentNotificationInput = {
  reservationId: string;
  reservationTier: ReservationTier;
  paymentStage: PaymentStage;
  verification: Extract<
    PaymentVerificationResult,
    { status: "verified" }
  >;
};
