<template>

    <aside
        class="overflow-hidden fixed top-0 left-0 z-40 w-64 h-full transition-transform -translate-x-full sm:translate-x-0 border-r border-white/10 bg-white/5 shadow-2xl backdrop-blur-sm"
        aria-label="Sidebar">
        <!-- Background glow -->
        <div class="pointer-events-none absolute inset-0">
            <div
                class="absolute -bottom-24 left-1/3 h-72 w-xl -translate-x-1/2 rounded-full bg-sky-500/20 blur-3xl"/>
            <div class="absolute inset-0 bg-linear-to-b from-white/0 via-white/0 to-slate-950"/>
        </div>
        <div class="relative h-full px-3 py-4 overflow-y-auto border-e border-default">
            <ul class="h-full flex flex-col p-0 font-medium list-none gap-3">
                <li>
                    <NuxtLink to="/" class="flex items-center px-2 py-1.5" active-class="active">
                        <img
src="/assets/images/logo.png" alt="Data Analysis Application"
                            class="h-12 w-12 object-contain" >
                        <span class="ms-3">
                            Data Analysis<br>Application
                        </span>
                    </NuxtLink>
                </li>
                <li class="pt-5">
                    <NuxtLink to="/" class="flex items-center px-2 py-1.5 hover:bg-black rounded hover:text-white">
                        <Icon icon="radix-icons:home" class="size-6 cursor-pointer"/>
                        <span class="ms-3">Activities</span>
                    </NuxtLink>
                </li>
                <li>
                    <NuxtLink to="/analysis" class="flex items-center px-2 py-1.5 hover:bg-black rounded hover:text-white">
                        <Icon icon="radix-icons:bar-chart" class="size-6 cursor-pointer"/>
                        <span class="ms-3">Analysis</span>
                    </NuxtLink>
                </li>
                <li>
                    <NuxtLink to="/settings" class="flex items-center px-2 py-1.5 hover:bg-black rounded hover:text-white">
                        <Icon icon="radix-icons:mixer-horizontal" class="size-6 cursor-pointer"/>
                        <span class="ms-3">Settings</span>
                    </NuxtLink>
                </li>
                <li class="pt-5">
                    <ModeToggle />
                </li>
                <li class="pt-5">
                    <button
class="bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded"
                        :disabled="logoutBusy" @click="logoutHandler()">
                        Log out
                    </button>
                    <button class="block mt-3 text-sm underline disabled:opacity-50" :disabled="logoutBusy" @click="logoutHandler(true)">
                        Disconnect Strava account
                    </button>
                    <p v-if="logoutError" role="alert" class="mt-2 text-sm text-red-300">{{ logoutError }}</p>
                    <ClientOnly>
                        <FirestoreStatus />
                    </ClientOnly>
                </li>
                <li class="mt-auto text-white">
                    <small>&copy; {{ new Date().getFullYear() }} Data Analysis Application</small>
                </li>
            </ul>
        </div>
    </aside>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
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

<style scoped>
    .router-link-active {
        background-color: #000;
        color: #fff;
    }
</style>
