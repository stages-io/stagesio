import { adminDb } from "./firebase-admin";
import { FieldValue } from "firebase-admin/firestore";

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  message?: string;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: number;
  message?: string;
}

function getClientId(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const cfConnectingIp = request.headers.get("cf-connecting-ip");
  const ip =
    forwarded?.split(",")[0].trim() || realIp || cfConnectingIp || "unknown";
  return ip;
}

// Firestore-backed rate limiter — works correctly across serverless instances.
// Set a TTL policy on the `rateLimits` collection in the Firestore console
// using the `expiresAt` field to auto-delete expired documents.
export async function checkRateLimit(
  request: Request,
  config: RateLimitConfig
): Promise<RateLimitResult> {
  const clientId = getClientId(request);
  const key = `${clientId}:${config.windowMs}`;
  const docRef = adminDb.collection("rateLimits").doc(key);
  const now = Date.now();

  return await adminDb.runTransaction(async (transaction) => {
    const doc = await transaction.get(docRef);
    const data = doc.data();

    if (!doc.exists || !data || now >= data.resetTime) {
      const resetTime = now + config.windowMs;
      transaction.set(docRef, {
        count: 1,
        resetTime,
        expiresAt: new Date(resetTime),
      });
      return { allowed: true, remaining: config.maxRequests - 1, resetTime };
    }

    if (data.count >= config.maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetTime: data.resetTime,
        message: config.message || "Rate limit exceeded. Please try again later.",
      };
    }

    transaction.update(docRef, { count: FieldValue.increment(1) });
    return {
      allowed: true,
      remaining: config.maxRequests - data.count - 1,
      resetTime: data.resetTime,
    };
  });
}

const isDev = process.env.NODE_ENV === "development";

export const RATE_LIMITS = {
  SUBMIT: {
    windowMs: 60 * 1000,
    maxRequests: isDev ? 30 : 5,
    message: "Too many submissions. Please wait before submitting again.",
  },
  FEEDBACK: {
    windowMs: 60 * 1000,
    maxRequests: 3,
    message: "Too many feedback submissions. Please wait before submitting again.",
  },
  SUGGESTIONS: {
    windowMs: 60 * 1000,
    maxRequests: 30,
    message: "Too many suggestion requests. Please wait before trying again.",
  },
  GENERAL: {
    windowMs: 60 * 1000,
    maxRequests: 100,
    message: "Too many requests. Please wait before trying again.",
  },
};
