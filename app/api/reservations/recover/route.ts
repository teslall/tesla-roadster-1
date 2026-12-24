import {
  getReservationService,
  ReservationAccessError,
} from "@/lib/server/payment/reservation-service";
import type {
  RecoverReservationInput,
} from "@/lib/server/payment/types";
import {
  getClientIdentifier,
  getPaymentRateLimiter,
} from "@/lib/server/payment/rate-limit";

function isRecoverReservationInput(
  value: unknown,
): value is RecoverReservationInput {
  if (!value || typeof value !== "object") return false;

  const input = value as Partial<RecoverReservationInput>;
  return (
    typeof input.reservationId === "string" &&
    typeof input.recoveryToken === "string"
  );
}

export async function POST(request: Request) {
  const contentLength = Number(
    request.headers.get("content-length") ?? 0,
  );

  if (contentLength > 4096) {
    return Response.json(
      { error: "Recovery payload is too large." },
      { status: 413 },
    );
  }

  const rateLimiter = getPaymentRateLimiter();
  const clientIdentifier = getClientIdentifier(request);

  if (!rateLimiter.consume(`recover:${clientIdentifier}`)) {
    return Response.json(
      { error: "Too many recovery requests. Try again later." },
      { status: 429 },
    );
  }

  let body: unknown;

  try {
    const rawBody = await request.text();

    if (rawBody.length > 4096) {
      return Response.json(
        { error: "Recovery payload is too large." },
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

  if (!isRecoverReservationInput(body)) {
    return Response.json(
      { error: "Invalid reservation recovery request." },
      { status: 400 },
    );
  }

  try {
    const record =
      await getReservationService().recover(body);

    return Response.json({ record });
  } catch (error) {
    if (error instanceof ReservationAccessError) {
      return Response.json(
        { error: error.message },
        { status: 401 },
      );
    }

    console.error(
      "Unexpected reservation recovery error.",
      error,
    );
    return Response.json(
      { error: "Reservation could not be recovered." },
      { status: 500 },
    );
  }
}
