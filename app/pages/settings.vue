<template>
    <div class="container w-full max-w-none">
        <h2 class="text-3xl font-semibold tracking-tight dark:text-white md:text-4xl mb-4">Settings</h2>
        <div class="max-w-2xl space-y-4">
            <PersonalizationSettings v-show="activeSection === 'personalization'" />
            <AiModelSettings v-if="activeSection === 'ai'" />
            <section v-if="activeSection === 'configuration'" class="activity-card space-y-4 p-4 text-sm [overflow-wrap:anywhere] sm:p-6" aria-labelledby="configuration-heading">
            <h3 id="configuration-heading" class="text-xl font-semibold">Configuration</h3>
            <p>This app runs locally. Configure your credentials in the <code>.env</code> file in the project folder,
                then restart the app.</p>
            <ul class="list-disc pl-5 space-y-2">
                <li><code>STRAVA_CLIENT_ID</code> and <code>STRAVA_CLIENT_SECRET</code>: your Strava application
                    credentials.</li>
                <li><code>GEMINI_API_KEY</code> or <code>OPENAI_API_KEY</code>: API keys for generating training plans. Choose your provider and model on the AI settings page.</li>
                <li><code>NUXT_PUBLIC_FIREBASE_*</code>: your Firebase configuration.</li>
                <li><code>NUXT_FIREBASE_SERVICE_ACCOUNT_PATH</code>: the path to your private Firebase service account
                    file, stored outside this project. Not required with emulators.</li>
            </ul>
            <p>Use <code>.env.example</code> as a reference. See <code>README.en.md</code> and <code>FIREBASE.md</code>
                for setup instructions. Keep private credentials out of the browser and repository.</p>
            </section>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { settingsViewFromPath, settingsViews } from '#shared/utils/settings-views';
import PersonalizationSettings from '~/components/preferences/PersonalizationSettings.vue';
import AiModelSettings from '~/components/preferences/AiModelSettings.vue';
const route = useRoute();
const activeSection = computed(() => settingsViewFromPath(route.path));
definePageMeta({ layout: 'default', key: 'settings' });
useSeoMeta({ title: () => `${settingsViews.find(view => view.id === activeSection.value)!.label} - Settings` });
</script>
