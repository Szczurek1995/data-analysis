import { requireStravaUser } from "../../utils/strava-user";
import { collectActivityPages } from "../../utils/strava-pagination";
import { firebaseAdmin } from "../../utils/firebase";
import { $fetch as fetchExternal } from "ofetch";
import type { ActivityModel } from "#shared/types/domain";

export default defineEventHandler(async (event) => {
  // Automatically refreshes token if expired
  const { accessToken, uid } = await requireStravaUser(event);

  const query = getQuery(event);

  const mode = query.mode ?? "sync";
  const quantity = Number(query.quantity ?? 100);
  if ((mode !== "sync" && mode !== "history")
    || (mode === "history" && (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10000))) {
    throw createError({ statusCode: 400, statusMessage: "Invalid synchronization parameters" });
  }
  const sync = await firebaseAdmin().db.doc(`users/${uid}/settings/sync`).get();
  const lastSync = sync.data()?.lastSync;
  let after = "";

  if (mode === "sync" && lastSync) {
    const timestamp = Math.floor(new Date(lastSync).getTime() / 1000);
    // Validate that the timestamp is reasonable (after year 2000)
    if (Number.isFinite(timestamp) && timestamp > 946684800) {
      // Refresh the preceding 30 days too: delayed uploads and edits keep their original start date.
      after = `&after=${timestamp - 30 * 86_400 - 1}`;
    }
  }

  // Freeze the upper bound so newly uploaded activities do not shift later pages.
  const before = Math.floor(Date.now() / 1000) + 1;
  setHeader(event, "Cache-Control", "no-store");

  try {
    return await collectActivityPages((page, perPage) =>
      fetchExternal<ActivityModel[]>(
        `https://www.strava.com/api/v3/athlete/activities?page=${page}&per_page=${perPage}&before=${before}${after}`,
        { headers: { Authorization: `Bearer ${accessToken}` }, timeout: 30000, retry: 0 },
      ), mode === "history" ? quantity : undefined);
  } catch (e: unknown) {
    // Handle Strava API errors gracefully
    const statusCode = (e as { response?: { status?: number } } | null)?.response?.status || 500;

    if (statusCode === 401) {
      throw createError({
        statusCode: 401,
        statusMessage: "Strava token rejected. Please re-authenticate.",
        data: { requiresReAuth: true },
      });
    }

    throw createError({
      statusCode: statusCode >= 500 ? 502 : statusCode,
      statusMessage: "Failed to fetch activities from Strava",
    });
  }
});
