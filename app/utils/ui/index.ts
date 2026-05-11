import type { ActivityModel } from "../types/types";

export function calculatePace(activity: ActivityModel) {
  if (!activity.distance || !activity.moving_time) return "-";

  const distanceInKm = activity.distance / 1000;
  const paceInSeconds = activity.moving_time / distanceInKm;

  const minutes = Math.floor(paceInSeconds / 60);
  const seconds = Math.round(paceInSeconds % 60);

  return `${minutes}:${seconds.toString().padStart(2, "0")}/km`;
}

export function distanceComputed(distance: number | undefined) {
    return `${((distance || 0) / 1000).toFixed(2)}`;
}