<template>
    <div class="container">
        <h2 class="mb-4">Activities</h2>
        <ActivitiesMain v-if="activities.length > 0" />
        <div v-else>
            No activity, download from strava.
        </div>
    </div>
</template>

<script setup lang="ts">
import { useAppStore } from '~/utils/stores/app';

const appStore = useAppStore()
const { setActivities } = useAppStore();
const { isAuth, activities } = storeToRefs(appStore);

definePageMeta({
    layout: 'default'
})

onMounted(async () => {
    if (isAuth.value) {
        loadStoredActivities();
    } else {
        setActivities([]);
    }
})

const loadStoredActivities = () => {
    const storedActivities = localStorage.getItem('strava_activities');

    if (storedActivities) {
        try {
            setActivities(JSON.parse(storedActivities));

        } catch (e) {
            console.error('Error parsing activities from localStorage:', e)
        }
    }
}
</script>
