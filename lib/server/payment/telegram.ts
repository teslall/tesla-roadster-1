import {
  getTelegramConfig,
} from "@/lib/server/payment/config";
import type {
  PaymentNotificationInput,
} from "@/lib/server/payment/types";

type FetchImplementation = typeof fetch;

export class TelegramNotificationError extends Error {}

export interface PaymentNotifier {
  readonly isConfigured: boolean;
  send(input: PaymentNotificationInput): Promise<void>;
}

export class TelegramPaymentNotifier
  implements PaymentNotifier
{
  private readonly token: string | null;
  private readonly chatId: string | null;

  constructor(
    config: { token: string; chatId: string } | null,
    private readonly fetchImplementation: FetchImplementation = fetch,
  ) {
    this.token = config?.token ?? null;
    this.chatId = config?.chatId ?? null;
  }

  get isConfigured() {
    return this.token !== null && this.chatId !== null;
  }

  async send(input: PaymentNotificationInput): Promise<void> {
    if (!this.token || !this.chatId) {
      throw new TelegramNotificationError(
        "Telegram notification is not configured.",
      );
    }

    const verification = input.verification;
    const tierName =
      input.reservationTier === "performance"
        ? "Performance"
        : "Thrust";
    const paymentType =
      input.paymentStage === "initial"
        ? "Initial payment"
        : "Remaining balance";
    const explorerLink =
      `https://explorer.solana.com/tx/${verification.transactionSignature}?cluster=mainnet-beta`;
    const text = [
      "New payment received.",
      `Reservation reference: ${input.reservationId}`,
      `Reservation tier: ${tierName}`,
      `Payment type: ${paymentType}`,
      `Amount received: ${verification.verifiedAmount} USDT`,
      `Sender wallet: ${verification.senderWallet}`,
      `Receiving wallet: ${verification.receivingWallet}`,
      "Network: Solana Mainnet",
      `Verification timestamp: ${verification.verifiedAt}`,
      `Transaction signature: ${verification.transactionSignature}`,
      `Solana Explorer: ${explorerLink}`,
    ].join("\n");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);

    let response: Response;

    try {
      response = await this.fetchImplementation(
        `https://api.telegram.org/bot${this.token}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: this.chatId,
            text,
            disable_web_page_preview: true,
          }),
          signal: controller.signal,
        },
      );
    } catch {
      throw new TelegramNotificationError(
        "Telegram notification could not be delivered.",
      );
    } finally {
      clearTimeout(timeout);
    }

    let payload: { ok?: boolean };

    try {
      payload = (await response.json()) as { ok?: boolean };
    } catch {
      throw new TelegramNotificationError(
        "Telegram returned an invalid response.",
      );
    }

    if (!response.ok || payload.ok !== true) {
      throw new TelegramNotificationError(
        "Telegram notification was rejected.",
      );
    }
  }
}

export function getTelegramPaymentNotifier() {
  return new TelegramPaymentNotifier(getTelegramConfig());
}
