import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";

export async function GET() {
  try {
    await adminDb.collection("health").doc("check").get();
    return NextResponse.json({ status: "ok" }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ status: "degraded" }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
