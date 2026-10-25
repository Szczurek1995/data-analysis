/** Shared capabilities; original Strava fields remain unchanged. */
export interface SportDefinition {
  id: string; label: string; icon: 'run' | 'bike' | 'swim' | 'ball' | 'activity';
  distance: boolean; unit: 'km' | 'm'; motion: 'pace' | 'speed' | null; placeholder: string;
}
const definitions: SportDefinition[] = [
  { id: 'Run', label: 'Running', icon: 'run', distance: true, unit: 'km', motion: 'pace', placeholder: 'Easy run, intervals, long run…' },
  { id: 'Ride', label: 'Cycling', icon: 'bike', distance: true, unit: 'km', motion: 'speed', placeholder: 'Easy ride, intervals, long ride…' },
  { id: 'Swim', label: 'Swimming', icon: 'swim', distance: true, unit: 'm', motion: 'pace', placeholder: 'Technique, endurance, intervals…' },
  { id: 'Soccer', label: 'Football', icon: 'ball', distance: false, unit: 'km', motion: null, placeholder: 'Match, practice, technique…' },
];
// https://developers.strava.com/docs/reference/#api-models-SportType
const stravaSports = 'AlpineSki BackcountrySki Badminton Basketball Canoeing Cricket Crossfit Dance EBikeRide Elliptical EMountainBikeRide Golf GravelRide Handcycle HighIntensityIntervalTraining Hike IceSkate InlineSkate Kayaking Kitesurf MountainBikeRide NordicSki Padel PhysicalTherapy Pickleball Pilates Racquetball Ride RockClimbing RollerSki Rowing Run Sail Skateboard Snowboard Snowshoe Soccer Squash StairStepper StandUpPaddling Surfing Swim TableTennis Tennis TrailRun Velomobile VirtualRide VirtualRow VirtualRun Volleyball Walk WeightTraining Wheelchair Windsurf Workout Yoga'.split(' ');
const aliases: Record<string, string> = { TrailRun: 'Run', VirtualRun: 'Run', MountainBikeRide: 'Ride', GravelRide: 'Ride', VirtualRide: 'Ride', EBikeRide: 'Ride', EMountainBikeRide: 'Ride' };
export function sportId(value: string | { sport_type?: string; type?: string }): string {
  const raw = typeof value === 'string' ? value : value.sport_type || value.type || 'Unknown';
  return aliases[raw] ?? raw;
}
export function sportDefinition(value: string | { sport_type?: string; type?: string }): SportDefinition {
  const id = sportId(value);
  return definitions.find(row => row.id === id) ?? { id, label: id, icon: 'activity', distance: ['Walk', 'Hike', 'Rowing', 'Canoeing', 'Kayaking', 'NordicSki', 'AlpineSki', 'InlineSkate', 'Skateboard'].includes(id), unit: 'km', motion: null, placeholder: 'Training session…' };
}
export function sportOptions(activities: Array<{ sport_type?: string; type?: string }> = []): SportDefinition[] {
  return [...new Set([...definitions.map(row => row.id), ...stravaSports.map(sportId), ...activities.map(sportId)])].filter(id => id !== 'Unknown').map(sportDefinition);
}
export function matchesSport(activity: { sport_type?: string; type?: string }, sport = 'Run'): boolean {
  return sport === 'all' || sportId(activity) === sportId(sport);
}
export function activitySeconds(row: { moving_time?: unknown; elapsed_time?: unknown }): number | null {
  const valid = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  return valid(row.moving_time) && row.moving_time > 0 ? row.moving_time : valid(row.elapsed_time) ? row.elapsed_time : null;
}
export function validSport(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z][\w-]{0,99}$/i.test(value) && !['all', 'Unknown', 'triathlon', 'general'].includes(value);
}
