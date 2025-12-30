<script setup lang="ts">
const props = defineProps<{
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
        <button @click="handleError">Go back home</button>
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
    color: #666;
}

button {
    padding: 0.5rem 1rem;
    background-color: #4CAF50;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    transition: background-color 0.3s;
}

button:hover {
    background-color: #45a049;
}
</style>