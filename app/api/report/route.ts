import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

export const POST = async (req: NextRequest) => {
  try {
    const rateLimitResult = await checkRateLimit(req, RATE_LIMITS.GENERAL);
    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded", message: rateLimitResult.message, resetTime: rateLimitResult.resetTime },
        { status: 429 }
      );
    }

    const { submissionId, message } = await req.json();

    if (
      !submissionId ||
      typeof message !== "string" ||
      message.trim().length < 5 ||
      message.trim().length > 2000
    ) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const snap = await adminDb.collection("submissions").doc(submissionId).get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Submission not found" }, { status: 404 });
    }
    const sub = snap.data() as {
      company?: string;
      role?: string;
      year?: string;
      level?: string;
      stages?: string[];
      logoUrl?: string;
    };

    await adminDb.collection("reports").add({
      submissionId,
      message: message.trim(),
      submissionSnapshot: {
        company: sub.company || null,
        role: sub.role || null,
        year: sub.year || null,
        level: sub.level || null,
        stages: sub.stages || [],
        logoUrl: sub.logoUrl || null,
      },
      status: "open",
      userAgent: req.headers.get("user-agent") || "",
      referer: req.headers.get("referer") || "",
      createdAt: new Date(),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Report submit error:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
};
