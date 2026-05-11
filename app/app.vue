<template>
    <NuxtLayout>
        <NuxtPage />
    </NuxtLayout>
    <Toast />
</template>

<script lang="ts" setup>
import { Toast } from '@/components/ui/toast';
import { useAppStore } from '~/utils/stores/app';
const { isAuth, setActivities } = useAppStore();

onMounted(async () => {
    if (isAuth) {
        loadStoredActivities();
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