// ✅ FILE: app/api/submissions/route.ts
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import {
  FieldPath,
  Timestamp,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase-admin/firestore";

const MAX_PAGE = 100;
type ListSubmission = {
  id: string;
  company: string;
  role: string;
  year: string;
  level?: string;
  stages: string[];
  logoUrl?: string;
};

function serializeDoc(doc: QueryDocumentSnapshot<DocumentData>): ListSubmission {
  const d = doc.data();
  return {
    id: doc.id,
    company: typeof d.company === "string" ? d.company : "",
    role: typeof d.role === "string" ? d.role : "",
    year: typeof d.year === "string" ? d.year : "",
    level: typeof d.level === "string" ? d.level : undefined,
    stages: Array.isArray(d.stages) ? d.stages.filter((s) => typeof s === "string") : [],
    logoUrl: typeof d.logoUrl === "string" ? d.logoUrl : undefined,
  };
}

function encodeCursor(ts: Timestamp, docId: string): string {
  return Buffer.from(
    JSON.stringify({ t: ts.toMillis(), id: docId }),
    "utf8"
  ).toString("base64url");
}

function decodeCursor(cursor: string): { t: number; id: string } {
  const raw = Buffer.from(cursor, "base64url").toString("utf8");
  return JSON.parse(raw) as { t: number; id: string };
}

export const GET = async (request: NextRequest) => {
  try {
    const rl = await checkRateLimit(request, RATE_LIMITS.SUGGESTIONS);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: rl.message },
        {
          status: 429,
          headers: { "Retry-After": String(Math.ceil((rl.resetTime - Date.now()) / 1000)) },
        }
      );
    }

    const { searchParams } = new URL(request.url);
    const rawLimit = searchParams.get("limit");
    const cursorParam = searchParams.get("cursor");

    let limit = 20;
    if (rawLimit) {
      const n = parseInt(rawLimit, 10);
      if (!Number.isNaN(n) && n > 0 && n <= MAX_PAGE) limit = n;
    }

    let q = adminDb
      .collection("submissions")
      // Fetch only list fields (+ createdAt for cursor/order) to keep payload lean.
      .select("company", "role", "year", "level", "stages", "logoUrl", "createdAt")
      .orderBy("createdAt", "desc")
      .orderBy(FieldPath.documentId(), "desc")
      .limit(limit + 1);

    if (cursorParam) {
      let decoded: { t: number; id: string };
      try {
        decoded = decodeCursor(cursorParam);
      } catch {
        return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      }
      const ts = Timestamp.fromMillis(decoded.t);
      q = q.startAfter(ts, decoded.id);
    }

    const snap = await q.get();
    const hasExtra = snap.docs.length > limit;
    const docs = hasExtra ? snap.docs.slice(0, limit) : snap.docs;

    const submissions = docs.map((doc) => serializeDoc(doc));

    let nextCursor: string | null = null;
    const hasMore = hasExtra && docs.length > 0;
    if (hasMore) {
      const last = docs[docs.length - 1];
      const createdAt = last.get("createdAt") as Timestamp | undefined;
      if (createdAt) {
        nextCursor = encodeCursor(createdAt, last.id);
      }
    }

    const response = NextResponse.json({
      submissions,
      nextCursor,
      hasMore,
    });
    response.headers.set(
      "Cache-Control",
      "private, no-store, max-age=0"
    );
    return response;
  } catch (err: unknown) {
    console.error("🔥 GET /api/submissions error:", err);
    const errorMessage = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
};
