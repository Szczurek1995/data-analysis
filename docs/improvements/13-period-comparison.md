# Daily period comparison

The existing Period comparison block in Charts and Custom now combines its
original A/B date ranges, presets and summary differences with a daily line chart.
Training time is the default metric; session count is always available, while
distance requires a single distance-capable sport. The chart uses local calendar
days aligned from each period's start. Tooltips and the accessible View data table
retain actual dates. Unequal durations are identified without normalizing totals.

Empty days contribute zero. A day whose activities have no valid value for the
selected metric creates a gap; partial metrics use valid values, consistently
with the existing summary calculations. A shorter period ends its series without
padding it with zeroes. Calendar arithmetic covers DST, leap days and year changes.

View activities opens a shared dialog with keyboard-accessible A/B tabs and the
existing embedded activity table. Its optional sport prop overrides the global
sport context for columns and formatting, without modifying saved preferences.
Each period retains the table's search and pagination behavior. Changing the
sport or deactivating the comparison closes the activity dialog. Switching to a
sport without distance support resets a selected distance metric to training time.

The block keeps DashboardGrid, DashboardBlockHeader and DashboardBlockControls.
Date range layout responds to the block's own width so dates remain readable after
resizing. Charts respect the active view, theme and reduced-motion preference;
their legend plugin is local to avoid changing other charts. All form controls
and dialogs use the shared UI components.

No API endpoints, Firestore schema, rules or migrations changed. Comparison dates
and metric remain view state; saving them in blocks or presets is deferred.
Existing unrelated calendar changes were preserved.

## Verification

- 552 unit/component tests across 63 files passed.
- Typecheck, lint, production build and git diff --check passed.
- All 4 selected Chromium E2E tests passed on the demo Firebase emulators.
- Build still reports Browserslist data age and Tailwind sourcemap warnings.
- Browser coverage includes Charts and Custom, light desktop and dark mobile,
  unequal date ranges, metric selection, daily values, source activity tabs,
  pinned sport context, focus restoration and dashboard controls.
- Desktop and mobile screenshots were inspected, including the readable date
  controls after reducing the block width.
- Tests use demo Firebase emulators and deterministic external service stubs.
  No cloud rules or data were deployed.
