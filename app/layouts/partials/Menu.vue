<template>

    <aside
        class="fixed top-0 left-0 z-40 w-64 h-full transition-transform -translate-x-full sm:translate-x-0 border-r-1 border-white/10 bg-white/5 shadow-2xl backdrop-blur"
        aria-label="Sidebar">
        <div class="h-full px-3 py-4 overflow-y-auto border-e border-default">
            <ul class="h-full flex flex-col p-0 font-medium list-none">
                <li>
                    <NuxtLink to="/">
                        <img src="/assets/images/logo.png" alt="Data Analysis Application"
                            class="h-12 w-12 object-contain" />
                    </NuxtLink>
                </li>
                <li>
                    <NuxtLink to="/" class="flex items-center px-2 py-1.5">
                        <Icon icon="radix-icons:home" class="size-6 cursor-pointer"></Icon>
                        <span class="ms-3">Activities</span>
                    </NuxtLink>
                </li>
                <li>
                    <NuxtLink to="/analysis" class="flex items-center px-2 py-1.5">
                        <Icon icon="radix-icons:bar-chart" class="size-6 cursor-pointer"></Icon>
                        <span class="ms-3">Analysis</span>
                    </NuxtLink>
                </li>
                <li>
                    <NuxtLink to="/configuration" class="flex items-center px-2 py-1.5">
                        <Icon icon="radix-icons:home" class="size-6 cursor-pointer"></Icon>
                        <span class="ms-3">Get<br><small>Activities/Analysis</small></span>
                    </NuxtLink>
                </li>
                <li>
                    <NuxtLink to="/settings" class="flex items-center px-2 py-1.5">
                        <Icon icon="radix-icons:layers" class="size-6 cursor-pointer"></Icon>
                        <span class="ms-3">Settings</span>
                    </NuxtLink>
                </li>
                <li class="pt-10">
                    <ModeToggle />
                </li>
                <li>
                    <button @click="logoutHandler()"
                        class="bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded">
                        Logout
                    </button>
                </li>
                <li class="mt-auto">
                    <small>&copy; {{ new Date().getFullYear() }} Data Analysis Application</small>
                </li>
            </ul>
        </div>
    </aside>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { useAppStore } from '~/utils/stores/app';

const appStore = useAppStore();

const { logout } = useStrava();
const logoutHandler = () => {
    appStore.setIsAuth(false);
    appStore.setActivities([]);

    logout();

    return navigateTo('/login', { redirectCode: 302 })
};
</script>