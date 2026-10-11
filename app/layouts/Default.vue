<template>
    <div class="relative min-h-screen min-w-0">
        <Menu />
        <main class="sm:ml-64 min-w-0 min-h-screen p-3 sm:p-6 lg:p-8">
            <div class="mx-auto w-full max-w-400 min-w-0"><slot /></div>
        </main>
    </div>
</template>
<script setup>
import Menu from './partials/Menu.vue';
</script>
