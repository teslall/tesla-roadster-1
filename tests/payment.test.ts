import assert from "node:assert/strict";
import test from "node:test";
import {
  getSolanaMainnetGenesisHash,
  SOLANA_RECEIVING_WALLET,
  SOLANA_USDT_MINT,
} from "@/lib/server/payment/config";
import {
  createRecoveryToken,
  recoveryTokenMatches,
} from "@/lib/server/payment/recovery";
import {
  ReservationService,
  ReservationAccessError,
} from "@/lib/server/payment/reservation-service";
import {
  NetlifyReservationStore,
  type ReservationStore,
} from "@/lib/server/payment/reservation-store";
import type { Store } from "@netlify/blobs";
import {
  DuplicatePaymentError,
  PaymentVerificationService,
  PaymentVerificationError,
  PaymentValidationError,
  validatePaymentSubmission,
} from "@/lib/server/payment/service";
import {
  TelegramNotificationError,
  TelegramPaymentNotifier,
  type PaymentNotifier,
} from "@/lib/server/payment/telegram";
import type {
  PaymentNotificationInput,
  PaymentSubmissionInput,
  PaymentVerificationResult,
  PersistentReservationRecord,
} from "@/lib/server/payment/types";
import {
  HeliusPaymentVerificationProvider,
  PaymentProviderError,
} from "@/lib/server/payment/verification-provider";

const signature =
  "5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW";
const senderWallet =
  "SenderWallet111111111111111111111111111111111";

class MemoryReservationStore implements ReservationStore {
  failUpdate = false;
  private readonly reservations = new Map<
    string,
    PersistentReservationRecord
  >();
  private readonly transactions = new Map<
    string,
    {
      status: "claimed" | "verified";
      reservationId: string;
      paymentStage: "initial" | "remaining";
      claimedAt: string;
      verifiedAt?: string;
      verifiedAmount?: number;
    }
  >();

  async create(record: PersistentReservationRecord) {
    if (this.reservations.has(record.reservationId)) {
      return false;
    }
    this.reservations.set(record.reservationId, record);
    return true;
  }

  async get(reservationId: string) {
    return this.reservations.get(reservationId) ?? null;
  }

  async claimTransaction(
    transactionSignature: string,
    claim: {
      reservationId: string;
      paymentStage: "initial" | "remaining";
    },
  ) {
    if (this.transactions.has(transactionSignature)) {
      return false;
    }
    this.transactions.set(transactionSignature, {
      status: "claimed",
      ...claim,
      claimedAt: new Date().toISOString(),
    });
    return true;
  }

  async releaseTransaction(transactionSignature: string) {
    this.transactions.delete(transactionSignature);
  }

  async recordVerifiedTransaction(
    transactionSignature: string,
    verification: {
      verifiedAt: string;
      verifiedAmount: number;
    },
  ) {
    const transaction =
      this.transactions.get(transactionSignature);
    if (!transaction) {
      throw new Error("Transaction claim not found.");
    }
    this.transactions.set(transactionSignature, {
      ...transaction,
      status: "verified",
      ...verification,
    });
  }

  async updateReservation(
    reservationId: string,
    updater: (
      record: PersistentReservationRecord,
    ) => PersistentReservationRecord,
  ) {
    if (this.failUpdate) {
      throw new Error("Reservation update failed.");
    }

    const current = this.reservations.get(reservationId);
    if (!current) return null;
    const updated = updater(current);
    this.reservations.set(reservationId, updated);
    return updated;
  }

  transactionStatus(transactionSignature: string) {
    return this.transactions.get(transactionSignature)?.status;
  }

  async updateNotificationStatus(
    reservationId: string,
    status: "sent" | "failed",
  ) {
    const record = this.reservations.get(reservationId);
    if (!record) return;
    this.reservations.set(reservationId, {
      ...record,
      notificationStatus: status,
    });
  }
}

class FakeBlobStore {
  private readonly entries = new Map<
    string,
    { data: unknown; etag: string }
  >();
  private etagCounter = 0;

  async setJSON(
    key: string,
    data: unknown,
    options?: {
      onlyIfNew?: boolean;
      onlyIfMatch?: string;
    },
  ) {
    const current = this.entries.get(key);

    if (options?.onlyIfNew && current) {
      return { modified: false };
    }

    if (
      options?.onlyIfMatch &&
      (!current ||
        current.etag !== options.onlyIfMatch)
    ) {
      return { modified: false };
    }

    this.etagCounter += 1;
    const etag = `"${this.etagCounter}"`;
    this.entries.set(key, { data, etag });
    return { modified: true, etag };
  }

  async getWithMetadata(
    key: string,
    _options: {
      consistency: "strong";
      type: "json";
    },
  ) {
    void _options;
    const entry = this.entries.get(key);
    return entry
      ? { data: entry.data, etag: entry.etag }
      : null;
  }

  async delete(key: string) {
    this.entries.delete(key);
  }
}

function createTestReservation(
  tier: "performance" | "thrust" = "performance",
) {
  const store = new MemoryReservationStore();
  const service = new ReservationService(store);
  return {
    store,
    service,
    tier,
  };
}

function verifiedResult(
  amount = 5_000,
): Extract<PaymentVerificationResult, { status: "verified" }> {
  return {
    status: "verified",
    verifiedAmount: amount,
    verifiedAt: "2026-01-01T00:00:00.000Z",
    network: "solana-mainnet",
    mint: SOLANA_USDT_MINT,
    receivingWallet: SOLANA_RECEIVING_WALLET,
    senderWallet,
    transactionSignature: signature,
    slot: 123,
    blockTime: 1_700_000_000,
  };
}

function createNotifier(
  send: (input: PaymentNotificationInput) => Promise<void>,
): PaymentNotifier {
  return { isConfigured: true, send };
}

function jsonResponse(result: unknown, status = 200) {
  return new Response(
    JSON.stringify({ jsonrpc: "2.0", result }),
    {
      status,
      headers: { "Content-Type": "application/json" },
    },
  );
}

function createFetch(
  overrides: {
    genesisHash?: string;
    status?: unknown;
    transaction?: unknown;
  } = {},
) {
  return (async (
    _url: string | URL | Request,
    init?: RequestInit,
  ) => {
    const body = JSON.parse(String(init?.body)) as {
      method: string;
    };

    if (body.method === "getGenesisHash") {
      return jsonResponse(
        overrides.genesisHash ??
          getSolanaMainnetGenesisHash(),
      );
    }

    if (body.method === "getSignatureStatuses") {
      return jsonResponse({
        value: [
          overrides.status ?? {
            err: null,
            confirmationStatus: "finalized",
          },
        ],
      });
    }

    if (body.method === "getTransaction") {
      return jsonResponse(
        overrides.transaction !== undefined
          ? overrides.transaction
          : {
              slot: 123,
              blockTime: 1_700_000_000,
              transaction: { signatures: [signature] },
              meta: {
                err: null,
                preTokenBalances: [
                  {
                    accountIndex: 0,
                    mint: SOLANA_USDT_MINT,
                    owner: senderWallet,
                    uiTokenAmount: {
                      amount: "5000000000",
                    },
                  },
                ],
                postTokenBalances: [
                  {
                    accountIndex: 0,
                    mint: SOLANA_USDT_MINT,
                    owner: senderWallet,
                    uiTokenAmount: { amount: "0" },
                  },
                  {
                    accountIndex: 1,
                    mint: SOLANA_USDT_MINT,
                    owner: SOLANA_RECEIVING_WALLET,
                    uiTokenAmount: {
                      amount: "5000000000",
                    },
                  },
                ],
              },
            },
      );
    }

    throw new Error("Unexpected RPC method");
  }) as typeof fetch;
}

function createProvider(fetchImplementation: typeof fetch) {
  return new HeliusPaymentVerificationProvider(
    "test-api-key",
    fetchImplementation,
    () => new Date("2026-01-01T00:00:00Z"),
  );
}

async function createCreatedReservation(
  tier: "performance" | "thrust" = "performance",
) {
  const { store, service } =
    createTestReservation(tier);
  const created = await service.create({ tier });
  return {
    store,
    service,
    created,
  };
}

test("creates and recovers a reservation with a secure token", async () => {
  const { service, created } =
    await createCreatedReservation();

  assert.equal(created.record.tier, "performance");
  assert.equal(
    created.record.status,
    "awaiting_initial_payment",
  );
  assert.equal(
    created.record.paymentStage,
    "initial",
  );
  assert.equal(
    recoveryTokenMatches(
      created.recoveryToken,
      (await service.getAuthorized(
        created.record.reservationId,
        created.recoveryToken,
      )) .recoveryTokenHash,
    ),
    true,
  );

  const recovered = await service.recover({
    reservationId: created.record.reservationId,
    recoveryToken: created.recoveryToken,
  });

  assert.equal(
    recovered.reservationId,
    created.record.reservationId,
  );

  await assert.rejects(
    service.recover({
      reservationId: created.record.reservationId,
      recoveryToken: createRecoveryToken(),
    }),
    ReservationAccessError,
  );
});

test("Netlify Blobs store uses atomic create and duplicate claims", async () => {
  const reservations = new FakeBlobStore();
  const transactions = new FakeBlobStore();
  const store = new NetlifyReservationStore(
    reservations as unknown as Store,
    transactions as unknown as Store,
  );
  const service = new ReservationService(store);
  const created = await service.create({
    tier: "performance",
  });

  assert.equal(
    await store.create(
      (await store.get(
        created.record.reservationId,
      )) as PersistentReservationRecord,
    ),
    false,
  );

  const claimed = await store.claimTransaction(
    signature,
    {
      reservationId: created.record.reservationId,
      paymentStage: "initial",
    },
  );
  assert.equal(claimed, true);
  assert.equal(
    await store.claimTransaction(
      signature,
      {
        reservationId: created.record.reservationId,
        paymentStage: "initial",
      },
    ),
    false,
  );
});

test("creates a Thrust reservation with its existing payment schedule", async () => {
  const { created } =
    await createCreatedReservation("thrust");

  assert.equal(created.record.expectedInitialAmount, 5_000);
  assert.equal(created.record.expectedRemainingAmount, 245_000);
  assert.equal(created.record.outstandingBalance, 250_000);
});

test("creates a Rocket invitation record without a payable stage", async () => {
  const { store } = createTestReservation();
  const service = new ReservationService(store);
  const created = await service.create({ tier: "rocket" });

  assert.equal(created.record.status, "invitation_required");
  assert.equal(created.record.paymentStage, "none");
  assert.equal(created.record.expectedInitialAmount, null);
  assert.equal(created.record.expectedRemainingAmount, null);
});

test("verifies a finalized 5,000 USDT transfer", async () => {
  const result = await createProvider(createFetch()).verify({
    reservationId:
      "2dcfb314-2b72-45cc-a2ba-291293f92138",
    recoveryToken: createRecoveryToken(),
    transactionSignature: signature,
    paymentStage: "initial",
    reservationTier: "performance",
    expectedAmount: 5_000,
  });

  assert.equal(result.status, "verified");
  if (result.status === "verified") {
    assert.equal(result.senderWallet, senderWallet);
  }
});

test("verifies a finalized 45,000 USDT transfer", async () => {
  const result = await createProvider(
    createFetch({
      transaction: {
        slot: 123,
        blockTime: 1_700_000_000,
        transaction: { signatures: [signature] },
        meta: {
          err: null,
          preTokenBalances: [
            {
              accountIndex: 0,
              mint: SOLANA_USDT_MINT,
              owner: senderWallet,
              uiTokenAmount: { amount: "45000000000" },
            },
          ],
          postTokenBalances: [
            {
              accountIndex: 0,
              mint: SOLANA_USDT_MINT,
              owner: senderWallet,
              uiTokenAmount: { amount: "0" },
            },
            {
              accountIndex: 1,
              mint: SOLANA_USDT_MINT,
              owner: SOLANA_RECEIVING_WALLET,
              uiTokenAmount: { amount: "45000000000" },
            },
          ],
        },
      },
    }),
  ).verify({
    reservationId:
      "2dcfb314-2b72-45cc-a2ba-291293f92138",
    recoveryToken: createRecoveryToken(),
    transactionSignature: signature,
    paymentStage: "remaining",
    reservationTier: "performance",
    expectedAmount: 45_000,
  });

  assert.equal(result.status, "verified");
});

test("rejects wrong amounts, tokens, wallets, failures and pending transactions", async () => {
  const wrongAmount = await createProvider(createFetch()).verify({
    reservationId:
      "2dcfb314-2b72-45cc-a2ba-291293f92138",
    recoveryToken: createRecoveryToken(),
    transactionSignature: signature,
    paymentStage: "initial",
    reservationTier: "performance",
    expectedAmount: 45_000,
  });
  assert.deepEqual(wrongAmount, {
    status: "failed",
    reason: "incorrect_amount",
  });

  const wrongToken = await createProvider(
    createFetch({
      transaction: {
        transaction: { signatures: [signature] },
        meta: {
          err: null,
          postTokenBalances: [
            {
              accountIndex: 1,
              mint: "UnsupportedMint",
              owner: SOLANA_RECEIVING_WALLET,
              uiTokenAmount: { amount: "5000000000" },
            },
          ],
        },
      },
    }),
  ).verify({
    reservationId:
      "2dcfb314-2b72-45cc-a2ba-291293f92138",
    recoveryToken: createRecoveryToken(),
    transactionSignature: signature,
    paymentStage: "initial",
    reservationTier: "performance",
    expectedAmount: 5_000,
  });
  assert.deepEqual(wrongToken, {
    status: "failed",
    reason: "unsupported_token",
  });

  const wrongWallet = await createProvider(
    createFetch({
      transaction: {
        transaction: { signatures: [signature] },
        meta: {
          err: null,
          postTokenBalances: [
            {
              accountIndex: 1,
              mint: SOLANA_USDT_MINT,
              owner: "AnotherWallet",
              uiTokenAmount: { amount: "5000000000" },
            },
          ],
        },
      },
    }),
  ).verify({
    reservationId:
      "2dcfb314-2b72-45cc-a2ba-291293f92138",
    recoveryToken: createRecoveryToken(),
    transactionSignature: signature,
    paymentStage: "initial",
    reservationTier: "performance",
    expectedAmount: 5_000,
  });
  assert.deepEqual(wrongWallet, {
    status: "failed",
    reason: "wrong_receiving_wallet",
  });

  const failed = await createProvider(
    createFetch({
      status: {
        err: { InstructionError: [0, "Custom"] },
        confirmationStatus: "finalized",
      },
    }),
  ).verify({
    reservationId:
      "2dcfb314-2b72-45cc-a2ba-291293f92138",
    recoveryToken: createRecoveryToken(),
    transactionSignature: signature,
    paymentStage: "initial",
    reservationTier: "performance",
    expectedAmount: 5_000,
  });
  assert.deepEqual(failed, {
    status: "failed",
    reason: "transaction_failed",
  });

  const pending = await createProvider(
    createFetch({
      status: {
        err: null,
        confirmationStatus: "confirmed",
      },
    }),
  ).verify({
    reservationId:
      "2dcfb314-2b72-45cc-a2ba-291293f92138",
    recoveryToken: createRecoveryToken(),
    transactionSignature: signature,
    paymentStage: "initial",
    reservationTier: "performance",
    expectedAmount: 5_000,
  });
  assert.deepEqual(pending, {
    status: "pending",
    reason: "transaction_pending",
  });
});

test("rejects invalid signatures and non-Mainnet genesis", async () => {
  assert.throws(
    () =>
      validatePaymentSubmission({
        reservationId:
          "2dcfb314-2b72-45cc-a2ba-291293f92138",
        recoveryToken: createRecoveryToken(),
        transactionSignature: "invalid",
      }),
    PaymentValidationError,
  );

  await assert.rejects(
    createProvider(
      createFetch({ genesisHash: "devnet-genesis" }),
    ).verify({
      reservationId:
        "2dcfb314-2b72-45cc-a2ba-291293f92138",
      recoveryToken: createRecoveryToken(),
      transactionSignature: signature,
      paymentStage: "initial",
      reservationTier: "performance",
      expectedAmount: 5_000,
    }),
    (error) =>
      error instanceof PaymentProviderError &&
      error.code === "configuration_error",
  );
});

test("progresses Performance from initial to remaining and persists the deadline", async () => {
  const { store, created } =
    await createCreatedReservation();
  let expected = 5_000;
  const provider = {
    isConfigured: true,
    verify: async () => verifiedResult(expected),
  };
  const notifier = createNotifier(async () => {});
  const service = new PaymentVerificationService(
    provider,
    notifier,
    store,
  );
  const input: PaymentSubmissionInput = {
    reservationId: created.record.reservationId,
    recoveryToken: created.recoveryToken,
    transactionSignature: signature,
  };

  const initial = await service.submit(input);
  assert.equal(initial.status, "payment_verified");
  assert.equal(
    initial.record.paymentStage,
    "remaining",
  );
  assert.equal(initial.record.amountPaid, 5_000);
  assert.equal(initial.record.outstandingBalance, 45_000);
  assert.equal(
    initial.record.remainingPaymentDeadline,
    "2026-01-11T00:00:00.000Z",
  );

  expected = 45_000;
  const remaining = await service.submit({
    ...input,
    transactionSignature:
      "4VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW",
  });

  assert.equal(remaining.status, "payment_verified");
  assert.equal(remaining.record.paymentStage, "complete");
  assert.equal(remaining.record.status, "fully_paid");
  assert.equal(remaining.record.amountPaid, 50_000);
  assert.equal(remaining.record.outstandingBalance, 0);
});

test("prevents duplicate transaction processing", async () => {
  const { store, created } =
    await createCreatedReservation();
  const provider = {
    isConfigured: true,
    verify: async () => verifiedResult(),
  };
  const service = new PaymentVerificationService(
    provider,
    createNotifier(async () => {}),
    store,
  );
  const input: PaymentSubmissionInput = {
    reservationId: created.record.reservationId,
    recoveryToken: created.recoveryToken,
    transactionSignature: signature,
  };

  await service.submit(input);
  await assert.rejects(
    service.submit(input),
    DuplicatePaymentError,
  );
});

test("keeps a durable claim when reservation update fails", async () => {
  const { store, created } =
    await createCreatedReservation();
  store.failUpdate = true;
  const provider = {
    isConfigured: true,
    verify: async () => verifiedResult(),
  };
  const service = new PaymentVerificationService(
    provider,
    createNotifier(async () => {}),
    store,
  );
  const input: PaymentSubmissionInput = {
    reservationId: created.record.reservationId,
    recoveryToken: created.recoveryToken,
    transactionSignature: signature,
  };

  await assert.rejects(
    service.submit(input),
    /Reservation update failed/,
  );
  assert.equal(
    store.transactionStatus(signature),
    "claimed",
  );
  await assert.rejects(
    service.submit(input),
    DuplicatePaymentError,
  );
});

test("releases pending and failed claims for safe retry", async () => {
  const { store, created } =
    await createCreatedReservation();
  let call = 0;
  const provider = {
    isConfigured: true,
    verify: async () => {
      call += 1;
      if (call === 1) {
        return {
          status: "pending" as const,
          reason: "transaction_pending" as const,
        };
      }
      return verifiedResult();
    },
  };
  const service = new PaymentVerificationService(
    provider,
    createNotifier(async () => {}),
    store,
  );
  const input: PaymentSubmissionInput = {
    reservationId: created.record.reservationId,
    recoveryToken: created.recoveryToken,
    transactionSignature: signature,
  };

  const pending = await service.submit(input);
  assert.equal(pending.status, "payment_pending");
  const verified = await service.submit(input);
  assert.equal(verified.status, "payment_verified");
});

test("does not confirm failed verification", async () => {
  const { store, created } =
    await createCreatedReservation();
  const provider = {
    isConfigured: true,
    verify: async () => ({
      status: "failed" as const,
      reason: "incorrect_amount" as const,
    }),
  };
  const service = new PaymentVerificationService(
    provider,
    createNotifier(async () => {}),
    store,
  );

  await assert.rejects(
    service.submit({
      reservationId: created.record.reservationId,
      recoveryToken: created.recoveryToken,
      transactionSignature: signature,
    }),
    PaymentVerificationError,
  );
});

test("keeps verified payment when Telegram fails and supports retry", async () => {
  const { store, created } =
    await createCreatedReservation();
  let calls = 0;
  const provider = {
    isConfigured: true,
    verify: async () => verifiedResult(),
  };
  const notifier = createNotifier(async () => {
    calls += 1;
    if (calls === 1) {
      throw new TelegramNotificationError(
        "Delivery failed",
      );
    }
  });
  const service = new PaymentVerificationService(
    provider,
    notifier,
    store,
  );

  const result = await service.submit({
    reservationId: created.record.reservationId,
    recoveryToken: created.recoveryToken,
    transactionSignature: signature,
  });
  assert.equal(result.status, "payment_verified");
  assert.equal(result.notificationStatus, "failed");

  const retry = await service.retryNotification({
    reservationId: created.record.reservationId,
    recoveryToken: created.recoveryToken,
    transactionSignature: signature,
  });
  assert.equal(retry.status, "notification_sent");
  assert.equal(calls, 2);
});

test("Telegram notifier rejects unsuccessful Bot API responses", async () => {
  const notifier = new TelegramPaymentNotifier(
    { token: "123456:abc", chatId: "-100123" },
    (async () =>
      new Response(JSON.stringify({ ok: false }), {
        status: 400,
      })) as typeof fetch,
  );

  await assert.rejects(
    notifier.send({
      reservationId:
        "2dcfb314-2b72-45cc-a2ba-291293f92138",
      reservationTier: "performance",
      paymentStage: "initial",
      verification: verifiedResult(),
    }),
    TelegramNotificationError,
  );
});
