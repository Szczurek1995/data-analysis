<template>
    <div>
        <div class="min-h-screen flex flex-col ">
            <Menu />
            <div class="sm:ml-64 min-h-screen flex flex-col">
                <div class="p-2 border-1 border-default border-dashed rounded-base flex-1">
                    <div class="relative rounded-lg border border-white/10 shadow-2xl p-5">
                        <div class="pointer-events-none sticky inset-0">
                            <div
                                class="absolute -top-24 left-1/2 h-72 w-[40rem] -translate-x-1/2 rounded-full bg-orange-500/20 blur-3xl">
                            </div>
                            <div
                                class="absolute top-24 left-0 h-72 w-[36rem] rounded-full bg-sky-500/20 blur-3xl">
                            </div>
                            <div
                                class="absolute top-24 right-0 h-72 w-[36rem] rounded-full bg-sky-500/20 blur-3xl">
                            </div>
                        </div>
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