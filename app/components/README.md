# Component structure

Group components by the feature that owns their behavior:

- `activities/` — activity views, filters, selection and date ranges; `calendar/` contains the calendar view, panel and agenda.
- `analysis/` — generated analysis content and dialogs.
- `training/` — training plans, profiles, workouts and their status.
- `running/` — sport goals, comparisons, trends and workout matching.
- `preferences/` — saved views, personalization and preference controls.
- `dashboard/` — the shared grid, editor, blocks and block controls used by both Charts and Custom views.
- `charts/` — chart rendering, summaries and chart data details.
- `layout/` — theme and connection controls used by the application shell.
- `shared/` — reusable application components, including form fields, the date picker, delete actions, pagination and table scrolling.
- `ui/` — base UI primitives and shared control styles.

Keep components in their owning feature even when another module uses them. Move a component to `shared/` when its behavior is independent of a feature. Reuse existing controls instead of adding parallel implementations.

Nuxt discovers `.vue` components by filename (`pathPrefix: false`), so filenames must be unique outside `ui/`. UI primitives retain the `Ui` prefix. TypeScript helpers such as `dashboard/context.ts` are excluded from component discovery. Prefer explicit imports for dependencies between components; barrel files in `ui/` are imported explicitly. Update imports, lazy imports and test paths when moving files.
