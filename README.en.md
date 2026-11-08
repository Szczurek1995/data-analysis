# Data Analysis — Strava activity analysis

[Polski](README.md) · [English](README.en.md)

A local app for downloading and analyzing Strava activities, built with Nuxt 4 and TypeScript. Firestore stores the data, and the selected Gemini or OpenAI model generates training plans.

The interface, messages, and calendar are in English. AI analyses and training plans remain in Polish. README documentation is available in both languages; the detailed Firebase setup guide is in English.

## Overview

The app also supports running period comparisons, recurring weekly/monthly goals, pace and heart-rate trends, editable planned runs in the calendar, and manually confirmed Strava matches. The selected AI model uses saved plans, execution, notes and perceived effort to propose the next calendar week; review and approve the proposal before adding workouts. For Race preparation, the planning period ends on competition day; the prompt uses an ISO competition date and returned workout/table dates are validated. Older post-race proposals must be edited or rejected before adding them to the calendar. Existing HTML analyses remain supported. Deploy the updated Firestore rules before using the new training collections in the cloud; see [FIREBASE.md](FIREBASE.md).

The Period comparison block in Charts and Custom includes daily A/B series for training time, sessions, and distance for distance-capable sports. Days align from each period's start, tooltips show actual dates, and shorter series end without extra zeroes. View data provides daily values; View activities opens the existing activity table with A/B tabs. Unequal period lengths are identified without normalizing totals. Comparison settings remain local to the current view and are not saved in presets.

- **Stack:** Nuxt 4, Vue 3, Pinia, Tailwind CSS, TypeScript.
- **Integrations:** Strava API (OAuth), Gemini / OpenAI API, Firebase Authentication, and Firestore.
- **Runtime:** local only, with the server listening on `127.0.0.1`; Firestore stores data in the cloud.
- **Data:** the browser can directly access only its own account's data. `localStorage` is used to import legacy history.

## Requirements

- Node.js >= 24.12 and npm.
- A Strava account and a registered app (Client ID + Client Secret).
- A Gemini or OpenAI API key to generate analyses.
- A Firebase project with Authentication and Firestore, or local emulators.
- Java 21+ to run Firebase emulators.

## Quick start

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Create `.env` if it does not already exist, then fill in its values:

   ```powershell
   if (-not (Test-Path .env)) { Copy-Item .env.example .env }
   ```

3. Configure Firebase and deploy rules following [FIREBASE.md](FIREBASE.md), or run the emulators described there.

4. Start the app:

   ```powershell
   npm run dev
   ```

5. Open http://localhost:3000 and sign in with Strava.

For a production build on the same computer, run `npm run build`, then `npm start`. Keep `node_modules` alongside the build. Firebase Hosting and Cloud Functions are not required.

## Environment variables

The complete template is in [.env.example](.env.example).

- `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` — private Strava credentials.
- `OPENAI_API_KEY` — private OpenAI API key; optional when using only Gemini.
- `GEMINI_API_KEY` — private Gemini key; optional when using only OpenAI.
- `NUXT_PUBLIC_APP_URL=http://localhost:3000` — app and OAuth callback URL.
- `NITRO_HOST=127.0.0.1`, `NITRO_PORT=3000` — local server address.
- `NUXT_PUBLIC_FIREBASE_API_KEY`, `NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NUXT_PUBLIC_FIREBASE_PROJECT_ID`, `NUXT_PUBLIC_FIREBASE_APP_ID` — public Firebase Web configuration.
- `NUXT_PUBLIC_FIREBASE_USE_EMULATORS` — `false` for the cloud, `true` for emulators.
- `NUXT_FIREBASE_SERVICE_ACCOUNT_PATH` — path to a private service account JSON outside the repository; not required with emulators.

Get Strava credentials from your [Strava API settings](https://www.strava.com/settings/api). Set the Callback Domain to `localhost` for the local app. Configure your Gemini key in Google AI Studio.

Never commit `.env` or the service account key, or send them to the browser.

## Scripts

- `npm run dev` — development mode.
- `npm run build` — build the app.
- `npm start` — local production server using `.env` configuration.
- `npm run preview` — preview the build.
- `npm test` — unit tests.
- `npm run typecheck` — type checking.
- `npm run lint` — project linting.
- `npm run emulators` — Authentication and Firestore emulators.
- `npm run test:emulators` — integration tests with emulators.

The app requires a Nuxt server for OAuth and AI analysis; a static build alone cannot replace that server.

## AI provider and model selection

In **Settings → AI**, choose **AI provider** (Gemini or OpenAI) and **Model**. **Generate analysis** uses the saved setting and includes a link to change it. The list comes from the provider catalog using the server API key and includes supported text models. Catalogs are cached in server memory for five minutes; refreshing the list may reuse that cache. A listed model does not guarantee remaining API credits or generation quota.

The account remembers the last provider and each provider's selected model. `gemini-2.5-flash` remains the initial default when available. First-time OpenAI selection and unavailable saved models require an explicit model choice. New analyses show provider and model metadata returned by the backend; historical entries need no migration.

Set at least one of `GEMINI_API_KEY` and `OPENAI_API_KEY` in your local `.env` and restart the server. Keys stay on the server and are never stored in Firestore or browser storage. OpenAI API billing is separate from ChatGPT Plus. Generation errors do not trigger retries or provider fallback. **Retry save** persists an existing result without regenerating it.

This feature does not add Strava MCP or change data retention. Strava's restrictions on AI use require a separate solution before using real Strava data; integration tests use mocks and synthetic data.

## Features

- **Training plan history** in Charts and Custom: add the block using Customize view / Edit dashboard. Weekly stacked bars show completed, skipped, unreviewed and planned workouts. View data provides weekly counts and workout details with access to the existing editor. History follows shared date filters through today and the block's optional sport context. Full planned targets are compared with linked activities, including activities completed outside the planned dates; missing data is reported and distances remain separate by sport. Editing or deleting a workout updates past summaries. See the [implementation report](docs/improvements/14-training-plan-history.md).

- Custom date ranges shared by Table, Charts and Custom, including saved filters. Each table has independent activity-name search that ignores case and diacritics.
- Copy a saved workout or a week of planned workouts with a selectable preview. Copies have clean execution state and preserve existing destination workouts. See [activity tools](docs/improvements/12-activity-tools.md).

- Charts view: distance and training time trends plus activity type shares, with 4/12/52-week or all-history periods and accessible data tables.

- Strava login, with separate logout and account disconnection.
- Activity table with filtering, pagination, and a choice of 20/50/75/100 records per page.
- Shared sport and period filters beside the Table, Charts and Custom tabs, preserved when switching views. Every dashboard block follows these filters. Calendar remains independent with all sports and full history. Filter resets are separate from column and layout resets.
- One saved filter list and shortcuts shared by Table, Charts and Custom. Presets store sport and period, with optional table columns and page size or chart layout; existing presets migrate automatically.
- Calendar view and weekly distance summaries.
- Synchronization of every page of new activities and refresh of a selected number of older records without duplicates.
- Polish AI analyses and training plans, with HTML sanitization.
- Persistent Firestore activity and analysis history, plus retryable imports of legacy `localStorage` history.
- Unsaved analyses are recovered after navigation or reload in the same tab using an account-scoped `sessionStorage` copy. The copy is removed after a confirmed save or logout; closing the tab ends that browser session.

## Repository structure

- `app/` — components, pages, and composables.
- `app/components/` — components grouped by feature; shared application controls in `shared/`, base UI primitives in `ui/`.
- `app/utils/` — domain logic in `activities/`, `analysis/`, `dashboard/`, `preferences/` and `training/`; session helpers in `auth/`, sanitization in `security/`, shared formatting and serialization in dedicated files.
- `app/stores/` — Pinia state.
- `app/types/` — frontend types, such as the analysis form.
- `app/services/` — services in `firebase/` (sessions, synchronization, writes and migration), `analysis/` (analysis history and deletion) and `training/` (training data).
- `shared/` — types and logic used by both frontend and backend; import domain types directly from `#shared/types/domain`.
- `server/api/` — Strava, Firebase, and AI endpoints.
- `server/utils/` — authentication, pagination, and analysis quota.
- `tests/` — tests grouped by layer: `components/`, `composables/`, `services/`, `utils/`, `server/`, `firebase/` and `e2e/`; larger groups are organized by domain.
- `public/` — public assets.
- `FIREBASE.md` — cloud and emulator setup, and the data model.

## Troubleshooting

- **Strava authorization:** check `NUXT_PUBLIC_APP_URL`, the Callback Domain, and the account used to sign in.
- **Athlete limit:** check Strava API settings. Local logout does not revoke authorization; use **Disconnect Strava account** for that.
- **Firebase:** check `.env` configuration, server credentials, and deployed rules. Do not open the database to everyone.
- **Write failures:** retry the operation. The sync date advances only after confirmed writes.
- **Installation failures:** check your Node.js version and npm error message; do not delete your existing `.env` or local data backups.

## License

This project is private.

## Implemented improvements

Sync refreshes the 30 days before the latest saved activity; older changes require manual history refresh. Analysis history loads 20 entries at a time; bulk selection covers loaded entries only. Activity history remains complete for chart summaries. AI calls have a 60-second timeout and rate limits include a retry delay; provider failures still count toward the attempt quota.

Browser tests: install Chromium once with `npx playwright install chromium`, then run `npm run test:e2e`. Tests use local demo emulators and port 3100 with `tests/e2e/fixture.env`, without the private .env.

Implementation plan and individual reports (Polish): [docs/improvements/PLAN.md](docs/improvements/PLAN.md).

## Analysis attempt logs

The Analysis → **Analysis logs** subpage (`/analysis/logs`), available in navigation alongside analyses (`/analysis`), records new generation attempts, including failures and provider timeouts. Filter by date, status, provider or exact requested model ID. Each entry opens its own detail page with a Back to logs link. Filters and the selected attempt are kept in the URL. Details show selected options, activity IDs, execution stages, safe error categories, model metadata and comparison with the source attempt.

**Retry analysis** opens the existing form with the original activity selection and options. It uses the current AI model from Settings, current activity data and refreshed planning context. New activities are not silently added; missing selected activities require review. Expired competition dates must be corrected. Each retry creates a separate linked attempt. Use **Retry save** for an existing unsaved result to avoid generating again.

Logs are server-managed and cannot be edited or deleted in the UI. Deleting an analysis does not delete its log. They store options and activity IDs, without prompts, provider response bodies, credentials or copied activity metrics. Generation success and result-save confirmation are separate. A running attempt without a final status after five minutes displays **Result unknown**, not a confirmed provider timeout. Earlier analyses are not backfilled.

Deploy the updated `firestore.rules` and `firestore.indexes.json` using the existing Firebase setup instructions before using filtered log queries against the cloud database. No document migration is required. Logging must be available before a model request starts; later metadata-write failures do not discard a generated result.

## Settings subpages

The Settings menu opens Personalization (`/settings/personalization`), AI (`/settings/ai`) and Configuration (`/settings/configuration`). Navigation between them preserves unsaved personalization edits; AI preferences save automatically.
