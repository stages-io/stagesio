// app/api/role-suggestions/route.ts
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

export const GET = async (req: NextRequest) => {
  try {
    // Check rate limit
    const rateLimitResult = await checkRateLimit(req, RATE_LIMITS.SUGGESTIONS);
    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        { 
          error: 'Rate limit exceeded', 
          message: rateLimitResult.message,
          resetTime: rateLimitResult.resetTime
        },
        { 
          status: 429,
          headers: {
            'X-RateLimit-Limit': RATE_LIMITS.SUGGESTIONS.maxRequests.toString(),
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': rateLimitResult.resetTime.toString(),
            'Retry-After': Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000).toString()
          }
        }
      );
    }

    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q")?.toLowerCase().trim();
    
    if (!query || query.length < 2) {
      return NextResponse.json({ suggestions: [] });
    }

    // Check cache first
    const cacheKey = `role-suggestions-${query}`;
    const cached = await adminDb.collection("suggestionCache").doc(cacheKey).get();
    
    if (cached.exists) {
      const cachedData = cached.data();
      const cacheAge = Date.now() - cachedData?.timestamp;
      // Cache for 5 minutes
      if (cacheAge < 5 * 60 * 1000) {
        return NextResponse.json({ suggestions: cachedData?.suggestions || [] });
      }
    }

    // Get submissions with role field indexed for better performance
    // Limit to recent submissions to improve performance
    const submissionsSnapshot = await adminDb.collection("submissions")
      .where("role", ">=", "")
      .orderBy("role")
      .select("role")
      .limit(1000)
      .get();
    
    // Count role frequency and create suggestions
    const roleCounts: { [key: string]: { count: number, originalName: string } } = {};
    
    submissionsSnapshot.docs.forEach((doc) => {
      const data = doc.data();
      const originalRole = data.role?.trim();
      const role = originalRole?.toLowerCase();
      if (role && originalRole) {
        if (roleCounts[role]) {
          roleCounts[role].count++;
        } else {
          roleCounts[role] = { count: 1, originalName: originalRole };
        }
      }
    });

    // Filter and rank suggestions
    const suggestions = Object.entries(roleCounts)
      .filter(([role]) => role.includes(query))
      .sort((a, b) => {
        // Sort by frequency (most submitted first), then alphabetically
        if (b[1].count !== a[1].count) {
          return b[1].count - a[1].count;
        }
        return a[1].originalName.localeCompare(b[1].originalName);
      })
      .slice(0, 8) // Limit to 8 suggestions
      .map(([, data]) => ({
        name: data.originalName
      }));

    // Cache the results
    try {
      await adminDb.collection("suggestionCache").doc(cacheKey).set({
        suggestions,
        timestamp: Date.now(),
        query
      });
    } catch (error) {
      console.error("Failed to cache role suggestions:", error);
    }

    return NextResponse.json({ suggestions });
  } catch (error) {
    console.error("Role suggestions error:", error);
    return NextResponse.json({ suggestions: [] }, { status: 500 });
  }
};
