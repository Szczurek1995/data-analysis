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
- `users/{uid}/settings/training`: preferences used to generate a plan.
- `users/{uid}/settings/sync`: latest saved activity date; advanced only after all writes are confirmed.
- `users/{uid}/settings/migration`: import completion marker.
- `analysisLimits/{uid}`: server-only counter, five Gemini calls per ten minutes. Rules deny client access.

When legacy history is detected, the app offers to import it into the displayed account. Confirm the owner: legacy history was not associated with an account. Imports can be retried; stable IDs prevent duplicates. Originals in `localStorage` remain as backups. Corrupt history displays an error and is not deleted. The old synchronization cookie is not imported, to avoid skipping unsaved activities.

An unconfirmed write never produces a success message or advances the cursor. Generated analyses support **Retry save** without calling Gemini again. After a prolonged network outage, Firestore may finish a queued write when connectivity returns; retries use the same ID. Firebase sessions are stored in browser memory and recreated from Strava when the app starts. Logout removes sessions and view state but does not delete database history.

Cloud costs include reads, writes, and storage. Current views subscribe to all of the user's activities and analyses, just as they previously loaded the full local history. Table pagination limits displayed rows, not Firestore reads.

## Synchronization and history refresh

New activity synchronization fetches every page since the saved date (with a one-second overlap), using a fixed time range. The date advances only after the complete download and confirmed writes. With no saved date, the app downloads the entire available history. A failure on any page, including a Strava API limit, stops synchronization without advancing the date; synchronization can be retried.

**Refresh older activities** updates the selected number of most recent records (1–10000), ignoring the date filter. It neither resets nor advances the sync date, deletes history, nor creates duplicates. It can also repair gaps left by the old single-page synchronization. Larger histories require more API requests.

## Logout and Strava disconnection

**Log out** ends the local Strava and Firebase sessions and clears views, but does not revoke the app's Strava authorization. It therefore does not free a slot in the connected-athlete limit.

**Disconnect Strava account**, after confirmation, revokes authorization through Strava's API and logs out locally only after success. Errors are displayed and can be retried. If the Strava session cannot be refreshed, revoke access manually at https://www.strava.com/settings/apps. Reconnecting requires authorization and is subject to the athlete limit shown at https://www.strava.com/settings/api.

A Firebase error during logout does not block clearing Strava cookies; a full page reload also discards the Firebase session held only in memory. Logout tests use mocks and do not revoke real accounts.

## Language

The interface, messages, and calendar use English. Gemini analyses and training plans remain in Polish. README is in Polish; this setup guide is in English.
