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
  | "payment_overdue"
  | "reservation_cancelled";

export type ReservationRecord = {
  optionKey: RoadsterConfig["key"];
  status: ReservationStatus;
  initialReservationTimestamp: string;
  deadlineTimestamp: string;
  initialPaymentReceived: boolean;
  remainingPaymentReceived: boolean;
  reservationConfirmed: boolean;
  submittedTransactionSignature: string | null;
  paymentSubmittedAt: string | null;
};

export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  awaiting_initial_payment: "Awaiting initial payment",
  payment_submitted_awaiting_verification:
    "Payment submitted — awaiting verification",
  initial_payment_received: "Initial payment received",
  awaiting_remaining_balance: "Awaiting remaining balance",
  fully_paid: "Fully paid",
  reservation_confirmed: "Reservation confirmed",
  payment_overdue: "Payment overdue",
  reservation_cancelled: "Reservation cancelled",
};

export function calculateReservationDeadline(
  initialTimestamp: string | Date,
  deadlineDays = 10,
) {
  const initialDate =
    initialTimestamp instanceof Date
      ? initialTimestamp
      : new Date(initialTimestamp);

  if (Number.isNaN(initialDate.getTime())) {
    throw new Error("A valid initial reservation timestamp is required.");
  }

  const deadline = new Date(initialDate);
  deadline.setUTCDate(deadline.getUTCDate() + deadlineDays);
  return deadline;
}

export function createReservationRecord(
  optionKey: RoadsterConfig["key"],
  initialReservationTimestamp = new Date().toISOString(),
): ReservationRecord {
  const deadline = calculateReservationDeadline(initialReservationTimestamp);

  return {
    optionKey,
    status: "awaiting_initial_payment",
    initialReservationTimestamp,
    deadlineTimestamp: deadline.toISOString(),
    initialPaymentReceived: false,
    remainingPaymentReceived: false,
    reservationConfirmed: false,
    submittedTransactionSignature: null,
    paymentSubmittedAt: null,
  };
}

export function formatUsdt(amount: number) {
  const formattedAmount = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(amount);

  return `${formattedAmount} ${PAYMENT_ASSET}`;
}
