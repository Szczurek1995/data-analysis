import { sportId, validSport } from './sports';
export interface TrainingProfile {
  focus: 'general' | 'sport' | 'triathlon';
  primarySport: string | null;
  sports: string[];
  event: { name: string; distances: Record<string, number> } | null;
}
export const TRIATHLON_PRESETS = [
  { id: 'sprint', label: 'Sprint', distances: { Swim: 750, Ride: 20000, Run: 5000 } },
  { id: 'olympic', label: 'Olympic', distances: { Swim: 1500, Ride: 40000, Run: 10000 } },
  { id: '70.3', label: '70.3', distances: { Swim: 1900, Ride: 90000, Run: 21100 } },
  { id: 'full', label: 'Full', distances: { Swim: 3800, Ride: 180000, Run: 42200 } },
] as const;
export function plannedSports(profile: TrainingProfile): string[] {
  return [...new Set([...(profile.focus === 'triathlon' ? ['Swim', 'Ride', 'Run'] : profile.focus === 'sport' && profile.primarySport ? [profile.primarySport] : []), ...profile.sports].map(sportId))];
}
export function validateTrainingProfile(value: unknown): TrainingProfile {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Choose a training profile.');
  const row = value as TrainingProfile;
  if (!['general', 'sport', 'triathlon'].includes(row.focus) || !Array.isArray(row.sports) || row.sports.length > 100 || !row.sports.every(validSport)) throw new Error('Invalid training sports.');
  if (row.focus === 'sport' && !validSport(row.primarySport)) throw new Error('Choose a leading sport.');
  const profile: TrainingProfile = { focus: row.focus, primarySport: row.focus === 'sport' ? sportId(row.primarySport!) : null, sports: [...new Set(row.sports.map(sportId))], event: null };
  if (!plannedSports(profile).length) throw new Error('Choose at least one sport to plan.');
  if (row.event !== null) {
    if (!row.event || typeof row.event !== 'object' || typeof row.event.name !== 'string' || row.event.name.length > 200 || !row.event.distances || typeof row.event.distances !== 'object' || Array.isArray(row.event.distances)) throw new Error('Invalid event.');
    const distances: Record<string, number> = {};
    for (const [sport, distance] of Object.entries(row.event.distances)) {
      if (!plannedSports(profile).includes(sport) || typeof distance !== 'number' || !Number.isFinite(distance) || distance <= 0 || distance > 1000000) throw new Error('Invalid event distance.');
      distances[sport] = distance;
    }
    const required = profile.focus === 'triathlon' ? ['Swim', 'Ride', 'Run'] : profile.focus === 'sport' && ['Swim', 'Ride', 'Run'].includes(profile.primarySport!) ? [profile.primarySport!] : [];
    if (required.some(sport => !distances[sport])) throw new Error('Enter the event distance for each discipline.');
    profile.event = { name: row.event.name.trim(), distances };
  }
  return profile;
}
/** Preferences without a profile came from the running-only application. */
export function legacyTrainingProfile(distance?: string): TrainingProfile {
  const meters = Number.parseFloat(distance ?? '') * 1000;
  return { focus: 'sport', primarySport: 'Run', sports: [], event: Number.isFinite(meters) && meters > 0 ? { name: '', distances: { Run: meters } } : null };
}
