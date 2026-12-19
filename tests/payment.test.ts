import assert from "node:assert/strict";
import test from "node:test";
import {
  getSolanaMainnetGenesisHash,
  SOLANA_RECEIVING_WALLET,
  SOLANA_USDT_MINT,
} from "@/lib/server/payment/config";
import {
  DuplicatePaymentError,
  PaymentVerificationService,
  PaymentVerificationError,
} from "@/lib/server/payment/service";
import type {
  PaymentClaimResult,
  PaymentSubmissionInput,
  PaymentVerificationResult,
} from "@/lib/server/payment/types";
import {
  HeliusPaymentVerificationProvider,
  PaymentProviderError,
} from "@/lib/server/payment/verification-provider";

const signature =
  "5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW";

const input: PaymentSubmissionInput = {
  reservationId:
    "2dcfb314-2b72-45cc-a2ba-291293f92138",
  transactionSignature: signature,
  expectedAmount: 5_000,
  paymentStage: "initial",
};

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
  return (async (_url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as {
      method: string;
    };

    if (body.method === "getGenesisHash") {
      return jsonResponse(
        overrides.genesisHash ?? getSolanaMainnetGenesisHash(),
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
              transaction: { signatures: [signature] },
              meta: {
                err: null,
                preTokenBalances: [],
                postTokenBalances: [
                  {
                    accountIndex: 1,
                    mint: SOLANA_USDT_MINT,
                    owner: SOLANA_RECEIVING_WALLET,
                    uiTokenAmount: { amount: "5000000000" },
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

test("verifies a finalized USDT transfer to the receiving wallet", async () => {
  const result = await createProvider(createFetch()).verify(input);

  assert.deepEqual(result, {
    status: "verified",
    verifiedAmount: 5_000,
    verifiedAt: "2026-01-01T00:00:00.000Z",
    network: "solana-mainnet",
    mint: SOLANA_USDT_MINT,
    receivingWallet: SOLANA_RECEIVING_WALLET,
    transactionSignature: signature,
  });
});

test("verifies the remaining 45,000 USDT payment", async () => {
  const fetchImplementation = createFetch({
    transaction: {
      transaction: { signatures: [signature] },
      meta: {
        err: null,
        postTokenBalances: [
          {
            accountIndex: 1,
            mint: SOLANA_USDT_MINT,
            owner: SOLANA_RECEIVING_WALLET,
            uiTokenAmount: { amount: "45000000000" },
          },
        ],
      },
    },
  });

  const result = await createProvider(fetchImplementation).verify({
    ...input,
    expectedAmount: 45_000,
    paymentStage: "remaining",
  });

  assert.equal(result.status, "verified");
  if (result.status === "verified") {
    assert.equal(result.verifiedAmount, 45_000);
  }
});

test("rejects unsupported token mints", async () => {
  const fetchImplementation = createFetch({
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
  });

  assert.deepEqual(
    await createProvider(fetchImplementation).verify(input),
    {
      status: "failed",
      reason: "unsupported_token",
    },
  );
});

test("rejects USDT sent to another wallet", async () => {
  const fetchImplementation = createFetch({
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
  });

  assert.deepEqual(
    await createProvider(fetchImplementation).verify(input),
    {
      status: "failed",
      reason: "wrong_receiving_wallet",
    },
  );
});

test("rejects an incorrect USDT amount", async () => {
  const fetchImplementation = createFetch({
    transaction: {
      transaction: { signatures: [signature] },
      meta: {
        err: null,
        postTokenBalances: [
          {
            accountIndex: 1,
            mint: SOLANA_USDT_MINT,
            owner: SOLANA_RECEIVING_WALLET,
            uiTokenAmount: { amount: "4999999999" },
          },
        ],
      },
    },
  });

  assert.deepEqual(
    await createProvider(fetchImplementation).verify(input),
    {
      status: "failed",
      reason: "incorrect_amount",
    },
  );
});

test("returns pending for a transaction without finalized status", async () => {
  const fetchImplementation = createFetch({
    status: {
      err: null,
      confirmationStatus: "confirmed",
    },
  });

  assert.deepEqual(
    await createProvider(fetchImplementation).verify(input),
    {
      status: "pending",
      reason: "transaction_pending",
    },
  );
});

test("returns failed for a transaction with execution errors", async () => {
  const fetchImplementation = createFetch({
    status: {
      err: { InstructionError: [0, "Custom"] },
      confirmationStatus: "finalized",
    },
  });

  assert.deepEqual(
    await createProvider(fetchImplementation).verify(input),
    {
      status: "failed",
      reason: "transaction_failed",
    },
  );
});

test("reports a missing transaction as not found", async () => {
  const fetchImplementation = createFetch({
    transaction: null,
  });

  assert.deepEqual(
    await createProvider(fetchImplementation).verify(input),
    {
      status: "failed",
      reason: "transaction_not_found",
    },
  );
});

test("rejects a Helius endpoint that is not Solana Mainnet", async () => {
  const fetchImplementation = createFetch({
    genesisHash: "devnet-genesis",
  });

  await assert.rejects(
    createProvider(fetchImplementation).verify(input),
    (error) =>
      error instanceof PaymentProviderError &&
      error.code === "configuration_error",
  );
});

test("reports Helius rate limits", async () => {
  const fetchImplementation = (async () =>
    new Response("", { status: 429 })) as typeof fetch;

  await assert.rejects(
    createProvider(fetchImplementation).verify(input),
    (error) =>
      error instanceof PaymentProviderError &&
      error.code === "rate_limited",
  );
});

test("starts the 10-day countdown only after verified initial payment", async () => {
  let saved: PaymentVerificationResult | null = null;
  const repository = {
    isConfigured: true,
    claimTransaction: async (): Promise<PaymentClaimResult> => ({
      status: "claimed",
    }),
    saveVerificationResult: async (
      _input: PaymentSubmissionInput,
      result: PaymentVerificationResult,
    ) => {
      saved = result;
    },
  };
  const provider = {
    isConfigured: true,
    verify: async (): Promise<PaymentVerificationResult> => ({
      status: "verified",
      verifiedAmount: 5_000,
      verifiedAt: "2026-01-01T00:00:00.000Z",
      network: "solana-mainnet",
      mint: SOLANA_USDT_MINT,
      receivingWallet: SOLANA_RECEIVING_WALLET,
      transactionSignature: signature,
    }),
  };

  const result = await new PaymentVerificationService(
    repository,
    provider,
  ).submit(input);

  assert.equal(
    (saved as PaymentVerificationResult | null)?.status,
    "verified",
  );
  assert.equal(result.status, "payment_verified");
  assert.equal(result.reservationStatus, "awaiting_remaining_balance");
  assert.equal(
    result.deadlineTimestamp,
    "2026-01-11T00:00:00.000Z",
  );
});

test("marks the remaining payment fully paid only after verification", async () => {
  const repository = {
    isConfigured: true,
    claimTransaction: async (): Promise<PaymentClaimResult> => ({
      status: "claimed",
    }),
    saveVerificationResult: async () => {},
  };
  const provider = {
    isConfigured: true,
    verify: async (): Promise<PaymentVerificationResult> => ({
      status: "verified",
      verifiedAmount: 45_000,
      verifiedAt: "2026-01-01T00:00:00.000Z",
      network: "solana-mainnet",
      mint: SOLANA_USDT_MINT,
      receivingWallet: SOLANA_RECEIVING_WALLET,
      transactionSignature: signature,
    }),
  };

  const result = await new PaymentVerificationService(
    repository,
    provider,
  ).submit({
    ...input,
    expectedAmount: 45_000,
    paymentStage: "remaining",
  });

  assert.equal(result.status, "payment_verified");
  assert.equal(result.reservationStatus, "fully_paid");
  assert.equal(result.deadlineTimestamp, undefined);
});

test("prevents a transaction from being credited twice", async () => {
  const repository = {
    isConfigured: true,
    claimTransaction: async (): Promise<PaymentClaimResult> => ({
      status: "duplicate",
    }),
    saveVerificationResult: async () => {},
  };
  const provider = {
    isConfigured: true,
    verify: async (): Promise<PaymentVerificationResult> => {
      throw new Error("Provider should not be called");
    },
  };

  await assert.rejects(
    new PaymentVerificationService(repository, provider).submit(input),
    DuplicatePaymentError,
  );
});

test("saves pending results without marking the payment verified", async () => {
  let saved: PaymentVerificationResult | null = null;
  const repository = {
    isConfigured: true,
    claimTransaction: async (): Promise<PaymentClaimResult> => ({
      status: "claimed",
    }),
    saveVerificationResult: async (
      _input: PaymentSubmissionInput,
      result: PaymentVerificationResult,
    ) => {
      saved = result;
    },
  };
  const provider = {
    isConfigured: true,
    verify: async (): Promise<PaymentVerificationResult> => ({
      status: "pending",
      reason: "transaction_pending",
    }),
  };

  const result = await new PaymentVerificationService(
    repository,
    provider,
  ).submit(input);

  assert.equal(
    (saved as PaymentVerificationResult | null)?.status,
    "pending",
  );
  assert.equal(result.status, "payment_pending");
  assert.equal(result.reservationStatus, "awaiting_initial_payment");
});

test("saves failed results and does not return a verified payment", async () => {
  let saved: PaymentVerificationResult | null = null;
  const repository = {
    isConfigured: true,
    claimTransaction: async (): Promise<PaymentClaimResult> => ({
      status: "claimed",
    }),
    saveVerificationResult: async (
      _input: PaymentSubmissionInput,
      result: PaymentVerificationResult,
    ) => {
      saved = result;
    },
  };
  const provider = {
    isConfigured: true,
    verify: async (): Promise<PaymentVerificationResult> => ({
      status: "failed",
      reason: "incorrect_amount",
    }),
  };

  await assert.rejects(
    new PaymentVerificationService(repository, provider).submit(input),
    PaymentVerificationError,
  );
  assert.equal(
    (saved as PaymentVerificationResult | null)?.status,
    "failed",
  );
});
