<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { useAppStore } from '~/utils/stores/app';
import ActivityCalendarPanel from './ActivityCalendarPanel.vue';
defineProps<{ active: boolean }>();
const { activities } = storeToRefs(useAppStore());
</script>
<template><ActivityCalendarPanel :activities="activities" :active="active" controls-target="#calendarControls" /></template>
