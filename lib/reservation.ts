import {
  PAYMENT_ASSET,
  type RoadsterConfig,
} from "@/lib/content";

export type ReservationStatus =
  | "awaiting_initial_payment"
  | "payment_submitted_awaiting_verification"
  | "initial_payment_received"
  | "awaiting_remaining_balance"
  | "fully_paid"
  | "reservation_confirmed"
  | "invitation_required"
  | "payment_overdue"
  | "reservation_cancelled";

export type ReservationRecord = {
  reservationId: string;
  optionKey: RoadsterConfig["key"];
  status: ReservationStatus;
  paymentStage: "initial" | "remaining" | "complete" | "none";
  initialReservationTimestamp: string;
  deadlineTimestamp: string | null;
  initialPaymentReceived: boolean;
  remainingPaymentReceived: boolean;
  reservationConfirmed: boolean;
  submittedTransactionSignature: string | null;
  paymentSubmittedAt: string | null;
  amountPaid: number;
  outstandingBalance: number;
  initialPaymentVerifiedAt: string | null;
  remainingPaymentVerifiedAt: string | null;
  finalPaymentCompletedAt: string | null;
  notificationStatus:
    | "sent"
    | "failed"
    | "not_required";
};

export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  awaiting_initial_payment: "Awaiting initial payment",
  payment_submitted_awaiting_verification:
    "Payment submitted — awaiting verification",
  initial_payment_received: "Initial payment received",
  awaiting_remaining_balance: "Awaiting remaining balance",
  fully_paid: "Fully paid",
  reservation_confirmed: "Reservation confirmed",
  invitation_required: "Invitation required",
  payment_overdue: "Payment overdue",
  reservation_cancelled: "Reservation cancelled",
};

export function formatUsdt(amount: number) {
  const formattedAmount = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(amount);

  return `${formattedAmount} ${PAYMENT_ASSET}`;
}
