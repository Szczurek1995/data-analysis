<template>
    <div class="container w-full max-w-none">
        <h2 class="text-3xl font-semibold tracking-tight dark:text-white md:text-4xl mb-4">Settings</h2>
        <div class="grid gap-4 max-w-2xl">
            <p>This app runs locally. Configure your credentials in the <code>.env</code> file in the project folder,
                then restart the app.</p>
            <ul class="list-disc pl-5 space-y-2">
                <li><code>STRAVA_CLIENT_ID</code> and <code>STRAVA_CLIENT_SECRET</code>: your Strava application
                    credentials.</li>
                <li><code>GEMINI_API_KEY</code>: your Gemini API key for generating training plans.</li>
                <li><code>NUXT_PUBLIC_FIREBASE_*</code>: your Firebase configuration.</li>
                <li><code>NUXT_FIREBASE_SERVICE_ACCOUNT_PATH</code>: the path to your private Firebase service account
                    file, stored outside this project. Not required with emulators.</li>
            </ul>
            <p>Use <code>.env.example</code> as a reference. See <code>README.en.md</code> and <code>FIREBASE.md</code>
                for setup instructions. Keep private credentials out of the browser and repository.</p>
        </div>
    </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'default' });
</script>
