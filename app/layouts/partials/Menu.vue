<template>
    <div class="sticky top-0 z-40 sm:static sm:z-auto">
        <Dialog v-model:open="menuOpen">
            <aside class="fixed top-0 left-0 z-40 hidden h-full w-20 overflow-hidden border-r border-border bg-card sm:block" :class="sidebarCollapsed ? '' : 'xl:w-64'" aria-label="Sidebar">
                <CompactNavigation ref="compactNavigation" :class="sidebarCollapsed ? '' : 'xl:hidden'" :logout-busy="logoutBusy" :logout-error="logoutError" :expand-label="wideScreen ? 'Expand menu' : 'Open full menu'" @expand="expandMenu" @logout="logoutHandler(false)" />
                <template v-if="!sidebarCollapsed">
                    <button ref="collapseButton" type="button" class="absolute top-1 right-1 z-10 hidden size-7 items-center justify-center rounded-md hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring xl:inline-flex" aria-label="Collapse menu" title="Collapse menu" @click="collapseMenu"><Icon icon="radix-icons:double-arrow-left" class="size-4" aria-hidden="true" /></button>
                    <NavigationContent class="hidden xl:block" :logout-busy="logoutBusy" :logout-error="logoutError" @logout="logoutHandler" />
                </template>
            </aside>
            <div class="flex items-center justify-between gap-3 border-b border-border bg-card p-3 sm:hidden">
                <NuxtLink :to="activityHref" aria-label="Data Analysis Application" class="inline-flex size-9 shrink-0 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-ring">
                    <img src="/logo.png?v=2" alt="" class="size-9 object-contain">
                </NuxtLink>
                <div class="ml-auto flex shrink-0 items-center gap-2">
                <div id="mobile-page-actions" class="flex items-center gap-2" />
                <DialogTrigger as-child>
                    <Button variant="outline" type="button" @click="rememberTrigger">
                        <Icon icon="radix-icons:hamburger-menu" aria-hidden="true" />
                        Open menu
                    </Button>
                </DialogTrigger>
                </div>
            </div>
            <DialogContent size="sm" @close-auto-focus="restoreMenuFocus">
                <template #header>
                    <DialogHeader>
                        <DialogTitle>Navigation menu</DialogTitle>
                        <DialogDescription>Choose a page or manage your account.</DialogDescription>
                    </DialogHeader>
                </template>
                <NavigationContent overlay :logout-busy="logoutBusy" :logout-error="logoutError" @navigate="menuOpen = false" @logout="logoutHandler" />
            </DialogContent>
        </Dialog>
    </div>
</template>
<script setup lang="ts">
import { Icon } from '@iconify/vue';
import { useMediaQuery } from '@vueuse/core';
import { Button } from '~/components/ui/button';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '~/components/ui/dialog';
import NavigationContent from './NavigationContent.vue';
import CompactNavigation from './CompactNavigation.vue';
import { nextTick, ref, shallowRef, watch } from 'vue';
import { useSidebarCollapsed } from '~/composables/useSidebarCollapsed';
import { useDefaultActivityHref } from '~/composables/useDefaultActivityHref';
const activityHref = useDefaultActivityHref();
const menuOpen = ref(false);
const sidebarCollapsed = useSidebarCollapsed();
const wideScreen = useMediaQuery('(min-width: 1280px)');
const menuTrigger = shallowRef<HTMLElement | null>(null);
const compactNavigation = ref<InstanceType<typeof CompactNavigation> | null>(null);
const collapseButton = ref<HTMLButtonElement | null>(null);
async function collapseMenu() {
    sidebarCollapsed.value = true;
    await nextTick();
    compactNavigation.value?.focusExpand();
}
function rememberTrigger(event: MouseEvent) { menuTrigger.value = event.currentTarget as HTMLElement; }
function expandMenu(event: MouseEvent) {
    if (wideScreen.value) {
        sidebarCollapsed.value = false;
        void nextTick(() => collapseButton.value?.focus());
    }
    else { rememberTrigger(event); menuOpen.value = true; }
}
function restoreMenuFocus(event: Event) {
    if (menuTrigger.value?.getClientRects().length) { event.preventDefault(); menuTrigger.value.focus(); }
}
const route = useRoute();
watch(wideScreen, (wide) => { if (wide) menuOpen.value = false; });
watch(() => route.fullPath, () => { menuOpen.value = false; });
const { logout } = useStrava();
const logoutBusy = ref(false);
const logoutError = ref("");
const logoutHandler = async (disconnectStrava = false) => {
    if (logoutBusy.value) return;
    if (disconnectStrava && !window.confirm("Revoke this app's access to your Strava account and log out? Signing in again will require authorization. To log out without disconnecting, use the Log out button.")) return;
    logoutBusy.value = true;
    logoutError.value = "";
    try {
        const result = await logout({ disconnectStrava });
        if (!result.success) logoutError.value = result.error ?? "Logout failed.";
    } finally {
        logoutBusy.value = false;
    }
};
</script>
