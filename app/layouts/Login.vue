<template>
    <div class="min-h-screen flex flex-col bg-slate-950">
        <main class="flex-1">
            <slot />
        </main>
        <Footer />
    </div>
</template>
<script setup>
import Footer from './partials/Footer.vue';
</script>