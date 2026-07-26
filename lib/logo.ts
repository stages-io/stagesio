import { adminDb } from "./firebase-admin";

const DEFAULT_LOGO = "/logos/default-briefcase.svg";
const MIN_LOGO_BYTES = 1000;
const debug = process.env.NODE_ENV !== "production"
  ? (msg: string) => console.log(msg)
  : () => {};

async function tryFetchLogo(url: string, timeoutMs: number): Promise<string | null> {
  try {
    const r = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; Stages.io/1.0)" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const contentType = r.headers.get("content-type") || "";
    const contentLength = parseInt(r.headers.get("content-length") || "0", 10);
    if (!r.ok) {
      debug(`[logo]   ✗ ${url} -> HTTP ${r.status}`);
      return null;
    }
    if (!contentType.includes("image")) {
      debug(`[logo]   ✗ ${url} -> not image (${contentType})`);
      return null;
    }
    if (contentLength && contentLength < MIN_LOGO_BYTES) {
      debug(`[logo]   ✗ ${url} -> too small (${contentLength} bytes)`);
      return null;
    }
    debug(`[logo]   ✓ ${url} -> ok (${contentType}, ${contentLength || "unknown"} bytes)`);
    return url;
  } catch (err) {
    debug(`[logo]   ✗ ${url} -> ${err instanceof Error ? err.message : err}`);
    return null;
  }
}

async function tryBrandfetch(companyName: string, apiKey: string): Promise<string | null> {
  const url = `https://api.brandfetch.io/v2/search/${encodeURIComponent(companyName)}`;
  try {
    const r = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) {
      debug(`[logo]   ✗ brandfetch -> HTTP ${r.status}`);
      return null;
    }
    const data = await r.json();
    const bf = data?.[0]?.logos?.[0]?.formats?.[0]?.src;
    if (!bf) {
      debug(`[logo]   ✗ brandfetch -> no logo in response`);
      return null;
    }
    debug(`[logo]   ✓ brandfetch -> ${bf}`);
    return bf;
  } catch (err) {
    debug(`[logo]   ✗ brandfetch -> ${err instanceof Error ? err.message : err}`);
    return null;
  }
}

async function writeCache(compact: string, companyName: string, logoUrl: string) {
  try {
    await adminDb.collection("logoCache").doc(compact).set({
      companyName,
      logoUrl,
      cachedAt: new Date(),
    });
  } catch (err) {
    console.error(`logoCache write failed for ${companyName}:`, err);
  }
}

export async function getLogoUrlOriginal(companyName: string): Promise<string> {
  const name = companyName.toLowerCase().trim();
  const compact = name.replace(/\s+/g, "");

  // Only successful lookups are cached, so a hit is always usable.
  try {
    const cacheDoc = await adminDb.collection("logoCache").doc(compact).get();
    const cached = cacheDoc.exists ? cacheDoc.data()?.logoUrl : null;
    if (cached) {
      debug(`[logo] cache HIT ${compact} -> ${cached}`);
      return cached;
    }
  } catch (err) {
    console.error(`logoCache read failed for ${companyName}:`, err);
  }

  const logoDevToken = process.env.LOGO_DEV_API_KEY;
  const brandfetchKey = process.env.BRANDFETCH_API_KEY;
  debug(
    `[logo] cache MISS ${compact}, logo.dev: ${Boolean(logoDevToken)}, brandfetch: ${Boolean(brandfetchKey)}`
  );

  // Ordered highest → lowest quality. Each attempt returns a URL string or null.
  const attempts: Array<() => Promise<string | null>> = [
    ...(logoDevToken
      ? [() => tryFetchLogo(`https://img.logo.dev/${compact}.com?token=${logoDevToken}`, 5000)]
      : []),
    ...(brandfetchKey ? [() => tryBrandfetch(companyName, brandfetchKey)] : []),
    () => tryFetchLogo(`https://icons.duckduckgo.com/ip3/${compact}.com.ico`, 5000),
    () => tryFetchLogo(`https://${compact}.com/favicon.ico`, 5000),
    () =>
      tryFetchLogo(
        `https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=http://${compact}.com&size=256`,
        5000
      ),
  ];

  for (const attempt of attempts) {
    const hit = await attempt();
    if (hit) {
      debug(`[logo] resolved ${compact} -> ${hit}`);
      await writeCache(compact, companyName, hit);
      return hit;
    }
  }

  debug(`[logo] no candidate matched for ${compact}, returning default`);
  // Defaults are not cached so future submissions retry.
  return DEFAULT_LOGO;
}
