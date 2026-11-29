import { createHmac, timingSafeEqual } from "node:crypto";

type SignatureHeaders = {
  timestamp?: string;
  signature?: string;
  signatureV2?: string;
};

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * Verify a Bachs webhook.
 *
 * Prefer X-Bachs-Signature-V2: `t={timestamp},v1={signature}`. During secret
 * rotation it carries more than one `v1=`, so any match is accepted. The older
 * X-Bachs-Timestamp + X-Bachs-Signature pair is still supported.
 *
 * Always pass the raw request body. Re-serialising JSON changes the bytes and
 * breaks the HMAC.
 */
export function verifyBachsSignature(
  rawBody: Buffer,
  headers: SignatureHeaders,
  secret: string,
  toleranceSeconds = 300
): boolean {
  if (!secret) return false;

  const v2 = headers.signatureV2?.trim();
  if (v2) {
    const parts = v2.split(",").map((part) => part.trim());
    const timestampPart = parts.find((part) => part.startsWith("t="));
    if (!timestampPart) return false;

    const timestamp = Number(timestampPart.slice(2));
    if (!Number.isFinite(timestamp)) return false;
    if (Math.abs(Date.now() / 1000 - timestamp) > toleranceSeconds) {
      return false;
    }

    const expected = createHmac("sha256", secret)
      .update(`${timestamp}.`)
      .update(rawBody)
      .digest("hex");

    const signatures = parts
      .filter((part) => part.startsWith("v1="))
      .map((part) => part.slice(3));

    return signatures.some((signature) => safeEqual(expected, signature));
  }

  if (!headers.timestamp || !headers.signature) return false;

  const timestamp = Number(headers.timestamp);
  if (!Number.isFinite(timestamp)) return false;
  if (Math.abs(Date.now() / 1000 - timestamp) > toleranceSeconds) {
    return false;
  }

  const expected = createHmac("sha256", secret)
    .update(`${headers.timestamp}.`)
    .update(rawBody)
    .digest("hex");

  return safeEqual(expected, headers.signature);
}
