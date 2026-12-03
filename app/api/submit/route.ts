// app/api/submit/route.ts
export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { getLogoUrlOriginal } from "@/lib/logo";
import { validateCompany, validateRole, validateYear, validateLevel, validateStages } from "@/lib/validation";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createErrorResponse, handleDatabaseError, measurePerformance } from "@/lib/error-handler";

export const POST = async (req: NextRequest) => {
  try {
    // Check rate limit
    const rateLimitResult = await checkRateLimit(req, RATE_LIMITS.SUBMIT);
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
            'X-RateLimit-Limit': RATE_LIMITS.SUBMIT.maxRequests.toString(),
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': rateLimitResult.resetTime.toString(),
            'Retry-After': Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000).toString()
          }
        }
      );
    }

    const body = await req.json();
    const { company, role, year, level, stages, totalDuration, aiAllowed } = body || {};
    console.log("🔵 Incoming submit body:", body);

    // Validate all inputs
    const companyValidation = validateCompany(company);
    const roleValidation = validateRole(role);
    const yearValidation = validateYear(year);
    const levelValidation = validateLevel(level);
    const stagesValidation = validateStages(stages);

    // Collect all validation errors
    const allErrors = [
      ...companyValidation.errors,
      ...roleValidation.errors,
      ...yearValidation.errors,
      ...levelValidation.errors,
      ...stagesValidation.errors
    ];

    if (allErrors.length > 0) {
      return NextResponse.json({ 
        error: "Validation failed", 
        details: allErrors 
      }, { status: 400 });
    }

    // Normalize company name to proper capitalization
    const normalizeCompanyName = (name: string): string => {
      return name
        .toLowerCase()
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
    };

    // Normalize role/title to proper capitalization
    const normalizeRole = (title: string): string => {
      return title
        .toLowerCase()
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
    };

    const normalizedCompany = normalizeCompanyName(companyValidation.sanitizedData as string);
    const normalizedRole = normalizeRole(roleValidation.sanitizedData as string);

    // Resolve logo synchronously so the saved doc is always complete.
    // Reliable across dev (Turbopack) and prod (serverless) — the alternative
    // fire-and-forget approaches leave rows stuck at LOADING in some runtimes.
    let logoUrl: string;
    try {
      logoUrl = await getLogoUrlOriginal(normalizedCompany);
    } catch (err) {
      console.error("Logo resolver error:", err);
      logoUrl = "/logos/default-briefcase.svg";
    }

    // Optional top-level extras
    let normalizedTotalDuration: string | undefined;
    if (typeof totalDuration === "string") {
      const trimmed = totalDuration.trim().slice(0, 50);
      if (trimmed) normalizedTotalDuration = trimmed;
    }
    const normalizedAiAllowed = aiAllowed === "yes" || aiAllowed === "no" ? aiAllowed : undefined;

    await measurePerformance(
      'save-submission',
      () => adminDb.collection("submissions").add({
        company: normalizedCompany,
        role: normalizedRole,
        year: yearValidation.sanitizedData,
        level: levelValidation.sanitizedData,
        stages: stagesValidation.sanitizedData,
        ...(normalizedTotalDuration ? { totalDuration: normalizedTotalDuration } : {}),
        ...(normalizedAiAllowed ? { aiAllowed: normalizedAiAllowed } : {}),
        logoUrl,
        createdAt: new Date(),
      })
    );

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes('Database')) {
      handleDatabaseError(err, 'create-submission');
    }
    
    const errorResponse = createErrorResponse(
      'Failed to create submission',
      500,
      { error: err instanceof Error ? err.message : String(err) }
    );
    
    return NextResponse.json(errorResponse, { status: 500 });
  }
};