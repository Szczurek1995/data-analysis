# Multisport training

The overview includes every sport. Training profiles choose general fitness, a
leading sport with optional supporting disciplines, or triathlon. Historical
activities are selected independently of this profile and all selected sports
inform the AI's recovery and training context.

## Shared behavior

- Sport families, labels, units and capabilities live in shared/utils/sports.ts.
  Imported Strava fields are preserved. Unknown types use generic capabilities.
- Overall summaries use time and session count. Distance is shown by sport;
  pace and speed require a single sport context.
- Running uses pace/km, cycling km/h, swimming pace/100 m and metres.
- Every new planned session has an explicit sport. Links must match its family
  and remain reciprocal and exclusive, both in transactions and Firestore rules.
- Overall recurring goals support time/count; distance goals belong to a
  distance-capable sport. The goal key includes sport, period and metric.
- Triathlon targets store three distances in metres. AI proposals contain a
  sport validated against the profile before they can be returned to the client.

## Existing accounts and rollout

Deploy firestore.rules before deploying the client that writes sport fields.
The rules continue accepting legacy documents without this field.

Training goals remain in runningGoals to avoid a storage migration. Old goals,
workouts and proposals without a sport mean Run. Old training preferences map to
running preparation. Existing running dashboard kinds normalize to generic kinds
with an explicit Run context, retaining IDs, widths, order and custom titles,
including layouts in saved views. Reading data never initiates a bulk rewrite.
Saved block lists remain authoritative, including an intentionally empty list.

Existing API callers without a trainingProfile retain their running interpretation.
Calls with a profile require explicit sports in AI proposals. AI still returns
Polish content and proposals need approval before calendar publication.

## Verification

Run npm test, npm run typecheck, npm run lint, npm run build,
npm run test:emulators and npm run test:e2e. The multisport suites cover mixed
history, sport-specific units and goals, legacy normalization, invalid links,
AI sport restrictions, triathlon publication and football on mobile.
