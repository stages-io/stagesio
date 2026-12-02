import { adminDb } from "@/lib/firebase-admin";
import { FieldPath, Timestamp, type DocumentData, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import SubmissionsClient from "./components/SubmissionsClient";

export const dynamic = "force-dynamic";

const INITIAL_PAGE_SIZE = 20;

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
  const rawStages = Array.isArray(d.stages) ? d.stages : [];
  const stages = rawStages
    .map((s) => {
      if (typeof s === "string") return s;
      if (s && typeof s === "object" && typeof (s as { type?: unknown }).type === "string") {
        return (s as { type: string }).type;
      }
      return null;
    })
    .filter((s): s is string => typeof s === "string");

  return {
    id: doc.id,
    company: typeof d.company === "string" ? d.company : "",
    role: typeof d.role === "string" ? d.role : "",
    year: typeof d.year === "string" ? d.year : "",
    level: typeof d.level === "string" ? d.level : undefined,
    stages,
    logoUrl: typeof d.logoUrl === "string" ? d.logoUrl : undefined,
  };
}

function encodeCursor(ts: Timestamp, docId: string): string {
  return Buffer.from(
    JSON.stringify({ t: ts.toMillis(), id: docId }),
    "utf8"
  ).toString("base64url");
}

async function getInitialSubmissions() {
  const limit = INITIAL_PAGE_SIZE;
  const snap = await adminDb
    .collection("submissions")
    .select("company", "role", "year", "level", "stages", "logoUrl", "createdAt")
    .orderBy("createdAt", "desc")
    .orderBy(FieldPath.documentId(), "desc")
    .limit(limit + 1)
    .get();

  const hasExtra = snap.docs.length > limit;
  const docs = hasExtra ? snap.docs.slice(0, limit) : snap.docs;
  const submissions = docs.map(serializeDoc);

  let nextCursor: string | null = null;
  if (hasExtra && docs.length > 0) {
    const last = docs[docs.length - 1];
    const createdAt = last.get("createdAt") as Timestamp | undefined;
    if (createdAt) {
      nextCursor = encodeCursor(createdAt, last.id);
    }
  }

  return { submissions, nextCursor, hasMore: hasExtra };
}

export default async function Home() {
  let submissions: ListSubmission[] = [];
  let nextCursor: string | null = null;
  let hasMore = false;

  try {
    ({ submissions, nextCursor, hasMore } = await getInitialSubmissions());
  } catch (err) {
    console.error("Failed to load initial submissions:", err);
  }

  return (
    <SubmissionsClient
      initialSubmissions={submissions}
      initialNextCursor={nextCursor}
      initialHasMore={hasMore}
    />
  );
}
