import { firebaseAdmin } from "../../utils/firebase";
import { requireStravaUser } from "../../utils/strava-user";

export default defineEventHandler(async (event) => {
  const origin = getHeader(event, "origin");
  if (origin && origin !== new URL(useRuntimeConfig().public.appUrl).origin) {
    throw createError({ statusCode: 403, statusMessage: "Invalid origin" });
  }
  const { uid } = await requireStravaUser(event);
  setHeader(event, "Cache-Control", "no-store");
  return { uid, token: await firebaseAdmin().auth.createCustomToken(uid) };
});
