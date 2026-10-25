import type { ActivityModel } from "#shared/types/domain";

/** Collect the complete result before the caller can advance its sync cursor. */
export async function collectActivityPages(
  fetchPage: (page: number, perPage: number) => Promise<ActivityModel[]>,
  limit?: number,
) {
  const perPage = Math.min(limit ?? 200, 200);
  const activities = new Map<number, ActivityModel>();
  for (let page = 1; page <= 1000; page++) {
    const items = await fetchPage(page, perPage);
    // A short page is not proof that pagination is complete.
    if (!items.length) return [...activities.values()];
    items.forEach((item) => activities.set(item.id, item));
    if (limit && activities.size >= limit) return [...activities.values()].slice(0, limit);
  }
  throw new Error("Activity pagination limit exceeded; synchronization was not completed.");
}
