export function plainData<T>(value: T): T {
  // CalendarDate and optional undefined fields cannot be sent to Firestore as-is.
  return JSON.parse(JSON.stringify(value)) as T;
}
