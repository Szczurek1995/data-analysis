<template>
    <nav aria-label="Main navigation" class="h-full overflow-y-auto">
        <div class="relative min-h-full flex flex-col px-4 py-6 overflow-y-auto">
            <ul class="flex flex-1 flex-col p-0 font-medium list-none gap-3">
                <li>
                    <NuxtLink to="/" aria-label="Data Analysis Application" class="flex items-center px-2 py-1.5" active-class="brand-link" exact-active-class="brand-link" @click="emit('navigate')">
                        <img src="/logo.png" alt="Data Analysis Application" class="h-12 w-12 object-contain">
                        <span class="ms-3">
                            Data Analysis<br>Application
                        </span>
                    </NuxtLink>
                </li>
                <li class="pt-5">
                    <NuxtLink
                        to="/" :aria-current="isActivityPath(route.path) ? 'page' : undefined" :class="{ 'activity-nav-active': isActivityPath(route.path) }" class="nav-link flex items-center gap-3 px-3 py-3 rounded-lg"
                        @click="emit('navigate')">
                        <Icon icon="radix-icons:home" class="size-6 cursor-pointer" />
                        <span>Activities</span>
                    </NuxtLink>
                </li>
                <li>
                    <NuxtLink
                        to="/analysis"
                        class="nav-link flex items-center gap-3 px-3 py-3 rounded-lg"
                        @click="emit('navigate')">
                        <Icon icon="radix-icons:bar-chart" class="size-6 cursor-pointer" />
                        <span>Analysis</span>
                    </NuxtLink>
                </li>
                <li>
                    <NuxtLink
                        to="/settings"
                        class="nav-link flex items-center gap-3 px-3 py-3 rounded-lg"
                        @click="emit('navigate')">
                        <Icon icon="radix-icons:mixer-horizontal" class="size-6 cursor-pointer" />
                        <span>Settings</span>
                    </NuxtLink>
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
                        class="block mt-3 text-xs text-muted-foreground underline underline-offset-4 disabled:opacity-50" :disabled="logoutBusy"
                        @click="emit('logout', true)">
                        Disconnect Strava account
                    </button>
                    <p v-if="logoutError" role="alert" class="mt-2 text-sm text-red-300">{{ logoutError }}</p>
                    <ClientOnly>
                        <FirestoreStatus />
                    </ClientOnly>
                </li>
                <li class="mt-auto pt-6 text-xs text-muted-foreground">
                    <small>&copy; {{ new Date().getFullYear() }} Data Analysis Application</small>
                </li>
            </ul>
        </div>
    </nav>
</template>
<script setup lang="ts">
import { Icon } from '@iconify/vue';
import { isActivityPath } from '#shared/utils/activity-views';
import ModeToggle from '~/components/ModeToggle.vue';
import FirestoreStatus from '~/components/FirestoreStatus.vue';
const route = useRoute();
defineProps<{ logoutBusy: boolean; logoutError: string }>();
const emit = defineEmits<{ navigate: []; logout: [disconnectStrava: boolean] }>();
</script>
<style scoped>
.nav-link:hover { background-color: hsl(var(--muted)); }
.nav-link { transition: background-color 150ms, color 150ms; }
.nav-link.router-link-exact-active,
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
