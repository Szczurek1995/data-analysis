import type { ActivityModel, AnalysisEntry } from "./types/types";

export function plainData<T>(value: T): T {
  // CalendarDate and optional undefined fields cannot be sent to Firestore as-is.
  return JSON.parse(JSON.stringify(value)) as T;
}

export async function legacyAnalysisId(entry: AnalysisEntry): Promise<string> {
  if (entry.id) return entry.id;
  const bytes = new TextEncoder().encode(JSON.stringify(entry));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return "legacy-" + Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function readLegacyData(storage: Pick<Storage, "getItem">) {
  const activities: unknown = JSON.parse(storage.getItem("strava_activities") || "[]");
  const analyses: unknown = JSON.parse(storage.getItem("strava_analysis_history") || "[]");
  if (!Array.isArray(activities) || !Array.isArray(analyses)) throw new Error("Invalid local history format.");
  if (activities.some((a) => !a || !Number.isSafeInteger(a.id) || typeof a.start_date !== "string" || typeof a.distance !== "number")) {
    throw new Error("Local activities contain invalid data.");
  }
  if (analyses.some((a) => !a || typeof a.date !== "string" || typeof a.analysis !== "string")) {
    throw new Error("Local analysis history contains invalid data.");
  }
  return { activities: activities as ActivityModel[], analyses: analyses as AnalysisEntry[] };
}
