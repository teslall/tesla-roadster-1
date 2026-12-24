import {
  getStore,
  type Store,
} from "@netlify/blobs";
import type {
  PaymentStage,
  PersistentReservationRecord,
  PublicReservationRecord,
  ReservationTier,
} from "@/lib/server/payment/types";

type TransactionClaim = {
  status: "claimed" | "verified";
  reservationId: string;
  paymentStage: PaymentStage;
  claimedAt: string;
  verifiedAt?: string;
  verifiedAmount?: number;
};

export interface ReservationStore {
  create(
    record: PersistentReservationRecord,
  ): Promise<boolean>;
  get(
    reservationId: string,
  ): Promise<PersistentReservationRecord | null>;
  claimTransaction(
    transactionSignature: string,
    claim: Omit<
      TransactionClaim,
      "status" | "claimedAt"
    >,
  ): Promise<boolean>;
  releaseTransaction(
    transactionSignature: string,
  ): Promise<void>;
  recordVerifiedTransaction(
    transactionSignature: string,
    verification: {
      verifiedAt: string;
      verifiedAmount: number;
    },
  ): Promise<void>;
  updateReservation(
    reservationId: string,
    updater: (
      record: PersistentReservationRecord,
    ) => PersistentReservationRecord,
  ): Promise<PersistentReservationRecord | null>;
  updateNotificationStatus(
    reservationId: string,
    status: "sent" | "failed",
  ): Promise<void>;
}

export class NetlifyReservationStore
  implements ReservationStore
{
  private readonly reservations: Store;
  private readonly transactions: Store;

  constructor(
    reservations: Store = getStore("roadster-reservations"),
    transactions: Store = getStore("roadster-transactions"),
  ) {
    this.reservations = reservations;
    this.transactions = transactions;
  }

  async create(record: PersistentReservationRecord) {
    const result = await this.reservations.setJSON(
      this.reservationKey(record.reservationId),
      record,
      { onlyIfNew: true },
    );

    return result.modified;
  }

  async get(reservationId: string) {
    const entry =
      await this.reservations.getWithMetadata(
        this.reservationKey(reservationId),
        {
          consistency: "strong",
          type: "json",
        },
      );

    return entry?.data as
      | PersistentReservationRecord
      | null;
  }

  async claimTransaction(
    transactionSignature: string,
    claim: Omit<
      TransactionClaim,
      "status" | "claimedAt"
    >,
  ) {
    const result = await this.transactions.setJSON(
      this.transactionKey(transactionSignature),
      {
        status: "claimed",
        ...claim,
        claimedAt: new Date().toISOString(),
      } satisfies TransactionClaim,
      { onlyIfNew: true },
    );

    return result.modified;
  }

  async releaseTransaction(
    transactionSignature: string,
  ) {
    await this.transactions.delete(
      this.transactionKey(transactionSignature),
    );
  }

  async recordVerifiedTransaction(
    transactionSignature: string,
    verification: {
      verifiedAt: string;
      verifiedAmount: number;
    },
  ) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const entry =
        await this.transactions.getWithMetadata(
          this.transactionKey(transactionSignature),
          {
            consistency: "strong",
            type: "json",
          },
        );

      if (!entry) {
        throw new Error(
          "The transaction claim could not be found.",
        );
      }

      const current = entry.data as TransactionClaim;
      const result = await this.transactions.setJSON(
        this.transactionKey(transactionSignature),
        {
          ...current,
          status: "verified",
          verifiedAt: verification.verifiedAt,
          verifiedAmount: verification.verifiedAmount,
        } satisfies TransactionClaim,
        { onlyIfMatch: entry.etag },
      );

      if (result.modified) return;
    }

    throw new Error(
      "The transaction claim could not be updated.",
    );
  }

  async updateReservation(
    reservationId: string,
    updater: (
      record: PersistentReservationRecord,
    ) => PersistentReservationRecord,
  ) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const entry =
        await this.reservations.getWithMetadata(
          this.reservationKey(reservationId),
          {
            consistency: "strong",
            type: "json",
          },
        );

      if (!entry) return null;

      const current =
        entry.data as PersistentReservationRecord;
      const updated = updater(current);
      const result =
        await this.reservations.setJSON(
          this.reservationKey(reservationId),
          updated,
          { onlyIfMatch: entry.etag },
        );

      if (result.modified) return updated;
    }

    throw new Error(
      "The reservation could not be updated atomically.",
    );
  }

  async updateNotificationStatus(
    reservationId: string,
    status: "sent" | "failed",
  ) {
    await this.updateReservation(
      reservationId,
      (record) => ({
        ...record,
        notificationStatus: status,
      }),
    );
  }

  private reservationKey(reservationId: string) {
    return `reservation:${reservationId}`;
  }

  private transactionKey(transactionSignature: string) {
    return `transaction:${transactionSignature}`;
  }
}

export function getReservationStore() {
  return new NetlifyReservationStore();
}

export function toPublicReservation(
  record: PersistentReservationRecord,
): PublicReservationRecord {
  const { recoveryTokenHash, ...publicRecord } =
    record;
  void recoveryTokenHash;
  return publicRecord;
}

export function getReservationTierAmounts(
  tier: ReservationTier,
) {
  if (tier === "performance") {
    return {
      initial: 5_000,
      remaining: 45_000,
    };
  }

  if (tier === "thrust") {
    return {
      initial: 5_000,
      remaining: 245_000,
    };
  }

  return null;
}
