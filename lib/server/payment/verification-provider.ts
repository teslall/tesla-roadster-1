import {
  getHeliusApiConfig,
  getSolanaMainnetGenesisHash,
  SOLANA_RECEIVING_WALLET,
  SOLANA_REQUIRED_FINALITY,
  SOLANA_USDT_MINT,
} from "@/lib/server/payment/config";
import type {
  PaymentVerificationRequest,
  PaymentVerificationResult,
} from "@/lib/server/payment/types";

type FetchImplementation = typeof fetch;

type JsonRpcResponse<T> = {
  result?: T;
  error?: {
    code?: number;
    message?: string;
  };
};

type SignatureStatus = {
  err: unknown | null;
  confirmationStatus?: string;
};

type TokenBalance = {
  accountIndex: number;
  mint: string;
  owner?: string;
  uiTokenAmount: {
    amount: string;
  };
};

type TransactionResult = {
  slot?: number;
  blockTime?: number | null;
  transaction?: {
    signatures?: string[];
  };
  meta?: {
    err: unknown | null;
    preTokenBalances?: TokenBalance[];
    postTokenBalances?: TokenBalance[];
  };
};

export class PaymentProviderError extends Error {
  constructor(
    message: string,
    readonly code:
      | "configuration_error"
      | "rate_limited"
      | "provider_unavailable",
  ) {
    super(message);
  }
}

export interface PaymentVerificationProvider {
  readonly isConfigured: boolean;
  verify(
    input: PaymentVerificationRequest,
  ): Promise<PaymentVerificationResult>;
}

export class HeliusPaymentVerificationProvider
  implements PaymentVerificationProvider
{
  private readonly apiKey: string | null;
  private readonly rpcUrl: string | null;

  constructor(
    apiKey: string | null,
    private readonly fetchImplementation: FetchImplementation = fetch,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.apiKey = apiKey?.trim() || null;
    this.rpcUrl = this.apiKey
      ? `https://mainnet.helius-rpc.com/?api-key=${encodeURIComponent(this.apiKey)}`
      : null;
  }

  get isConfigured() {
    return this.apiKey !== null;
  }

  async verify(
    input: PaymentVerificationRequest,
  ): Promise<PaymentVerificationResult> {
    if (!this.rpcUrl) {
      throw new PaymentProviderError(
        "Helius API key is not configured.",
        "configuration_error",
      );
    }

    const genesisHash = await this.rpc<string>(
      "getGenesisHash",
      [],
    );

    if (
      typeof genesisHash !== "string" ||
      genesisHash !== getSolanaMainnetGenesisHash()
    ) {
      throw new PaymentProviderError(
        "The configured Helius endpoint is not Solana Mainnet.",
        "configuration_error",
      );
    }

    const signatureStatuses = await this.rpc<{
      value: Array<SignatureStatus | null>;
    }>("getSignatureStatuses", [
      [input.transactionSignature],
      { searchTransactionHistory: true },
    ]);

    if (!Array.isArray(signatureStatuses.value)) {
      throw new PaymentProviderError(
        "Helius returned an invalid signature status response.",
        "provider_unavailable",
      );
    }

    const status = signatureStatuses.value[0];

    if (!status) {
      return { status: "pending", reason: "transaction_pending" };
    }

    if (
      !("err" in status) ||
      typeof status.confirmationStatus !== "string"
    ) {
      throw new PaymentProviderError(
        "Helius returned an invalid signature status.",
        "provider_unavailable",
      );
    }

    if (status.err !== null) {
      return { status: "failed", reason: "transaction_failed" };
    }

    if (status.confirmationStatus !== SOLANA_REQUIRED_FINALITY) {
      return { status: "pending", reason: "transaction_pending" };
    }

    const transaction = await this.rpc<TransactionResult | null>(
      "getTransaction",
      [
        input.transactionSignature,
        {
          encoding: "jsonParsed",
          commitment: SOLANA_REQUIRED_FINALITY,
          maxSupportedTransactionVersion: 1,
        },
      ],
    );

    if (!transaction) {
      return {
        status: "failed",
        reason: "transaction_not_found",
      };
    }

    if (
      !transaction.transaction?.signatures?.includes(
        input.transactionSignature,
      )
    ) {
      return {
        status: "failed",
        reason: "invalid_transaction_data",
      };
    }

    if (
      !transaction.meta ||
      !("err" in transaction.meta)
    ) {
      return {
        status: "failed",
        reason: "invalid_transaction_data",
      };
    }

    if (transaction.meta.err !== null) {
      return { status: "failed", reason: "transaction_failed" };
    }

    const usdtTransfer = this.getUsdtTransferAmount(transaction.meta);

    if (usdtTransfer === "invalid") {
      return {
        status: "failed",
        reason: "invalid_transaction_data",
      };
    }

    if (usdtTransfer === "unsupported") {
      return { status: "failed", reason: "unsupported_token" };
    }

    if (usdtTransfer === "wrong_wallet") {
      return {
        status: "failed",
        reason: "wrong_receiving_wallet",
      };
    }

    const expectedRawAmount =
      BigInt(input.expectedAmount) * BigInt(1_000_000);

    if (usdtTransfer.receivedAmount !== expectedRawAmount) {
      return { status: "failed", reason: "incorrect_amount" };
    }

    return {
      status: "verified",
      verifiedAmount: input.expectedAmount,
      verifiedAt: this.now().toISOString(),
      network: "solana-mainnet",
      mint: SOLANA_USDT_MINT,
      receivingWallet: SOLANA_RECEIVING_WALLET,
      senderWallet: usdtTransfer.senderWallet,
      transactionSignature: input.transactionSignature,
      slot:
        typeof transaction.slot === "number"
          ? transaction.slot
          : 0,
      blockTime:
        typeof transaction.blockTime === "number"
          ? transaction.blockTime
          : null,
    };
  }

  private getUsdtTransferAmount(
    meta: NonNullable<TransactionResult["meta"]>,
  ):
    | {
        receivedAmount: bigint;
        senderWallet: string;
      }
    | "unsupported"
    | "wrong_wallet"
    | "invalid" {
    if (!Array.isArray(meta.postTokenBalances)) {
      return "invalid";
    }

    const postBalances = meta.postTokenBalances;
    if (
      !postBalances.every(
        (balance) =>
          balance &&
          typeof balance === "object" &&
          typeof balance.accountIndex === "number" &&
          typeof balance.mint === "string" &&
          typeof balance.uiTokenAmount?.amount === "string",
      )
    ) {
      return "invalid";
    }

    const usdtPostBalances = postBalances.filter(
      (balance) => balance.mint === SOLANA_USDT_MINT,
    );

    if (usdtPostBalances.length === 0) {
      return "unsupported";
    }

    const receivingPostBalances = usdtPostBalances.filter(
      (balance) => balance.owner === SOLANA_RECEIVING_WALLET,
    );

    if (receivingPostBalances.length === 0) {
      return "wrong_wallet";
    }

    const preTokenBalances = meta.preTokenBalances ?? [];
    if (
      !preTokenBalances.every(
        (balance) =>
          balance &&
          typeof balance === "object" &&
          typeof balance.accountIndex === "number" &&
          typeof balance.mint === "string" &&
          typeof balance.uiTokenAmount?.amount === "string",
      )
    ) {
      return "invalid";
    }

    const preBalances = new Map(
      preTokenBalances
        .filter((balance) => balance.mint === SOLANA_USDT_MINT)
        .map((balance) => [balance.accountIndex, balance]),
    );

    let receivedAmount = BigInt(0);

    for (const postBalance of receivingPostBalances) {
      const preBalance = preBalances.get(postBalance.accountIndex);
      const preAmount = this.parseRawAmount(
        preBalance?.uiTokenAmount.amount ?? "0",
      );
      const postAmount = this.parseRawAmount(
        postBalance.uiTokenAmount.amount,
      );

      if (preAmount === null || postAmount === null) {
        return "invalid";
      }

      const delta = postAmount - preAmount;

      if (delta > BigInt(0)) {
        receivedAmount += delta;
      }
    }

    const senderWallets = new Set<string>();

    for (const preBalance of preTokenBalances) {
      if (preBalance.mint !== SOLANA_USDT_MINT) continue;

      const postBalance = postBalances.find(
        (balance) =>
          balance.accountIndex === preBalance.accountIndex,
      );

      const preAmount = this.parseRawAmount(
        preBalance.uiTokenAmount.amount,
      );
      const postAmount = this.parseRawAmount(
        postBalance?.uiTokenAmount.amount ?? "0",
      );

      if (preAmount === null || postAmount === null) {
        return "invalid";
      }

      if (
        preAmount > postAmount &&
        typeof preBalance.owner === "string" &&
        preBalance.owner.length > 0
      ) {
        senderWallets.add(preBalance.owner);
      }
    }

    if (senderWallets.size !== 1) {
      return "invalid";
    }

    return {
      receivedAmount,
      senderWallet: [...senderWallets][0],
    };
  }

  private parseRawAmount(value: string) {
    if (typeof value !== "string" || !/^\d+$/.test(value)) {
      return null;
    }
    return BigInt(value);
  }

  private async rpc<T>(
    method: string,
    params: unknown[],
  ): Promise<T> {
    if (!this.rpcUrl) {
      throw new PaymentProviderError(
        "Helius API key is not configured.",
        "configuration_error",
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);

    let response: Response;

    try {
      response = await this.fetchImplementation(this.rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "payment-verification",
          method,
          params,
        }),
        signal: controller.signal,
      });
    } catch {
      throw new PaymentProviderError(
        "Helius could not be reached.",
        "provider_unavailable",
      );
    } finally {
      clearTimeout(timeout);
    }

    if (response.status === 429) {
      throw new PaymentProviderError(
        "Helius rate limit exceeded.",
        "rate_limited",
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw new PaymentProviderError(
        "Helius authentication failed.",
        "configuration_error",
      );
    }

    if (!response.ok) {
      throw new PaymentProviderError(
        "Helius returned an unavailable response.",
        "provider_unavailable",
      );
    }

    let payload: JsonRpcResponse<T>;

    try {
      payload = (await response.json()) as JsonRpcResponse<T>;
    } catch {
      throw new PaymentProviderError(
        "Helius returned an invalid response.",
        "provider_unavailable",
      );
    }

    if (payload.error || payload.result === undefined) {
      throw new PaymentProviderError(
        "Helius returned a JSON-RPC error.",
        "provider_unavailable",
      );
    }

    return payload.result;
  }
}

export class UnconfiguredPaymentVerificationProvider
  implements PaymentVerificationProvider
{
  readonly isConfigured = false;

  async verify(): Promise<PaymentVerificationResult> {
    throw new Error("Solana payment verification is not configured.");
  }
}

export function getHeliusPaymentVerificationProvider() {
  const config = getHeliusApiConfig();
  return new HeliusPaymentVerificationProvider(config?.apiKey ?? null);
}
