<template>
    <div class="relative flex min-h-screen min-w-0 flex-col">
        <Menu />
        <main class="min-w-0 flex-1 p-3 sm:p-6 lg:p-8" :class="sidebarCollapsed ? 'sm:ml-20' : 'sm:ml-20 xl:ml-64'">
            <div class="mx-auto w-full max-w-400 min-w-0"><slot /></div>
        </main>
        <footer class="border-t border-border p-4 text-center text-xs text-muted-foreground sm:ml-20" :class="sidebarCollapsed ? '' : 'xl:hidden'">
            &copy; {{ new Date().getFullYear() }} Data Analysis Application
        </footer>
    </div>
</template>
<script setup>
import Menu from './partials/Menu.vue';
import { useSidebarCollapsed } from '~/composables/useSidebarCollapsed';
const sidebarCollapsed = useSidebarCollapsed();
</script>
