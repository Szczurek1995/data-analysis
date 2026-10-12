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
                <DialogContent size="sm">
                    <template #header>
                        <DialogHeader>
                            <DialogTitle>Navigation menu</DialogTitle>
                            <DialogDescription>Choose a page or manage your account.</DialogDescription>
                        </DialogHeader>
                    </template>
                    <NavigationContent
                        :logout-busy="logoutBusy" :logout-error="logoutError"
                        @navigate="mobileOpen = false" @logout="logoutHandler" />
                    <template #footer>
                        <DialogClose as-child><Button type="button" variant="outline">Close</Button></DialogClose>
                    </template>
                </DialogContent>
            </Dialog>
        </div>
    </div>
</template>
<script setup lang="ts">
import { Icon } from '@iconify/vue';
import { useMediaQuery } from '@vueuse/core';
import { Button } from '~/components/ui/button';
import { Dialog, DialogClose, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '~/components/ui/dialog';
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
