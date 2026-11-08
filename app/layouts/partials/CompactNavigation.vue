<script setup lang="ts">
import { Icon } from '@iconify/vue';
import { computed, ref } from 'vue';
import { activityViewPaths, isActivityPath } from '#shared/utils/activity-views';
import { analysisViews, isAnalysisPath, isAnalysisLogsPath } from '#shared/utils/analysis-views';
import { settingsViews, isSettingsPath, settingsViewFromPath } from '#shared/utils/settings-views';
import NavigationSubmenu from './NavigationSubmenu.vue';
import ModeToggle from '~/components/layout/ModeToggle.vue';
import { useDefaultActivityHref } from '~/composables/useDefaultActivityHref';
defineProps<{ logoutBusy: boolean; logoutError: string; expandLabel: string }>();
const emit = defineEmits<{ expand: [event: MouseEvent]; logout: [] }>();
const route = useRoute();
const activityHref = useDefaultActivityHref();
const preferences = useInterfacePreferences();
const viewDefinitions = {
  custom: { label: 'Custom', icon: 'radix-icons:dashboard' },
  table: { label: 'Table', icon: 'radix-icons:table' },
  charts: { label: 'Charts', icon: 'radix-icons:bar-chart' },
  calendar: { label: 'Calendar', icon: 'radix-icons:calendar' },
};
const analysisItems = computed(() => analysisViews.map(view => ({ ...view, active: view.id === 'logs' ? isAnalysisLogsPath(route.path) : route.path === view.to })));
const settingsItems = computed(() => settingsViews.map(view => ({ ...view, active: isSettingsPath(route.path) && settingsViewFromPath(route.path) === view.id })));
const activityViews = computed(() => preferences.state.value.tabs.order.map(id => ({ id, ...viewDefinitions[id] })));
const expandButton = ref<HTMLButtonElement | null>(null);
defineExpose({ focusExpand: () => expandButton.value?.focus() });
const links = [
  { to: '/', label: 'Activities', icon: 'radix-icons:home' },
  { to: '/analysis', label: 'Analysis', icon: 'radix-icons:bar-chart' },
  { to: '/settings', label: 'Settings', icon: 'radix-icons:mixer-horizontal' },
];
function active(path: string) { return path === '/' ? isActivityPath(route.path) : path === '/analysis' ? isAnalysisPath(route.path) : path === '/settings' ? isSettingsPath(route.path) : route.path === path; }
</script>

<template>
  <nav aria-label="Compact navigation" class="h-full overflow-y-auto px-2 py-4">
    <ul class="m-0 flex min-h-full list-none flex-col items-center gap-3 p-0">
      <li><NuxtLink :to="activityHref" aria-label="Data Analysis Application" title="Data Analysis Application" class="inline-flex size-12 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-ring"><img src="/logo.png?v=2" alt="" class="size-10 object-contain"></NuxtLink></li>
      <li><button ref="expandButton" type="button" class="rail-button" :aria-label="expandLabel" :title="expandLabel" @click="emit('expand', $event)"><Icon icon="radix-icons:double-arrow-right" class="size-5" aria-hidden="true" /></button></li>
      <li v-for="link in links" :key="link.label">
        <NuxtLink :to="link.to === '/' ? activityHref : link.to" class="rail-button" :class="{ 'rail-active': active(link.to) }" :aria-label="link.label" :title="link.label" :aria-current="active(link.to) ? 'page' : undefined"><Icon :icon="link.icon" class="size-6" aria-hidden="true" /></NuxtLink>
        <ul v-if="link.to === '/'" aria-label="Activity views" class="m-0 mt-2 flex list-none flex-col items-center gap-1 border-y border-border py-2">
          <li v-for="view in activityViews" :key="view.id">
            <NuxtLink :to="activityViewPaths[view.id]" class="rail-button text-muted-foreground" :class="{ 'rail-active': route.path === activityViewPaths[view.id] }" :aria-label="view.label" :title="view.label" :aria-current="route.path === activityViewPaths[view.id] ? 'page' : undefined"><Icon :icon="view.icon" class="size-5" aria-hidden="true" /></NuxtLink>
          </li>
        </ul>
<NavigationSubmenu v-if="link.to === '/analysis'" compact label="Analysis pages" :items="analysisItems" />
        <NavigationSubmenu v-if="link.to === '/settings'" compact label="Settings pages" :items="settingsItems" />
      </li>
      <li class="pt-3"><ModeToggle /></li>
      <li class="mt-auto pt-6"><button type="button" class="rail-button" aria-label="Log out" title="Log out" :disabled="logoutBusy" @click="emit('logout')"><Icon icon="radix-icons:exit" class="size-5" aria-hidden="true" /></button></li>
      <li v-if="logoutError"><button type="button" class="rail-button text-red-300" aria-label="Show account error" :title="logoutError" @click="emit('expand', $event)"><Icon icon="radix-icons:exclamation-triangle" class="size-5" aria-hidden="true" /></button><span class="sr-only" role="alert">{{ logoutError }}</span></li>
    </ul>
  </nav>
</template>

<style scoped>
:deep(.rail-button) { display: inline-flex; width: 3rem; height: 3rem; align-items: center; justify-content: center; border-radius: 0.5rem; transition: background-color 150ms, color 150ms; }
:deep(.rail-button:hover) { background: hsl(var(--muted)); }
:deep(.rail-button:focus-visible) { outline: 2px solid hsl(var(--ring)); outline-offset: 2px; }
:deep(.rail-button:disabled) { opacity: 0.5; cursor: default; }
:deep(.rail-active) { color: hsl(var(--primary)); background: hsl(var(--primary) / 0.12); box-shadow: inset 3px 0 0 hsl(var(--primary)); }
</style>
