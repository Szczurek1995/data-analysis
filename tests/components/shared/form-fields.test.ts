// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue';
import { CalendarDate } from '@internationalized/date';
import FormField from '../../../app/components/shared/FormField.vue';
import CheckboxField from '../../../app/components/shared/CheckboxField.vue';
import DatePicker from '../../../app/components/shared/DatePicker.vue';
import WorkoutFields from '../../../app/components/training/WorkoutFields.vue';
import { Input } from '../../../app/components/ui/input/index';
import type { ProposedWorkout } from '../../../shared/types/training';

let app: App | undefined;
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });
async function settle() { for (let i = 0; i < 6; i++) await nextTick(); }
function mount(render: () => ReturnType<typeof h>) {
  const host = document.createElement('div'); document.body.append(host);
  app = createApp(defineComponent({ setup: () => render })); app.mount(host);
}
function control<T extends HTMLElement>(name: string) {
  const label = [...document.querySelectorAll<HTMLLabelElement>('label')].find(label => label.textContent === name)!;
  return document.getElementById(label.htmlFor) as T;
}

describe('Shared form fields', () => {
  it('keeps labels, descriptions and errors uniquely associated with text and date controls', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    mount(() => h('div', [
      h(FormField, { label: 'Title', description: 'Workout name', error: 'A title is required' }, { default: ({ controlAttrs }: { controlAttrs: object }) => h(Input, controlAttrs) }),
      h(FormField, { label: 'Date', description: 'Scheduled day' }, { default: ({ controlAttrs }: { controlAttrs: object }) => h(DatePicker, { ...controlAttrs, modelValue: new CalendarDate(2026, 10, 25) }) }),
    ]));
    await settle();
    const title = control<HTMLInputElement>('Title'), date = control<HTMLButtonElement>('Date');
    expect(title.id).not.toBe(date.id);
    expect(title.getAttribute('aria-invalid')).toBe('true');
    expect(title.getAttribute('aria-describedby')!.split(' ').map(id => document.getElementById(id)?.textContent)).toEqual(['Workout name', 'A title is required']);
    expect(document.getElementById(date.getAttribute('aria-describedby')!)?.textContent).toBe('Scheduled day');
    expect(date.tagName).toBe('BUTTON');
  });
  it('toggles boolean checkboxes through their labels without submitting a form, and respects disabled', async () => {
    const value = ref(false), disabled = ref(false), submit = vi.fn();
    mount(() => h('form', { onSubmit: submit }, [h(CheckboxField, { label: 'Include plan', modelValue: value.value, disabled: disabled.value, 'onUpdate:modelValue': next => { value.value = next; } })]));
    document.querySelector<HTMLLabelElement>('label')!.click(); await settle();
    expect(value.value).toBe(true);
    expect(control('Include plan').getAttribute('aria-checked')).toBe('true');
    expect(submit).not.toHaveBeenCalled();
    disabled.value = true; await settle();
    document.querySelector<HTMLLabelElement>('label')!.click(); await settle();
    expect(value.value).toBe(true);
  });
  it('preserves other selections and their order when editing a checkbox collection', async () => {
    const values = ref(['existing', 'distance']);
    mount(() => h('div', ['distance', 'pace'].map(value => h(CheckboxField, { value, label: value, values: values.value, 'onUpdate:values': next => { values.value = next; } }))));
    control('pace').click(); await settle();
    expect(values.value).toEqual(['existing', 'distance', 'pace']);
    control('distance').click(); await settle();
    expect(values.value).toEqual(['existing', 'pace']);
    control('distance').click(); await settle();
    expect(values.value).toEqual(['existing', 'pace', 'distance']);
  });
  it('retains optional training units and empty values when using shared numeric inputs', async () => {
    const workout = ref<ProposedWorkout>({ date: '2026-10-25', kind: 'Easy run', description: '', distance: null, seconds: null });
    mount(() => h(WorkoutFields, { modelValue: workout.value, 'onUpdate:modelValue': next => { workout.value = next; } }));
    const distance = control<HTMLInputElement>('Planned distance (km, optional)');
    distance.value = '7.12'; distance.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    expect(workout.value.distance).toBe(7120);
    distance.value = ''; distance.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    expect(workout.value.distance).toBeNull();
    const minutes = control<HTMLInputElement>('Planned time (minutes, optional)');
    minutes.value = '49.5'; minutes.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    expect(workout.value.seconds).toBe(2970);
    expect(minutes.min).toBe('0.01');
    expect(minutes.max).toBe('10080');
  });
});
