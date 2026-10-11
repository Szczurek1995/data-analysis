import type { H3Event } from "h3";
import { ensureValidStravaToken } from "./strava-token";

export function athleteUid(id: unknown): string {
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0) {
    throw createError({ statusCode: 502, statusMessage: "Invalid Strava athlete response" });
  }
  return `strava:${id}`;
}

export async function requireStravaUser(event: H3Event) {
  const { accessToken } = await ensureValidStravaToken(event);
  const athlete = await $fetch<{ id: number }>("https://www.strava.com/api/v3/athlete", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return { accessToken, uid: athleteUid(athlete.id) };
}
