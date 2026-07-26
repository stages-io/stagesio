import { NextRequest, NextResponse } from "next/server";
import { getSuggestions } from "@/lib/suggestions";

export const GET = async (req: NextRequest) => {
  try {
    const query = new URL(req.url).searchParams.get("q") || "";
    const suggestions = await getSuggestions("role", query);
    return NextResponse.json({ suggestions });
  } catch (err) {
    console.error("Role suggestions error:", err);
    return NextResponse.json({ suggestions: [] }, { status: 500 });
  }
};
