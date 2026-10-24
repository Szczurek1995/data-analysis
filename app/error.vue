<script setup lang="ts">
import { Button } from '@/components/ui/button';
defineProps<{
    error: {
        statusCode?: number;
        message?: string;
    }
}>()

const handleError = () => clearError({ redirect: '/' })
</script>

<template>
    <div class="error-page">
        <h1 v-if="error.statusCode === 404">404</h1>
        <h1 v-else>Error</h1>
        <p>{{ error.message || 'Something went wrong' }}</p>
        <Button type="button" @click="handleError">Go back home</Button>
    </div>
</template>

<style scoped>
.error-page {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 360px;
    text-align: center;
    padding: 2rem;
}

h1 {
    font-size: 4rem;
    margin-bottom: 1rem;
}

p {
    margin-bottom: 2rem;
    color: hsl(var(--muted-foreground));
}
</style>
