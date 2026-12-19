import {
  DuplicatePaymentError,
  getPaymentVerificationService,
  PaymentConflictError,
  PaymentConfigurationError,
  PaymentValidationError,
  PaymentVerificationError,
} from "@/lib/server/payment/service";
import {
  PaymentRepositoryError,
} from "@/lib/server/payment/repository";
import {
  PaymentProviderError,
} from "@/lib/server/payment/verification-provider";
import type { PaymentSubmissionInput } from "@/lib/server/payment/types";

function isPaymentSubmissionInput(
  value: unknown,
): value is PaymentSubmissionInput {
  if (!value || typeof value !== "object") return false;

  const input = value as Partial<PaymentSubmissionInput>;

  return (
    typeof input.reservationId === "string" &&
    typeof input.transactionSignature === "string" &&
    typeof input.expectedAmount === "number" &&
    (input.paymentStage === "initial" ||
      input.paymentStage === "remaining")
  );
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);

  if (contentLength > 4096) {
    return Response.json(
      { error: "Payment submission payload is too large." },
      { status: 413 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "A valid JSON request body is required." },
      { status: 400 },
    );
  }

  if (!isPaymentSubmissionInput(body)) {
    return Response.json(
      { error: "Invalid payment submission." },
      { status: 400 },
    );
  }

  try {
    const result = await getPaymentVerificationService().submit(body);

    return Response.json(result, { status: 202 });
  } catch (error) {
    if (error instanceof PaymentValidationError) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    if (error instanceof DuplicatePaymentError) {
      return Response.json({ error: error.message }, { status: 409 });
    }

    if (error instanceof PaymentConflictError) {
      return Response.json({ error: error.message }, { status: 409 });
    }

    if (error instanceof PaymentConfigurationError) {
      return Response.json(
        {
          error:
            "Payment verification is not configured yet.",
        },
        { status: 503 },
      );
    }

    if (error instanceof PaymentVerificationError) {
      return Response.json(
        { error: error.message, reason: error.reason },
        { status: 422 },
      );
    }

    if (error instanceof PaymentProviderError) {
      if (error.code === "rate_limited") {
        return Response.json(
          { error: "Helius rate limit exceeded. Try again later." },
          { status: 429 },
        );
      }

      if (error instanceof PaymentRepositoryError) {
        return Response.json(
          { error: "Payment storage is unavailable." },
          { status: 502 },
        );
      }

      if (error.code === "configuration_error") {
        return Response.json(
          { error: "Payment verification provider is not configured." },
          { status: 503 },
        );
      }

      return Response.json(
        { error: "Payment verification provider is unavailable." },
        { status: 502 },
      );
    }

    console.error("Unexpected payment submission error.", error);
    return Response.json(
      { error: "Payment submission could not be processed." },
      { status: 500 },
    );
  }
}
