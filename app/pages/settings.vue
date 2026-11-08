<template>
    <div class="container w-full max-w-none">
        <h2 class="text-3xl font-semibold tracking-tight dark:text-white md:text-4xl mb-4">Settings</h2>
        <TabsRoot v-model="activeTab" class="max-w-2xl space-y-4">
            <TabsList aria-label="Settings sections" class="inline-flex max-w-full items-center gap-1 rounded-lg bg-muted p-1">
                <TabsTrigger v-for="tab in tabs" :key="tab.value" :value="tab.value" class="inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium transition-colors hover:bg-background/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">{{ tab.label }}</TabsTrigger>
            </TabsList>
            <TabsContent v-show="activeTab === 'personalization'" value="personalization" force-mount class="focus-visible:outline-2 focus-visible:outline-ring">
                <PersonalizationSettings />
            </TabsContent>
            <TabsContent value="ai" class="focus-visible:outline-2 focus-visible:outline-ring">
                <AiModelSettings />
            </TabsContent>
            <TabsContent value="configuration" class="activity-card space-y-4 p-4 text-sm [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-ring sm:p-6">
            <h3 class="text-xl font-semibold">Configuration</h3>
            <p>This app runs locally. Configure your credentials in the <code>.env</code> file in the project folder,
                then restart the app.</p>
            <ul class="list-disc pl-5 space-y-2">
                <li><code>STRAVA_CLIENT_ID</code> and <code>STRAVA_CLIENT_SECRET</code>: your Strava application
                    credentials.</li>
                <li><code>GEMINI_API_KEY</code> or <code>OPENAI_API_KEY</code>: API keys for generating training plans. Choose your provider and model in the AI tab.</li>
                <li><code>NUXT_PUBLIC_FIREBASE_*</code>: your Firebase configuration.</li>
                <li><code>NUXT_FIREBASE_SERVICE_ACCOUNT_PATH</code>: the path to your private Firebase service account
                    file, stored outside this project. Not required with emulators.</li>
            </ul>
            <p>Use <code>.env.example</code> as a reference. See <code>README.en.md</code> and <code>FIREBASE.md</code>
                for setup instructions. Keep private credentials out of the browser and repository.</p>
            </TabsContent>
        </TabsRoot>
    </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { TabsRoot, TabsList, TabsTrigger, TabsContent } from 'reka-ui';
import PersonalizationSettings from '~/components/preferences/PersonalizationSettings.vue';
import AiModelSettings from '~/components/preferences/AiModelSettings.vue';
const route = useRoute();
const activeTab = ref(route.query.tab === 'ai' ? 'ai' : 'personalization');
const tabs = [{ value: 'personalization', label: 'Personalization' }, { value: 'ai', label: 'AI' }, { value: 'configuration', label: 'Configuration' }];
definePageMeta({ layout: 'default' });
useSeoMeta({ title: 'Settings' });
</script>
