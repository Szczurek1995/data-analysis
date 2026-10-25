// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { createApp, h, nextTick, type App } from 'vue';
import { parseDate } from '@internationalized/date';
import ActivityCalendarAgenda from '../../../app/components/activities/calendar/ActivityCalendarAgenda.vue';
import type { ActivityModel } from '../../../shared/types/domain';
import type { PlannedWorkout } from '../../../shared/types/training';

let app: App | undefined;
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; });
const run = { id: 1, type: 'Run', sport_type: 'Run', start_date: '2026-12-31T12:00:00Z', distance: 7120, moving_time: 2900 } as ActivityModel;
const workout = { id: 'linked', date: '2026-12-31', kind: 'Easy run', distance: 7000, seconds: null, activityId: 1, skipped: false } as PlannedWorkout;
const weeks = [Array.from({ length: 7 }, (_, index) => parseDate('2026-12-28').add({ days: index }))];

it('groups complete Monday–Sunday weeks across the year boundary and counts running volume once', async () => {
  const host = document.createElement('div'); document.body.append(host);
  app = createApp(ActivityCalendarAgenda, {
    weeks, month: parseDate('2026-12-01'), selectedDate: parseDate('2026-12-31'), today: parseDate('2026-12-31'), targetDay: '2027-01-01',
    activities: [run, { ...run, id: 2, type: 'Ride', sport_type: 'Ride', distance: 30000 }], completedActivities: [run],
    workouts: [workout, { ...workout, id: 'missing-target', date: '2027-01-01', distance: null, activityId: null }],
  });
  app.mount(host); await nextTick();
  expect(host.querySelector('h2')?.textContent).toBe('28 Dec 2026 – 3 Jan 2027');
  expect(host.querySelector('header')?.textContent).toContain('7.12\u00A0km actual / 7.00\u00A0km planned');
  expect(host.querySelector('header')?.textContent).toContain('1/2 planned workouts completed');
  expect(host.querySelectorAll('.agenda-day')).toHaveLength(7);
  expect(host.querySelector('[aria-current="date"]')?.getAttribute('aria-label')).toBe('Thursday, 31 December 2026');
  expect(host.querySelector('.is-drop-target')?.getAttribute('data-workout-day')).toBe('2027-01-01');
  expect(host.querySelectorAll('.outside-month')).toHaveLength(3);
});

it('omits absent plan targets, retains completion when actual activities are hidden, and selects empty days by keyboard-compatible buttons', async () => {
  const host = document.createElement('div'); document.body.append(host);
  let selected = '';
  app = createApp({ render: () => h(ActivityCalendarAgenda, {
    weeks, month: parseDate('2026-12-01'), selectedDate: parseDate('2026-12-31'), today: parseDate('2026-12-31'), targetDay: null,
    activities: [], completedActivities: [run], workouts: [{ ...workout, distance: null }],
    onSelect: date => { selected = date.toString(); },
  }, { day: () => h('span', 'Day content') }) });
  app.mount(host); await nextTick();
  expect(host.querySelector('header')?.textContent).toContain('0.00\u00A0km actual');
  expect(host.querySelector('header')?.textContent).not.toContain('km planned');
  expect(host.querySelector('header')?.textContent).toContain('1/1 planned workouts completed');
  host.querySelector<HTMLButtonElement>('.agenda-date')!.click();
  expect(selected).toBe('2026-12-28');
  expect(host.querySelectorAll('li span').length).toBeGreaterThan(7);
});
