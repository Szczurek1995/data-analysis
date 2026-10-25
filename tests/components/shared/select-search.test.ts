// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../app/components/ui/select/index';

let app: App | undefined;
beforeEach(() => { vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} }); });
afterEach(() => { app?.unmount(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });
async function settle() { for (let i = 0; i < 8; i++) await nextTick(); await new Promise(resolve => setTimeout(resolve, 20)); }
function mount(multiple = false, initiallyEmpty = false) {
  const value = ref<string | string[] | undefined>(initiallyEmpty ? undefined : multiple ? ['Run'] : 'Run');
  const open = ref(false);
  const rows = ref([{ value: 'Run', text: 'Running (233)' }, { value: 'Ride', text: 'Cycling' }, { value: 'Swim', text: 'Pływanie', disabled: true }]);
  const host = document.createElement('div'); document.body.append(host);
  app = createApp(defineComponent({ setup: () => () => h(Select, { multiple, open: open.value, modelValue: value.value, 'onUpdate:open': next => { open.value = next; }, 'onUpdate:modelValue': next => { value.value = next as string | string[]; } }, {
    default: () => [
      h(SelectTrigger, { 'aria-label': 'Sport' }, () => h(SelectValue)),
      h(SelectContent, {}, () => rows.value.map(row => h(SelectItem, { value: row.value, disabled: row.disabled }, () => row.text))),
    ],
  }) }));
  app.mount(host);
  return { value, open, rows };
}
const field = () => document.querySelector<HTMLInputElement>('input[aria-label="Search options"]')!;
async function search(value: string) { field().value = value; field().dispatchEvent(new Event('input', { bubbles: true })); await settle(); }
const visible = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')].filter(row => row.style.display !== 'none');
function key(element: HTMLElement, value: string) { element.dispatchEvent(new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true })); }

describe('Shared searchable selects', () => {
  it('selects a single value from an initially empty searchable field', async () => {
    const state = mount(false, true); state.open.value = true; await settle();
    await search('cycl'); field().focus(); key(field(), 'ArrowDown'); await settle();
    key(document.activeElement as HTMLElement, 'Enter'); await settle();
    expect(state.value.value).toBe('Ride');
  });
  it('filters labels without changing the selected value, preserves its label and resets on close', async () => {
    const state = mount(); await settle(); state.open.value = true; await settle();
    expect(document.querySelector('[role="dialog"]')?.contains(field())).toBe(true);
    expect(document.querySelector('[role="listbox"]')?.contains(field())).toBe(false);
    await search('CYCL');
    expect(visible().map(row => row.textContent)).toEqual(['Cycling']);
    expect(state.value.value).toBe('Run');
    expect(document.querySelector('[aria-label="Sport"]')?.textContent).toContain('Running (233)');
    state.open.value = false; await settle(); state.open.value = true; await settle();
    expect(field().value).toBe('');
    expect(visible()).toHaveLength(3);
  });
  it('supports accents, no results, spaces and disabled options', async () => {
    const state = mount(); state.open.value = true; await settle();
    await search('plywanie'); expect(visible()).toHaveLength(1);
    expect(visible()[0]!.getAttribute('aria-disabled')).toBe('true');
    await search('not here'); expect(visible()).toHaveLength(0);
    expect(document.querySelector('[role="status"]')?.textContent).toBe('No results found.');
    key(field(), 'Enter'); await settle(); expect(state.value.value).toBe('Run');
    await search('running (233)'); expect(visible()).toHaveLength(1);
  });
  it('uses arrow keys and Enter for filtered results, including multiple selection', async () => {
    const state = mount(true); state.open.value = true; await settle();
    await search('cycl'); field().focus(); key(field(), 'ArrowDown'); await settle();
    expect(document.activeElement).toBe(visible()[0]);
    key(document.activeElement as HTMLElement, 'Enter'); await settle();
    expect(state.value.value).toEqual(['Run', 'Ride']);
    expect(state.open.value).toBe(true);
    expect(document.querySelector('[aria-label="Sport"]')?.textContent).toContain('Running (233), Cycling');
  });
  it('starts a search from the closed trigger and updates asynchronous option labels', async () => {
    const state = mount(); await settle();
    key(document.querySelector<HTMLElement>('[aria-label="Sport"]')!, 'c'); await settle();
    expect(state.open.value).toBe(true); expect(field().value).toBe('c');
    state.rows.value = [{ value: 'Run', text: 'Running (234)' }, { value: 'Ride', text: 'Road cycling' }]; await settle();
    expect(visible().map(row => row.textContent)).toEqual(['Road cycling']);
    await search('234'); expect(visible()[0]!.textContent).toBe('Running (234)');
  });
});
