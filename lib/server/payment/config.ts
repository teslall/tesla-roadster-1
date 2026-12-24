import {
  PAYMENT_WALLET,
  ROADSTER_CONFIGS,
  USDT_MINT,
} from "@/lib/content";
import type {
  PaymentStage,
  ReservationTier,
} from "@/lib/server/payment/types";

export const SOLANA_RECEIVING_WALLET = PAYMENT_WALLET;
export const SOLANA_USDT_MINT = USDT_MINT;
export const SOLANA_REQUIRED_FINALITY = "finalized" as const;

export function getHeliusApiConfig() {
  const apiKey = process.env.HELIUS_API_KEY?.trim();
  return apiKey ? { apiKey } : null;
}

export function getTelegramConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();

  if (
    !token ||
    !chatId ||
    !/^\d+:[A-Za-z0-9_-]+$/.test(token) ||
    !/^[-]?\d+$/.test(chatId)
  ) {
    return null;
  }

  return { token, chatId };
}

export function getSolanaMainnetGenesisHash() {
  return "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";
}

export function getExpectedPaymentAmount(
  reservationTier: ReservationTier,
  paymentStage: PaymentStage,
) {
  const configuration = ROADSTER_CONFIGS.find(
    (item) => item.key === reservationTier,
  );

  if (!configuration?.reservation) return null;

  return paymentStage === "initial"
    ? configuration.reservation.initial
    : configuration.reservation.remaining;
}
