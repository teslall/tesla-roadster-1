import { randomUUID } from "node:crypto";
import {
  getReservationTierAmounts,
  getReservationStore,
  toPublicReservation,
  type ReservationStore,
} from "@/lib/server/payment/reservation-store";
import {
  createRecoveryToken,
  hashRecoveryToken,
  isRecoveryToken,
  recoveryTokenMatches,
} from "@/lib/server/payment/recovery";
import type {
  CreateReservationInput,
  PersistentReservationRecord,
  PublicReservationRecord,
  RecoverReservationInput,
} from "@/lib/server/payment/types";

export class ReservationValidationError extends Error {}

export class ReservationAccessError extends Error {}

export class ReservationStorageError extends Error {}

export class ReservationService {
  constructor(
    private readonly store: ReservationStore,
  ) {}

  async create(
    input: CreateReservationInput,
  ): Promise<{
    record: PublicReservationRecord;
    recoveryToken: string;
  }> {
    if (
      input.tier !== "performance" &&
      input.tier !== "thrust" &&
      input.tier !== "rocket"
    ) {
      throw new ReservationValidationError(
        "A valid reservation tier is required.",
      );
    }

    const recoveryToken = createRecoveryToken();
    const now = new Date().toISOString();
    const amounts = getReservationTierAmounts(input.tier);
    const record: PersistentReservationRecord = {
      reservationId: randomUUID(),
      recoveryTokenHash:
        hashRecoveryToken(recoveryToken),
      tier: input.tier,
      status:
        input.tier === "rocket"
          ? "invitation_required"
          : "awaiting_initial_payment",
      paymentStage:
        input.tier === "rocket" ? "none" : "initial",
      expectedInitialAmount: amounts?.initial ?? null,
      expectedRemainingAmount:
        amounts?.remaining ?? null,
      initialTransactionSignature: null,
      remainingTransactionSignature: null,
      initialPaymentVerification: null,
      remainingPaymentVerification: null,
      amountPaid: 0,
      outstandingBalance:
        amounts?.initial && amounts?.remaining
          ? amounts.initial + amounts.remaining
          : 0,
      createdAt: now,
      initialPaymentVerifiedAt: null,
      remainingPaymentVerifiedAt: null,
      remainingPaymentDeadline: null,
      finalPaymentCompletedAt: null,
      notificationStatus:
        input.tier === "rocket"
          ? "not_required"
          : "failed",
    };

    if (!(await this.store.create(record))) {
      throw new ReservationStorageError(
        "The reservation could not be created.",
      );
    }

    return {
      record: toPublicReservation(record),
      recoveryToken,
    };
  }

  async recover(
    input: RecoverReservationInput,
  ): Promise<PublicReservationRecord> {
    if (
      !this.isReservationReference(input.reservationId) ||
      !isRecoveryToken(input.recoveryToken)
    ) {
      throw new ReservationAccessError(
        "The reservation reference or recovery token is invalid.",
      );
    }

    const record = await this.store.get(input.reservationId);

    if (
      !record ||
      !recoveryTokenMatches(
        input.recoveryToken,
        record.recoveryTokenHash,
      )
    ) {
      throw new ReservationAccessError(
        "The reservation credentials are invalid.",
      );
    }

    return toPublicReservation(record);
  }

  async getAuthorized(
    reservationId: string,
    recoveryToken: string,
  ): Promise<PersistentReservationRecord> {
    if (
      !this.isReservationReference(reservationId) ||
      !isRecoveryToken(recoveryToken)
    ) {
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

  private isReservationReference(value: string) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    );
  }
}

export function getReservationService() {
  return new ReservationService(getReservationStore());
}
