<template>
  <div>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </div>
</template>

<script setup>
import { useAppStore } from '~/utils/stores/app';
const {setIsAuth, setActivities} = useAppStore()

onMounted(async () => {
  const status = await $fetch('/api/strava/status')

  setIsAuth(status.authenticated);

  if (status.authenticated) {
    loadStoredActivities();
  } else {
    setActivities(null);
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