<template>
    <div>
        <div class="min-h-screen flex flex-col ">
            <Menu />
            <div class="sm:ml-64 min-h-screen flex flex-col">
                <div class="p-2 border-1 border-default border-dashed rounded-base flex-1">
                    <div class="rounded-lg border border-white/10 bg-white/5 shadow-2xl backdrop-blur p-5">
                        <slot />
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
<script setup>
import Menu from './partials/Menu.vue';
</script>