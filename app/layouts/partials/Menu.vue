<template>
    <div>
        <aside
            class="hidden sm:block overflow-hidden fixed top-0 left-0 z-40 w-64 h-full border-r border-border bg-card"
            aria-label="Sidebar">
            <NavigationContent :logout-busy="logoutBusy" :logout-error="logoutError" @logout="logoutHandler" />
        </aside>
        <div class="sm:hidden flex items-center justify-between gap-3 border-b border-border bg-card p-3">
            <Dialog v-model:open="mobileOpen">
                <DialogTrigger as-child>
                    <Button variant="outline" type="button">
                        <Icon icon="radix-icons:hamburger-menu" aria-hidden="true" />
                        Open menu
                    </Button>
                </DialogTrigger>
                <DialogContent
                    class="mobile-navigation-panel left-0 top-0 h-dvh w-72 max-w-[90vw] translate-x-0 translate-y-0 rounded-none sm:rounded-none p-0 pt-10 block overflow-y-auto">
                    <DialogTitle class="sr-only">Navigation menu</DialogTitle>
                    <DialogDescription class="sr-only">Choose a page or manage your account.</DialogDescription>
                    <NavigationContent
                        :logout-busy="logoutBusy" :logout-error="logoutError"
                        @navigate="mobileOpen = false" @logout="logoutHandler" />
                </DialogContent>
            </Dialog>
        </div>
    </div>
</template>
<script setup lang="ts">
import { Icon } from '@iconify/vue';
import { useMediaQuery } from '@vueuse/core';
import { Button } from '~/components/ui/button';
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from '~/components/ui/dialog';
import NavigationContent from './NavigationContent.vue';
const mobileOpen = ref(false);
const desktop = useMediaQuery('(min-width: 640px)');
const route = useRoute();
watch(desktop, (wide) => { if (wide) mobileOpen.value = false; });
watch(() => route.fullPath, () => { mobileOpen.value = false; });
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

<style>
.mobile-navigation-panel[data-state="open"] {
    animation: mobile-navigation-enter 200ms ease-out both;
}
.mobile-navigation-panel[data-state="closed"] {
    animation: mobile-navigation-exit 200ms ease-in both;
}
@keyframes mobile-navigation-enter {
    from { transform: translateX(-100%); }
    to { transform: translateX(0); }
}
@keyframes mobile-navigation-exit {
    from { transform: translateX(0); }
    to { transform: translateX(-100%); }
}
@media (prefers-reduced-motion: reduce) {
    .mobile-navigation-panel[data-state] { animation-duration: 1ms; }
}
</style>
