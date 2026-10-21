import type { Firestore } from "firebase-admin/firestore";
import { createError } from "h3";

export async function consumeAnalysisQuota(db: Firestore, uid: string, now = Date.now()) {
  const reference = db.doc(`analysisLimits/${uid}`);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(reference);
    const current = snapshot.data();
    if (!current || current.resetAt <= now) {
      transaction.set(reference, { count: 1, resetAt: now + 600_000 });
    } else {
      if (current.count >= 5) throw createError({ statusCode: 429, statusMessage: "Analysis rate limit exceeded. Please try again later.", data: { retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) } });
      transaction.update(reference, { count: current.count + 1 });
    }
  });
}
