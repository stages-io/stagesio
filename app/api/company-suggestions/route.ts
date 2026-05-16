// app/api/company-suggestions/route.ts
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
    const cacheKey = `company-suggestions-${query}`;
    const cached = await adminDb.collection("suggestionCache").doc(cacheKey).get();
    
    if (cached.exists) {
      const cachedData = cached.data();
      const cacheAge = Date.now() - cachedData?.timestamp;
      // Cache for 5 minutes
      if (cacheAge < 5 * 60 * 1000) {
        return NextResponse.json({ suggestions: cachedData?.suggestions || [] });
      }
    }

    // Get submissions with company field indexed for better performance
    // Limit to recent submissions to improve performance
    const submissionsSnapshot = await adminDb.collection("submissions")
      .where("company", ">=", "")
      .orderBy("company")
      .select("company")
      .limit(1000)
      .get();
    
    // Count company frequency and create suggestions
    const companyCounts: { [key: string]: { count: number, originalName: string } } = {};
    
    submissionsSnapshot.docs.forEach((doc) => {
      const data = doc.data();
      const originalCompany = data.company?.trim();
      const company = originalCompany?.toLowerCase();
      if (company && originalCompany) {
        if (companyCounts[company]) {
          companyCounts[company].count++;
        } else {
          companyCounts[company] = { count: 1, originalName: originalCompany };
        }
      }
    });

    // Filter and rank suggestions
    const suggestions = Object.entries(companyCounts)
      .filter(([company]) => company.includes(query))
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
      console.error("Failed to cache company suggestions:", error);
    }

    return NextResponse.json({ suggestions });
  } catch (error) {
    console.error("Company suggestions error:", error);
    return NextResponse.json({ suggestions: [] }, { status: 500 });
  }
};
