import {
  getPaymentVerificationService,
  PaymentNotificationError,
  PaymentValidationError,
} from "@/lib/server/payment/service";
import {
  ReservationAccessError,
} from "@/lib/server/payment/reservation-service";
import {
  getClientIdentifier,
  getPaymentRateLimiter,
} from "@/lib/server/payment/rate-limit";

function isNotificationInput(
  value: unknown,
): value is {
  reservationId: string;
  recoveryToken: string;
  transactionSignature: string;
} {
  if (!value || typeof value !== "object") return false;

  const input = value as {
    reservationId?: unknown;
    recoveryToken?: unknown;
    transactionSignature?: unknown;
  };

  return (
    typeof input.reservationId === "string" &&
    typeof input.recoveryToken === "string" &&
    typeof input.transactionSignature === "string"
  );
}

export async function POST(request: Request) {
  const contentLength = Number(
    request.headers.get("content-length") ?? 0,
  );

  if (contentLength > 4096) {
    return Response.json(
      { error: "Notification payload is too large." },
      { status: 413 },
    );
  }

  const rateLimiter = getPaymentRateLimiter();
  const clientIdentifier = getClientIdentifier(request);

  if (!rateLimiter.consume(`notify:${clientIdentifier}`)) {
    return Response.json(
      { error: "Too many notification requests. Try again later." },
      { status: 429 },
    );
  }

  let body: unknown;

  try {
    const rawBody = await request.text();

    if (rawBody.length > 4096) {
      return Response.json(
        { error: "Notification payload is too large." },
        { status: 413 },
      );
    }

    body = JSON.parse(rawBody);
  } catch {
    return Response.json(
      { error: "A valid JSON request body is required." },
      { status: 400 },
    );
  }

  if (!isNotificationInput(body)) {
    return Response.json(
      { error: "Invalid notification request." },
      { status: 400 },
    );
  }

  try {
    const result =
      await getPaymentVerificationService().retryNotification(
        {
          reservationId: body.reservationId,
          recoveryToken: body.recoveryToken,
          transactionSignature:
            body.transactionSignature.trim(),
        },
      );

    return Response.json(result);
  } catch (error) {
    if (error instanceof PaymentValidationError) {
      return Response.json(
        { error: error.message },
        { status: 400 },
      );
    }

    if (error instanceof ReservationAccessError) {
      return Response.json(
        { error: "The reservation credentials are invalid." },
        { status: 401 },
      );
    }

    if (error instanceof PaymentNotificationError) {
      return Response.json(
        { error: error.message },
        { status: 502 },
      );
    }

    console.error(
      "Unexpected payment notification error.",
      error,
    );
    return Response.json(
      { error: "Notification retry could not be processed." },
      { status: 500 },
    );
  }
}
