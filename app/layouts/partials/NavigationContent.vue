<template>
    <nav aria-label="Main navigation" class="h-full overflow-y-auto">
        <div class="relative min-h-full flex flex-col overflow-y-auto" :class="overlay ? '' : 'px-4 py-6'">
            <ul class="flex flex-1 flex-col p-0 font-medium list-none gap-3">
                <li v-if="!overlay">
                    <NuxtLink :to="activityHref" aria-label="Data Analysis Application" class="flex items-center px-2 py-1.5" active-class="brand-link" exact-active-class="brand-link" @click="emit('navigate')">
                        <img src="/logo.png?v=2" alt="Data Analysis Application" class="h-12 w-12 object-contain">
                        <span class="ms-3">
                            Data Analysis<br>Application
                        </span>
                    </NuxtLink>
                </li>
                <li :class="overlay ? '' : 'pt-5'">
                    <div class="relative">
                    <NuxtLink
                        :to="activityHref" :aria-current="isActivityPath(route.path) ? 'page' : undefined" :class="{ 'activity-nav-active': isActivityPath(route.path) }" class="nav-link flex items-center gap-3 pl-3 pr-10 py-3 rounded-lg"
                        @click="emit('navigate')">
                        <Icon icon="radix-icons:home" class="size-6 cursor-pointer" />
                        <span>
                            <span class="block">Activities</span>
                            <span class="block text-xs font-normal text-muted-foreground">({{ defaultViewLabel }})</span>
                        </span>
                    </NuxtLink>
                    <DefaultActivityViewEditor class="absolute right-3 bottom-2" />
                    </div>
                    <InterfacePreferencesStatus v-if="preferences.error.value || preferences.loadError.value" errors-only class="mt-2" />
                    <ul aria-label="Activity views" class="m-0 ml-6 mt-2 list-none space-y-1 border-l border-border pl-3">
                        <li v-for="view in activityViews" :key="view.id">
                            <NuxtLink
                                :to="activityViewPaths[view.id]"
                                :aria-current="route.path === activityViewPaths[view.id] ? 'page' : undefined"
                                :class="route.path === activityViewPaths[view.id] ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'"
                                class="flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors"
                                @click="emit('navigate')">
                                <Icon :icon="view.icon" class="size-4 shrink-0" aria-hidden="true" />
                                <span>{{ view.label }}</span>
                            </NuxtLink>
                        </li>
                    </ul>
                </li>
                <li>
                    <NuxtLink
                        to="/analysis"
                        :class="{ 'analysis-nav-active': isAnalysisPath(route.path) }"
                        class="nav-link flex items-center gap-3 px-3 py-3 rounded-lg"
                        @click="emit('navigate')">
                        <Icon icon="radix-icons:bar-chart" class="size-6 cursor-pointer" />
                        <span>Analysis</span>
                    </NuxtLink>
                    <NavigationSubmenu label="Analysis pages" :items="analysisItems" @navigate="emit('navigate')" />
                </li>
                <li>
                    <NuxtLink
                        to="/settings"
                        :class="{ 'settings-nav-active': isSettingsPath(route.path) }"
                        class="nav-link flex items-center gap-3 px-3 py-3 rounded-lg"
                        @click="emit('navigate')">
                        <Icon icon="radix-icons:mixer-horizontal" class="size-6 cursor-pointer" />
                        <span>Settings</span>
                    </NuxtLink>
                    <NavigationSubmenu label="Settings pages" :items="settingsItems" @navigate="emit('navigate')" />
                </li>
                <li class="pt-5">
                    <ModeToggle />
                </li>
                <li class="pt-5">
                    <button
                        class="w-full border border-border bg-background hover:bg-muted font-semibold py-2 px-4 rounded-lg transition-colors"
                        :disabled="logoutBusy" @click="emit('logout', false)">
                        Log out
                    </button>
                    <button
                        class="block mt-3 text-xs text-muted-foreground underline underline-offset-4 disabled:opacity-50" :class="{ 'mx-auto text-center': overlay }" :disabled="logoutBusy"
                        @click="emit('logout', true)">
                        Disconnect Strava account
                    </button>
                    <p v-if="logoutError" role="alert" class="mt-2 text-sm text-red-300">{{ logoutError }}</p>
                    <ClientOnly>
                        <FirestoreStatus :compact="overlay" />
                    </ClientOnly>
                </li>
                <li v-if="!overlay" class="mt-auto pt-6 text-xs text-muted-foreground">
                    <small>&copy; {{ new Date().getFullYear() }} Data Analysis Application</small>
                </li>
            </ul>
        </div>
    </nav>
</template>
<script setup lang="ts">
import { Icon } from '@iconify/vue';
import { computed } from 'vue';
import { activityViewPaths, isActivityPath } from '#shared/utils/activity-views';
import { analysisViews, isAnalysisPath, isAnalysisLogsPath } from '#shared/utils/analysis-views';
import { settingsViews, isSettingsPath, settingsViewFromPath } from '#shared/utils/settings-views';
import NavigationSubmenu from './NavigationSubmenu.vue';
import ModeToggle from '~/components/layout/ModeToggle.vue';
import { useDefaultActivityHref } from '~/composables/useDefaultActivityHref';
import FirestoreStatus from '~/components/layout/FirestoreStatus.vue';
import DefaultActivityViewEditor from '~/components/preferences/DefaultActivityViewEditor.vue';
import InterfacePreferencesStatus from '~/components/preferences/InterfacePreferencesStatus.vue';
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
const defaultViewLabel = computed(() => viewDefinitions[preferences.state.value.tabs.defaultView].label);
defineProps<{ logoutBusy: boolean; logoutError: string; overlay?: boolean }>();
const emit = defineEmits<{ navigate: []; logout: [disconnectStrava: boolean] }>();
</script>
<style scoped>
.nav-link:hover { background-color: hsl(var(--muted)); }
.nav-link { transition: background-color 150ms, color 150ms; }
.nav-link.router-link-exact-active,
.nav-link.analysis-nav-active,
.nav-link.settings-nav-active,
.nav-link.activity-nav-active {
    background-color: hsl(var(--primary) / 0.12);
    color: hsl(var(--primary));
    box-shadow: inset 3px 0 0 hsl(var(--primary));
}

a:focus-visible,
button:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: 3px;
}
</style>
