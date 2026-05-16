// lib/logo.ts - Enhanced with better debugging and error handling
import { adminDb } from "./firebase-admin";

export async function getLogoUrlOriginal(companyName: string): Promise<string> {
  const name = companyName.toLowerCase().trim();
  const compact = name.replace(/\s+/g, "");
  
  console.log(`🔍 Looking for logo for: "${companyName}" (compact: "${compact}")`);
  
  // Check cache first for instant results
  try {
    const cacheDoc = await adminDb.collection("logoCache").doc(compact).get();
    if (cacheDoc.exists) {
      const cachedData = cacheDoc.data();
      if (cachedData?.logoUrl) {
        console.log(`⚡ Cache HIT: ${companyName} -> ${cachedData.logoUrl}`);
        return cachedData.logoUrl;
      }
    }
  } catch (error) {
    console.log(`⚠️ Cache check failed for ${companyName}:`, error);
  }
  
  console.log(`🔄 Cache MISS: Resolving logo for ${companyName}`);
  
  // No hardcoded logos - use dynamic resolution for all companies
  
  let fallbackUrl: string | null = null;
  
  // Use reliable logo services that respond with image content
  // Prioritize high-quality logo services over favicons
  const logoDevToken = process.env.LOGO_DEV_API_KEY;
  const candidates: string[] = [
    // High-quality logo.dev service with token (best quality)
    ...(logoDevToken ? [`https://img.logo.dev/${compact}.com?token=${logoDevToken}`] : []),
    // logo.dev API variations (without token)
    `https://www.logo.dev/api/${compact}`,
    `https://www.logo.dev/api/${compact}.com`,
    `https://www.logo.dev/api/${name.replace(/\s+/g, "-")}`,
    `https://www.logo.dev/api/${name.replace(/\s+/g, "_")}`,
    // Try company-specific variations for better results
    `https://www.logo.dev/api/${compact}corp`,
    `https://www.logo.dev/api/${compact}group`,
    `https://www.logo.dev/api/${compact}inc`,
    // Try DuckDuckGo favicon service (often better quality than Google)
    `https://icons.duckduckgo.com/ip3/${compact}.com.ico`,
    // Try company website favicon directly (sometimes higher quality)
    `https://${compact}.com/favicon.ico`,
    // Use higher resolution favicons for better quality
    `https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=http://${compact}.com&size=256`,
  ];

  // Try providers with better error handling
  for (const url of candidates) {
    try {
      console.log(`🌐 Trying: ${url}`);
      // Some providers do not implement HEAD correctly; prefer GET with follow redirects
      const r = await fetch(url, { 
        method: "GET",
        redirect: "follow",
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; Stages.io/1.0)',
        },
        // Add timeout
        signal: AbortSignal.timeout(5000)
      });
      
      console.log(`📊 Response: ${url} -> ${r.status} (${r.statusText})`);
      
      const contentType = r.headers.get('content-type') || '';
      if (r.ok && contentType.includes('image')) {
        // Check if this is a high-quality image (prefer PNG/SVG over ICO/favicon)
        const isHighQuality = contentType.includes('png') || contentType.includes('svg') || contentType.includes('jpeg');
        const contentLength = r.headers.get('content-length');
        const hasGoodSize = contentLength && parseInt(contentLength) > 1000; // Prefer images > 1KB
        
        console.log(`✅ Found logo: ${url} (${contentType}, ${contentLength} bytes, high-quality: ${isHighQuality})`);
        
        // If this is high quality, use it immediately
        if (isHighQuality && hasGoodSize) {
          console.log(`🎯 Using high-quality logo: ${url}`);
          
          // Cache the successful logo resolution
          try {
            await adminDb.collection("logoCache").doc(compact).set({
              companyName: companyName,
              logoUrl: url,
              cachedAt: new Date(),
              source: "high-quality"
            });
            console.log(`💾 Cached high-quality logo for: ${companyName}`);
          } catch (error) {
            console.log(`⚠️ Failed to cache logo for ${companyName}:`, error);
          }
          
          return url;
        }
        
        // For low-quality favicons, try to find better alternatives
        if (contentLength && parseInt(contentLength) < 1000) {
          console.log(`⚠️ Low-quality favicon detected (${contentLength} bytes), will try better sources`);
          // Don't store low-quality favicons as fallback yet
        } else {
          // Store medium-quality logos as fallback
          if (!fallbackUrl) {
            fallbackUrl = url;
          }
        }
      }
    } catch (error) {
      console.log(`❌ Failed ${url}:`, error instanceof Error ? error.message : error);
    }
  }
  
  // If we found a working logo but it wasn't high quality, use it as fallback
  if (fallbackUrl) {
    console.log(`🔄 Using fallback logo: ${fallbackUrl}`);
    
    // Cache the fallback logo resolution
    try {
      await adminDb.collection("logoCache").doc(compact).set({
        companyName: companyName,
        logoUrl: fallbackUrl,
        cachedAt: new Date(),
        source: "fallback"
      });
      console.log(`💾 Cached fallback logo for: ${companyName}`);
    } catch (error) {
      console.log(`⚠️ Failed to cache fallback logo for ${companyName}:`, error);
    }
    
    return fallbackUrl;
  }

  // For companies with low-quality favicons, try high-quality alternatives
  console.log(`🔍 Trying high-quality alternatives for: ${companyName}`);
  
  // Try logo.dev API for high-quality logos
  try {
    const logoDevUrls = [
      `https://www.logo.dev/api/${compact}`,
      `https://www.logo.dev/api/${compact}.com`,
      `https://www.logo.dev/api/${name.replace(/\s+/g, "-")}`,
    ];
    
    for (const url of logoDevUrls) {
      try {
        console.log(`🌐 Trying logo.dev: ${url}`);
        const r = await fetch(url, { 
          method: "GET",
          redirect: "follow",
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Stages.io/1.0)' },
          signal: AbortSignal.timeout(3000)
        });
        
        if (r.ok && r.headers.get('content-type')?.includes('image')) {
          const contentLength = r.headers.get('content-length');
          if (contentLength && parseInt(contentLength) > 1000) {
            console.log(`✅ Found high-quality logo.dev logo: ${url} (${contentLength} bytes)`);
            return url;
          }
        }
      } catch (error) {
        console.log(`❌ logo.dev ${url} failed:`, error instanceof Error ? error.message : error);
      }
    }
  } catch (error) {
    console.log(`❌ logo.dev fallback failed:`, error instanceof Error ? error.message : error);
  }

  // Try Brandfetch fallback with better error handling
  try {
    const key = process.env.BRANDFETCH_API_KEY || "";
    if (key) {
      console.log(`🔑 Trying Brandfetch for: ${companyName}`);
      const r = await fetch(
        `https://api.brandfetch.io/v2/search/${encodeURIComponent(companyName)}`,
        { 
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(5000)
        }
      );
      
      console.log(`📊 Brandfetch response: ${r.status}`);
      
      if (r.ok) {
        const data = await r.json();
        console.log(`📦 Brandfetch data:`, JSON.stringify(data, null, 2));
        
        const bf = data?.[0]?.logos?.[0]?.formats?.[0]?.src;
        if (bf) {
          console.log(`✅ Found Brandfetch logo: ${bf}`);
          return bf;
        }
      }
    } else {
      console.log(`⚠️ No Brandfetch API key found`);
    }
  } catch (error) {
    console.log(`❌ Brandfetch failed:`, error instanceof Error ? error.message : error);
  }

  // Final fallback
  console.log(`🔄 Using default logo for: ${companyName}`);
  const defaultLogo = "/logos/default-briefcase.svg";
  
  // Cache the result (even if it's the default logo)
  try {
    await adminDb.collection("logoCache").doc(compact).set({
      companyName: companyName,
      logoUrl: defaultLogo,
      cachedAt: new Date(),
      source: "default"
    });
    console.log(`💾 Cached default logo for: ${companyName}`);
  } catch (error) {
    console.log(`⚠️ Failed to cache default logo for ${companyName}:`, error);
  }
  
  return defaultLogo;
}

// Alternative function to test different logo services
export async function getLogoUrlAlternative(companyName: string): Promise<string> {
  const name = companyName.toLowerCase().trim();
  const domain = `${name.replace(/\s+/g, "")}.com`;
  
  // Try multiple services
  const services = [
    // Google S2 (favicon service) - reliable and free, higher resolution
    `https://www.google.com/s2/favicons?domain=${domain}&sz=128`,
    // Favicongrabber
    `https://favicongrabber.com/api/grab/${domain}`,
    // DuckDuckGo favicon service
    `https://icons.duckduckgo.com/ip3/${domain}.ico`,
  ];

  for (const url of services) {
    try {
      const r = await fetch(url, { 
        method: "HEAD",
        signal: AbortSignal.timeout(3000)
      });
      if (r.ok) {
        console.log(`✅ Alternative logo found: ${url}`);
        return url;
      }
    } catch {
      continue;
    }
  }

  return "/logos/default.svg";
}