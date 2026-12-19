import {
  PAYMENT_WALLET,
  ROADSTER_CONFIGS,
  USDT_MINT,
} from "@/lib/content";
import type { PaymentStage } from "@/lib/server/payment/types";

export const SOLANA_RECEIVING_WALLET = PAYMENT_WALLET;
export const SOLANA_USDT_MINT = USDT_MINT;
export const SOLANA_REQUIRED_FINALITY = "finalized" as const;

export function getHeliusApiConfig() {
  const apiKey = process.env.HELIUS_API_KEY?.trim();
  return apiKey ? { apiKey } : null;
}

export function getPaymentStoreConfig() {
  const url = process.env.PAYMENT_STORE_URL?.trim();
  const token = process.env.PAYMENT_STORE_TOKEN?.trim();

  if (!url || !token) return null;

  try {
    const parsedUrl = new URL(url);
    const isLocalHttp =
      parsedUrl.protocol === "http:" &&
      (parsedUrl.hostname === "localhost" ||
        parsedUrl.hostname === "127.0.0.1");

    if (parsedUrl.protocol !== "https:" && !isLocalHttp) {
      return null;
    }

    return { url: parsedUrl.toString(), token };
  } catch {
    return null;
  }
}

export function getSolanaMainnetGenesisHash() {
  return "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";
}

export function isExpectedPaymentAmount(
  paymentStage: PaymentStage,
  expectedAmount: number,
) {
  const validAmounts = ROADSTER_CONFIGS.flatMap((configuration) => {
    if (!configuration.reservation) return [];

    return paymentStage === "initial"
      ? [configuration.reservation.initial]
      : [configuration.reservation.remaining];
  });

  return validAmounts.includes(expectedAmount);
}
