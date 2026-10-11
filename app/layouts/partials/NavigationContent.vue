<template>
    <nav aria-label="Main navigation" class="h-full overflow-y-auto">
        <div class="relative min-h-full flex flex-col px-3 py-4 overflow-y-auto border-e border-default">
            <ul class="flex flex-1 flex-col p-0 font-medium list-none gap-3">
                <li>
                    <NuxtLink to="/" class="flex items-center px-2 py-1.5" active-class="" @click="emit('navigate')">
                        <img src="/logo.png" alt="Data Analysis Application" class="h-12 w-12 object-contain">
                        <span class="ms-3">
                            Data Analysis<br>Application
                        </span>
                    </NuxtLink>
                </li>
                <li class="pt-5">
                    <NuxtLink
                        to="/" class="flex items-center px-2 py-1.5 hover:bg-black rounded hover:text-white"
                        @click="emit('navigate')">
                        <Icon icon="radix-icons:home" class="size-6 cursor-pointer" />
                        <span class="ms-3">Activities</span>
                    </NuxtLink>
                </li>
                <li>
                    <NuxtLink
                        to="/analysis"
                        class="flex items-center px-2 py-1.5 hover:bg-black rounded hover:text-white"
                        @click="emit('navigate')">
                        <Icon icon="radix-icons:bar-chart" class="size-6 cursor-pointer" />
                        <span class="ms-3">Analysis</span>
                    </NuxtLink>
                </li>
                <li>
                    <NuxtLink
                        to="/settings"
                        class="flex items-center px-2 py-1.5 hover:bg-black rounded hover:text-white"
                        @click="emit('navigate')">
                        <Icon icon="radix-icons:mixer-horizontal" class="size-6 cursor-pointer" />
                        <span class="ms-3">Settings</span>
                    </NuxtLink>
                </li>
                <li class="pt-5">
                    <ModeToggle />
                </li>
                <li class="pt-5">
                    <button
                        class="bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded"
                        :disabled="logoutBusy" @click="emit('logout', false)">
                        Log out
                    </button>
                    <button
                        class="block mt-3 text-sm underline disabled:opacity-50" :disabled="logoutBusy"
                        @click="emit('logout', true)">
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
    </nav>
</template>
<script setup lang="ts">
import { Icon } from '@iconify/vue';
import ModeToggle from '~/components/ModeToggle.vue';
import FirestoreStatus from '~/components/FirestoreStatus.vue';
defineProps<{ logoutBusy: boolean; logoutError: string }>();
const emit = defineEmits<{ navigate: []; logout: [disconnectStrava: boolean] }>();
</script>
<style scoped>
.router-link-exact-active {
    background-color: #000;
    color: #fff;
}

a:focus-visible,
button:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: 3px;
}
</style>
