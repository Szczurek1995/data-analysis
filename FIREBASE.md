# Firebase — local app, cloud data

Nuxt runs only on your computer. The browser reads and writes its own Firestore data through the Web SDK. Strava login automatically creates a Firebase token for UID `strava:<athleteId>`; no separate login screen is needed.

## Cloud setup

1. Create a Firebase project and register a **Web** app (without Hosting).
2. Get started with **Authentication**. Authentication uses custom tokens; do not enable anonymous login or additional providers. Add `localhost` to the authorized domains if it is missing.
3. Create a **Cloud Firestore Standard** database named `(default)`, in **europe-central2 (Warsaw)**, in production mode.
4. Fill in the public Web app values in your existing `.env`: `NUXT_PUBLIC_FIREBASE_API_KEY`, `NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NUXT_PUBLIC_FIREBASE_PROJECT_ID`, and `NUXT_PUBLIC_FIREBASE_APP_ID`. Set `NUXT_PUBLIC_FIREBASE_USE_EMULATORS=false`.
5. In project settings → **Service accounts**, generate a private Admin SDK key. Keep the JSON **outside the repository**, for example `C:/Users/domin/firebase-credentials/data-analysis.json`. Set its path in `NUXT_FIREBASE_SERVICE_ACCOUNT_PATH`. Never send the file or its contents to the browser, repository, or chat.
6. Deploy rules and indexes: `npx firebase login`, then `npx firebase deploy --only "firestore:rules,firestore:indexes" --project YOUR_PROJECT_ID`. Deploying rules does not publish the app.
7. Set `NUXT_PUBLIC_APP_URL=http://localhost:3000`, `NITRO_HOST=127.0.0.1`, and `NITRO_PORT=3000`. The Strava Callback Domain remains `localhost`.
8. Run `npm run dev` and sign in with Strava. For a production build: `npm run build`, then `npm start`; the start script loads `.env`.

Firebase Hosting and Cloud Functions are not required. Without configuration, the app displays a message and a connection retry button. Do not open the database with `allow read, write: if true`: the repository rules allow browser access only to the owner's data.

The build is intended to run from the same local directory: keep `node_modules` and do not move just `.output` to another computer. Nitro does not copy dependencies into a portable bundle.

## Emulators (no cloud project or private key)

Java 21+ and Node 24.12+ are required for the full toolchain. These tests do not access the production database:

```powershell
npm run test:emulators
```

To use the app manually with emulators, set the following in `.env`:

```dotenv
NUXT_PUBLIC_FIREBASE_PROJECT_ID=demo-data-analysis
NUXT_PUBLIC_FIREBASE_API_KEY=fake-api-key
NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN=demo-data-analysis.firebaseapp.com
NUXT_PUBLIC_FIREBASE_APP_ID=demo-app
NUXT_PUBLIC_FIREBASE_USE_EMULATORS=true
NUXT_FIREBASE_SERVICE_ACCOUNT_PATH=
```

Run `npm run emulators`, then `npm run dev` in another terminal. Emulator UI: http://127.0.0.1:4000. Real Strava credentials are still required for login; endpoint tests mock Strava. Do not use emulator tokens or configuration in the cloud. Emulator data is temporary by default.

## Data and import

- `users/{uid}/activities/{id}`: activities, merged by Strava ID.
- `users/{uid}/analyses/{id}`: generated analysis history; HTML is sanitized before rendering.
- `users/{uid}/analysisAttempts/{id}`: server-written generation attempt logs, options, activity IDs, stage timings, errors and retry links. Owners can read but cannot create, edit or delete these logs. Analysis deletion does not cascade to attempts. Deploy the supplied composite indexes for filtered history queries; no backfill is performed.
- `users/{uid}/settings/training`: preferences used to generate a plan.
- `users/{uid}/settings/interface`: account personalization, including the default tab, tab order, table/chart filters, chart layout and named saved views.
- `users/{uid}/settings/sync`: latest saved activity date; advanced only after all writes are confirmed.
- `users/{uid}/settings/migration`: import completion marker.
- `users/{uid}/runningGoals/{id}`: recurring running goals, one for each week/month and distance/time/count combination.
- `users/{uid}/plannedWorkouts/{id}`: planned runs, optional targets in metres/seconds, notes, effort (1–10), skipped state and optional Strava activity link.
- `users/{uid}/trainingPlans/{id}`: approval state for each generated plan, keyed by the analysis ID. `approvedProposalIds` stores the original positions of approved workouts; `completed` closes the review after final approval. Individual and bulk approvals update this document and calendar workouts in the same transaction, preventing duplicate imports. Older markers without these fields represent completed plans.
- `users/{uid}/activityLinks/{activityId}`: reciprocal link to a planned workout. Both documents change in one transaction; the rules enforce one-to-one assignment.
- `analysisLimits/{uid}`: server-only counter, five generation calls per ten minutes across providers. Rules deny client access.

When legacy history is detected, the app offers to import it into the displayed account. Confirm the owner: legacy history was not associated with an account. Imports can be retried; stable IDs prevent duplicates. Originals in `localStorage` remain as backups. Corrupt history displays an error and is not deleted. The old synchronization cookie is not imported, to avoid skipping unsaved activities.

An unconfirmed write never produces a success message or advances the cursor. Generated analyses support **Retry save** without calling Gemini again. After a prolonged network outage, Firestore may finish a queued write when connectivity returns; retries use the same ID. Firebase sessions are stored in browser memory and recreated from Strava when the app starts. Logout removes sessions and view state but does not delete database history.

Cloud costs include reads, writes, and storage. Activity views subscribe to all of the user's activities; table pagination limits displayed rows, not activity reads. Analysis history uses a bounded, growing live window. Attempt logs use server-filtered pages of 20 records and bounded stage updates; opening details fetches one attempt and its immediate source for comparison.

## Activity personalization

Deploy the updated `firestore.rules` before releasing the personalization UI. The new `settings/interface` document is accessible only to its owner; existing accounts use defaults until their first change and require no migration. Training preferences are stored separately.

Settings → Personalization controls the default activity tab and tab order independently. The default is used by the logo, Activities navigation and `/`; explicit activity URLs and browser history retain their requested tab. Table and chart filters are remembered after 500 ms of inactivity. Table page numbers and calendar dates are not persisted.

Activity tabs can also be reordered directly on their toolbar by dragging, or with Alt + Shift + Left/Right while a link is focused. Normal clicks still navigate. Dragging saves the same tab order as Settings without changing the active or default view; Escape cancels a drag.

Charts → Customize view lets users hide and reorder summary tiles and charts in separate groups. Changes are drafts until Save; Cancel discards them. Drag handles support pointer/touch input and move buttons provide a keyboard alternative. Saved views are separate for Table and Charts. Chart presets restore activity type and period plus the default chart layout unless **Include chart layout** links the preset to a captured custom layout. Existing presets without this flag also use the default layout when applied. Manual filter changes and the filter-reset button preserve the current layout. Table presets restore filters, columns and page size. Later adjustments do not overwrite presets automatically.

Each chart can span both columns on wide screens only when its Full width option is enabled. This applies equally to Activity types, including when it is the only visible chart. Linked chart presets restore widths as part of their layout; older layouts default to one column. Time-axis labels adapt to the actual chart width without changing the selected period or underlying data.

Chart headers also provide drag handles and width toggles. Dragging highlights the drop target and saves the new order on release; Escape cancels. Focused handles support the Up and Down keys. These controls share the same layout preferences as Customize view and preserve hidden tiles and width settings.

**Compact summaries** replaces the three large summary cards with one low bar showing the same labels and values. It respects summary order and visibility, adapts to narrow screens and is saved as part of the layout. Existing accounts keep the large cards until this option is enabled.

Quick reset buttons appear only when their settings differ from defaults. The reset beside Saved views restores chart filters to all activities / 12 weeks (or table activity type and columns) without changing the chart layout or saved presets. The reset beside Customize view restores tile order, visibility, widths and summary display without changing filters. Table page size is preserved.

Preferences synchronize through the account's Firestore document. Partial updates are merged transactionally so filter changes preserve unrelated layout settings and saved views. Concurrent changes to the same setting use the last committed write. Failed changes remain in memory with a Retry action; they are discarded on logout or account change. A preference-read failure offers Retry without blocking activity downloads or analysis data.

## Synchronization and history refresh

New activity synchronization fetches every page since the saved date (with a one-second overlap), using a fixed time range. The date advances only after the complete download and confirmed writes. With no saved date, the app downloads the entire available history. A failure on any page, including a Strava API limit, stops synchronization without advancing the date; synchronization can be retried.

**Refresh older activities** updates the selected number of most recent records (1–10000), ignoring the date filter. It neither resets nor advances the sync date, deletes history, nor creates duplicates. It can also repair gaps left by the old single-page synchronization. Larger histories require more API requests.

## Logout and Strava disconnection

**Log out** ends the local Strava and Firebase sessions and clears views, but does not revoke the app's Strava authorization. It therefore does not free a slot in the connected-athlete limit.

**Disconnect Strava account**, after confirmation, revokes authorization through Strava's API and logs out locally only after success. Errors are displayed and can be retried. If the Strava session cannot be refreshed, revoke access manually at https://www.strava.com/settings/apps. Reconnecting requires authorization and is subject to the athlete limit shown at https://www.strava.com/settings/api.

A Firebase error during logout does not block clearing Strava cookies; a full page reload also discards the Firebase session held only in memory. Logout tests use mocks and do not revoke real accounts.

## Language

The interface, messages, and calendar use English. Gemini analyses and training plans remain in Polish. README is in Polish; this setup guide is in English.

## Running plans and progress

Publish the updated `firestore.rules` using the existing deployment instructions before using goals or planned workouts against the cloud database. The application does not deploy rules automatically. No migration is required: existing activities, preferences and HTML analyses retain their format. Training subscriptions report their own loading errors and offer retry without blocking the original activity views.

Charts includes an independent running period comparison, recurring goals and pace/heart-rate trends. Custom can also display a Running goals block. Goals use the current Monday–Sunday week or calendar month, independently of activity filters; comparisons use their own dates. The pace and heart-rate charts use the shared sport/period filters. Trail and virtual runs count as running.

Calendar supports future planned runs and independent visibility switches for planned and actual activities. Users manually confirm suggestions after synchronization, can link a run from another day, and can unlink or mark a workout skipped. Past unlinked workouts require review. Weekly totals compare matched workouts with known targets and show the completion count for the full planned week.

The analysis request can opt into `structuredPlan: true`, with `trainingContextRange` and `planningWeek` containing inclusive `YYYY-MM-DD` start/end dates. The normal UI selects the next full calendar week. The response retains `analysis` HTML and adds `proposedWorkouts`; legacy requests and old saved analyses remain supported. Server-side reads obtain plans, notes and linked execution from the authenticated account only. Each context is limited to 100 workouts and a five-second read timeout; the provider keeps its existing timeout and quota.

Generated proposals are saved with analysis history and are not applied automatically. Review allows editing or removing units and explicitly selecting existing unlinked, non-skipped workouts on matching dates to replace. Completed workouts are never replaced by this flow. Approval atomically records the plan and its workouts and verifies that the source analysis still exists.

Deleting one or several analyses opens a shared confirmation dialog with the number of associated calendar workouts and linked Strava activities. By default the workouts are kept. The user can explicitly select **Also delete linked calendar workouts**; this removes those calendar entries, their notes/effort and reciprocal activity links, including completed entries. Downloaded Strava activities, manual workouts and workouts from other analyses remain. Existing ownership rules support this flow; no additional rule deployment is needed. Approval markers remain as records of previous imports.

Calendar entries are deleted through the existing reciprocal-link transactions before analyses are deleted. If a calendar write fails or its reviewed data changes, analyses remain and the dialog offers retry for the remaining items. Large selections can partially complete; the error message states this explicitly. Account changes stop further writes.


## Custom activity dashboard

The **Custom** tab (`/activities/custom`) stores one account dashboard in `custom.filters` and `custom.blocks` in the interface document. Existing tab orders gain Custom at the end. The dashboard starts empty; Edit dashboard adds summaries, charts, tables and calendars, including multiple instances of each. Blocks inherit dashboard filters or use their own sport and period. Charts, tables and calendars span half or all of a row. Activities, Distance and Training time summaries offer 1/3, 1/2 or full widths; their header button cycles through these three sizes. Phones use one column. Older full-width summaries remain full width. Tables retain their own columns and configured page size, and summaries support compact mode. Calendar selection and table page numbers remain local to each instance. Filters save after 500 ms; block changes in Edit dashboard are drafts until Save. Block headers also offer drag handles and one/two-column toggles that save immediately; handles support Up/Down keys and Escape to cancel. Changing accounts clears the draft and pending writes. Custom settings do not change the original tabs or saved filters, and require no new rules or data migration.
