import {
  getReservationService,
  ReservationStorageError,
  ReservationValidationError,
} from "@/lib/server/payment/reservation-service";
import type {
  CreateReservationInput,
} from "@/lib/server/payment/types";
import {
  getClientIdentifier,
  getPaymentRateLimiter,
} from "@/lib/server/payment/rate-limit";

function isCreateReservationInput(
  value: unknown,
): value is CreateReservationInput {
  if (!value || typeof value !== "object") return false;

  const input = value as Partial<CreateReservationInput>;
  return (
    input.tier === "performance" ||
    input.tier === "thrust" ||
    input.tier === "rocket"
  );
}

export async function POST(request: Request) {
  const contentLength = Number(
    request.headers.get("content-length") ?? 0,
  );

  if (contentLength > 4096) {
    return Response.json(
      { error: "Reservation payload is too large." },
      { status: 413 },
    );
  }

  const rateLimiter = getPaymentRateLimiter();
  const clientIdentifier = getClientIdentifier(request);

  if (!rateLimiter.consume(`create:${clientIdentifier}`)) {
    return Response.json(
      { error: "Too many reservation requests. Try again later." },
      { status: 429 },
    );
  }

  let body: unknown;

  try {
    const rawBody = await request.text();

    if (rawBody.length > 4096) {
      return Response.json(
        { error: "Reservation payload is too large." },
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

  if (!isCreateReservationInput(body)) {
    return Response.json(
      { error: "Invalid reservation request." },
      { status: 400 },
    );
  }

  try {
    const result =
      await getReservationService().create(body);

    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof ReservationValidationError) {
      return Response.json(
        { error: error.message },
        { status: 400 },
      );
    }

    if (error instanceof ReservationStorageError) {
      return Response.json(
        { error: "Reservation storage is unavailable." },
        { status: 502 },
      );
    }

    console.error(
      "Unexpected reservation creation error.",
      error,
    );
    return Response.json(
      { error: "Reservation could not be created." },
      { status: 500 },
    );
  }
}
