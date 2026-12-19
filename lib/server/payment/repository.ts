import {
  getPaymentStoreConfig,
} from "@/lib/server/payment/config";
import type {
  PaymentClaimResult,
  PaymentSubmissionInput,
  PaymentVerificationResult,
} from "@/lib/server/payment/types";

export interface PaymentRepository {
  readonly isConfigured: boolean;
  claimTransaction(
    input: PaymentSubmissionInput,
  ): Promise<PaymentClaimResult>;
  saveVerificationResult(
    input: PaymentSubmissionInput,
    result: PaymentVerificationResult,
  ): Promise<void>;
}

export class PaymentRepositoryError extends Error {}

export class HttpPaymentRepository implements PaymentRepository {
  private readonly baseUrl: string | null;
  private readonly token: string | null;

  constructor(
    config: { url: string; token: string } | null,
    private readonly fetchImplementation: typeof fetch = fetch,
  ) {
    this.baseUrl = config?.url.replace(/\/+$/, "") ?? null;
    this.token = config?.token ?? null;
  }

  get isConfigured() {
    return this.baseUrl !== null && this.token !== null;
  }

  async claimTransaction(
    input: PaymentSubmissionInput,
  ): Promise<PaymentClaimResult> {
    const response = await this.request<PaymentClaimResult>(
      "/api/payment-transactions/claim",
      input,
    );

    if (
      response.status === "claimed" ||
      response.status === "duplicate" ||
      response.status === "conflict"
    ) {
      return response;
    }

    throw new PaymentRepositoryError(
      "Payment store returned an invalid claim response.",
    );
  }

  async saveVerificationResult(
    input: PaymentSubmissionInput,
    result: PaymentVerificationResult,
  ): Promise<void> {
    const response = await this.request<{ status: "saved" }>(
      "/api/payment-transactions/verification",
      {
        reservationId: input.reservationId,
        transactionSignature: input.transactionSignature,
        paymentStage: input.paymentStage,
        verification: result,
      },
    );

    if (response.status !== "saved") {
      throw new PaymentRepositoryError(
        "Payment store returned an invalid verification response.",
      );
    }
  }

  private async request<T>(
    path: string,
    body: unknown,
  ): Promise<T> {
    if (!this.baseUrl || !this.token) {
      throw new PaymentRepositoryError(
        "Payment store is not configured.",
      );
    }

    let response: Response;

    try {
      response = await this.fetchImplementation(
        `${this.baseUrl}${path}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        },
      );
    } catch {
      throw new PaymentRepositoryError(
        "Payment store could not be reached.",
      );
    }

    let payload: unknown;

    try {
      payload = await response.json();
    } catch {
      throw new PaymentRepositoryError(
        "Payment store returned an invalid response.",
      );
    }

    if (!response.ok) {
      throw new PaymentRepositoryError(
        "Payment store request failed.",
      );
    }

    if (!payload || typeof payload !== "object") {
      throw new PaymentRepositoryError(
        "Payment store returned an invalid response.",
      );
    }

    return payload as T;
  }
}

export class UnconfiguredPaymentRepository
  implements PaymentRepository
{
  readonly isConfigured = false;

  async claimTransaction(): Promise<PaymentClaimResult> {
    throw new Error("Payment storage is not configured.");
  }

  async saveVerificationResult(): Promise<void> {
    throw new Error("Payment storage is not configured.");
  }
}

export function getPaymentRepository() {
  return new HttpPaymentRepository(getPaymentStoreConfig());
}
