import {
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

const TOKEN_BYTES = 32;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function generateOrderAccessToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

export function hashOrderAccessToken(token: unknown): string {
  if (
    typeof token !== "string" ||
    !TOKEN_PATTERN.test(token)
  ) {
    throw new Error("Invalid order access token.");
  }

  return createHash("sha256")
    .update(token, "utf8")
    .digest("hex");
}

export function verifyOrderAccessToken(
  token: unknown,
  storedHash: unknown
): boolean {
  if (
    typeof storedHash !== "string" ||
    !/^[a-f0-9]{64}$/.test(storedHash)
  ) {
    return false;
  }

  try {
    const received = Buffer.from(hashOrderAccessToken(token), "hex");
    const expected = Buffer.from(storedHash, "hex");

    return timingSafeEqual(received, expected);
  } catch {
    return false;
  }
}
