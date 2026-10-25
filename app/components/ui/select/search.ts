import { inject, provide, ref, shallowReactive, type InjectionKey, type Ref } from 'vue';

interface SelectSearch {
  query: Ref<string>;
  items: Map<symbol, { text: string }>;
}
const key: InjectionKey<SelectSearch> = Symbol('select-search');
export function provideSelectSearch() {
  const search: SelectSearch = { query: ref(''), items: shallowReactive(new Map()) };
  provide(key, search);
  return search;
}
export function useSelectSearch() { return inject(key); }
function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/ł/gi, 'l').toLocaleLowerCase().trim();
}
export function matchesSearch(text: string, query: string): boolean {
  return normalize(text).includes(normalize(query));
}
