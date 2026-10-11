<template>
    <div>
        <aside
            class="hidden sm:block overflow-hidden fixed top-0 left-0 z-40 w-64 h-full border-r border-white/10 bg-white/5 shadow-2xl backdrop-blur-sm"
            aria-label="Sidebar">
            <div class="pointer-events-none absolute inset-0">
                <div
                    class="absolute -bottom-24 left-1/3 h-72 w-xl -translate-x-1/2 rounded-full bg-sky-500/20 blur-3xl" />
                <div class="absolute inset-0 bg-linear-to-b from-white/0 via-white/0 to-slate-950" />
            </div>
            <NavigationContent :logout-busy="logoutBusy" :logout-error="logoutError" @logout="logoutHandler" />
        </aside>
        <div class="sm:hidden p-2">
            <Dialog v-model:open="mobileOpen">
                <DialogTrigger as-child>
                    <Button variant="outline" type="button">
                        <Icon icon="radix-icons:hamburger-menu" aria-hidden="true" />
                        Open menu
                    </Button>
                </DialogTrigger>
                <DialogContent
                    class="left-0 top-0 h-dvh w-72 max-w-[90vw] translate-x-0 translate-y-0 rounded-none sm:rounded-none p-0 pt-10 block overflow-y-auto">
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
