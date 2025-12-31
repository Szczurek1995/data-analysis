<template>
    <div class="container">
        <h2 class="mb-4">Get Activities</h2>
        <Configurator v-model:analysis="analysis" />

        <template v-if="analysis">
            <div v-html="analysis" class="analysis-content mt-5"></div>
        </template>
    </div>
</template>
<script setup lang="ts">
const analysis = ref('');
</script>

<style scoped>
.analysis-content {
    max-height: 400px;
    overflow: auto;
}
</style>