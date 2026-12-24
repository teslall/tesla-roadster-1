import {
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

export function createRecoveryToken() {
  return randomBytes(32).toString("base64url");
}

export function hashRecoveryToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function recoveryTokenMatches(
  token: string,
  hash: string,
) {
  const candidate = Buffer.from(
    hashRecoveryToken(token),
    "hex",
  );
  const stored = Buffer.from(hash, "hex");

  return (
    candidate.length === stored.length &&
    timingSafeEqual(candidate, stored)
  );
}

export function isRecoveryToken(value: string) {
  return /^[A-Za-z0-9_-]{43}$/.test(value);
}
