<template>
    chart
</template>

<script setup lang="ts">
import { useAppStore } from '~/utils/stores/app';
const appStore = useAppStore();

const { activities } = storeToRefs(appStore);
</script>