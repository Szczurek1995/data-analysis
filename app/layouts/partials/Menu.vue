<template>

    <aside
        class="overflow-hidden fixed top-0 left-0 z-40 w-64 h-full transition-transform -translate-x-full sm:translate-x-0 border-r-1 border-white/10 bg-white/5 shadow-2xl backdrop-blur"
        aria-label="Sidebar">
        <!-- Background glow -->
        <div class="pointer-events-none absolute inset-0">
            <div
                class="absolute -bottom-24 left-1/3 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-sky-500/20 blur-3xl">
            </div>
            <div class="absolute inset-0 bg-gradient-to-b from-white/0 via-white/0 to-slate-950"></div>
        </div>
        <div class="relative h-full px-3 py-4 overflow-y-auto border-e border-default">
            <ul class="h-full flex flex-col p-0 font-medium list-none">
                <li>
                    <NuxtLink to="/" class="flex items-center px-2 py-1.5" activeClass="active">
                        <img src="/assets/images/logo.png" alt="Data Analysis Application"
                            class="h-12 w-12 object-contain" />
                        <span class="ms-3">
                            Data Analysis<br>Application
                        </span>
                    </NuxtLink>
                </li>
                <li class="pt-5">
                    <NuxtLink to="/" class="flex items-center px-2 py-1.5 hover:bg-black rounded hover:text-white">
                        <Icon icon="radix-icons:home" class="size-6 cursor-pointer"></Icon>
                        <span class="ms-3">Activities</span>
                    </NuxtLink>
                </li>
                <li>
                    <NuxtLink to="/analysis" class="flex items-center px-2 py-1.5 hover:bg-black rounded hover:text-white">
                        <Icon icon="radix-icons:bar-chart" class="size-6 cursor-pointer"></Icon>
                        <span class="ms-3">Analysis</span>
                    </NuxtLink>
                </li>
                <li>
                    <NuxtLink to="/configuration" class="flex items-center px-2 py-1.5 hover:bg-black rounded hover:text-white">
                        <Icon icon="radix-icons:download" class="size-6 cursor-pointer"></Icon>
                        <span class="ms-3">Get<br><small>Activities/Analysis</small></span>
                    </NuxtLink>
                </li>
                <li>
                    <NuxtLink to="/settings" class="flex items-center px-2 py-1.5 hover:bg-black rounded hover:text-white">
                        <Icon icon="radix-icons:mixer-horizontal" class="size-6 cursor-pointer"></Icon>
                        <span class="ms-3">Settings</span>
                    </NuxtLink>
                </li>
                <li class="pt-5">
                    <ModeToggle />
                </li>
                <li>
                    <button @click="logoutHandler()"
                        class="bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded">
                        Logout
                    </button>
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

<style scoped>
    .router-link-active {
        background-color: #000;
        color: #fff;
    }
</style>