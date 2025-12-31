<template>
    
    <aside class="fixed top-0 left-0 z-40 w-64 h-full transition-transform -translate-x-full sm:translate-x-0 border-r-1 border-white/10 bg-white/5 shadow-2xl backdrop-blur"
        aria-label="Sidebar">
        <div class="h-full px-3 py-4 overflow-y-auto border-e border-default">
            <ul class="h-full flex flex-col p-0 font-medium list-none">
                <li>
                    <img src="/assets/images/logo.png" alt="Data Analysis Application" class="h-12 w-12 object-contain" />
                </li>
                <li>
                    <a href="/" class="flex items-center px-2 py-1.5">
                        <svg class="shrink-0 w-6 h-6" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24"
                            height="24" fill="none" viewBox="0 0 24 24">
                            <path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                d="M10 6.025A7.5 7.5 0 1 0 17.975 14H10V6.025Z" />
                            <path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                d="M13.5 3c-.169 0-.334.014-.5.025V11h7.975c.011-.166.025-.331.025-.5A7.5 7.5 0 0 0 13.5 3Z" />
                        </svg>
                        <span class="ms-3">Dashboard</span>
                    </a>
                </li>
                <li>
                    <a href="/analysis" class="flex items-center px-2 py-1.5">
                        <svg class="shrink-0 w-6 h-6" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24"
                            height="24" fill="none" viewBox="0 0 24 24">
                            <path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                d="M15 5v14M9 5v14M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />
                        </svg>
                        <span class="ms-3">Analysis</span>
                    </a>
                </li>
                <li class="pt-10">
                    <ModeToggle />
                </li>
                <li>
                    <button @click="logoutHandler()"
                        class="bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded">
                        Wyloguj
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