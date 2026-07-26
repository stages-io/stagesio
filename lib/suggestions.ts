import { adminDb } from "./firebase-admin";

type Suggestion = { name: string };
type CacheEntry = { items: Suggestion[]; expiresAt: number };

const TTL_MS = 5 * 60 * 1000;
const MAX_RESULTS = 8;
const FETCH_LIMIT = 1000;

// Per-instance memory cache. Serverless cold starts refetch, warm instances
// serve from RAM — no Firestore round trip for typical typing.
const cache = new Map<string, CacheEntry>();

async function loadField(field: "company" | "role"): Promise<Suggestion[]> {
  const snap = await adminDb
    .collection("submissions")
    .select(field)
    .limit(FETCH_LIMIT)
    .get();

  const counts = new Map<string, { count: number; original: string }>();
  for (const doc of snap.docs) {
    const raw = doc.get(field);
    if (typeof raw !== "string") continue;
    const original = raw.trim();
    if (!original) continue;
    const key = original.toLowerCase();
    const existing = counts.get(key);
    if (existing) existing.count++;
    else counts.set(key, { count: 1, original });
  }

  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.original.localeCompare(b.original))
    .map((v) => ({ name: v.original }));
}

export async function getSuggestions(
  field: "company" | "role",
  query: string
): Promise<Suggestion[]> {
  const q = query.toLowerCase().trim();
  if (q.length < 2) return [];

  let entry = cache.get(field);
  if (!entry || entry.expiresAt < Date.now()) {
    const items = await loadField(field);
    entry = { items, expiresAt: Date.now() + TTL_MS };
    cache.set(field, entry);
  }

  return entry.items
    .filter((s) => s.name.toLowerCase().includes(q))
    .slice(0, MAX_RESULTS);
}
