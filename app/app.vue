<template>
    <NuxtLayout>
        <NuxtPage />
    </NuxtLayout>
    <Toast />
</template>

<script lang="ts" setup>
import { Toast } from '@/components/ui/toast';
import { useAppStore } from '~/stores/app';
useHead({
    titleTemplate: title => title ? `${title} | Data Analysis` : 'Data Analysis',
});
const appStore = useAppStore();
const data = useFirestoreData();
onMounted(() => {
    watch(() => appStore.isAuth, async (authenticated) => {
        if (authenticated) await data.initialize();
        else await data.disconnect();
    }, { immediate: true });
});
</script>
