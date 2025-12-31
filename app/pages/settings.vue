<template>
    <div class="container">
        <h2 class="mb-4">Settings</h2>
        <div class="mb-5">
            <label class="block uppercase tracking-wide text-xs font-bold mb-2" for="stravaclientid">
                STRAVA CLIENT ID
            </label>
            <input
                class="appearance-none block w-full text-black border rounded py-3 px-4 leading-tight focus:outline-none dark:bg-black dark:text-white"
                id="stravaclientid" type="text" v-model="form.stravaclientid">
        </div>
        <div class="mb-5">
            <label class="block uppercase tracking-wide text-xs font-bold mb-2" for="stravaclientsecret">
                STRAVA CLIENT SECRET
            </label>
            <input
                class="appearance-none block w-full text-dark border rounded py-3 px-4 leading-tight focus:outline-none dark:bg-black dark:text-white"
                id="stravaclientsecret" type="text" v-model="form.stravaclientsecret">
        </div>
        <div class="mb-5">
            <label class="block uppercase tracking-wide text-xs font-bold mb-2" for="openaiapikey">
                OPENAI API KEY
            </label>
            <input
                class="appearance-none block w-full text-black border rounded py-3 px-4 leading-tight focus:outline-none dark:bg-black dark:text-white"
                id="openaiapikey" type="text" v-model="form.openaiapikey">
        </div>
        <div class="mb-5">
            <label class="block uppercase tracking-wide text-xs font-bold mb-2" for="geminiapikey">
                GEMINI API KEY
            </label>
            <input
                class="appearance-none block w-full text-black border rounded py-3 px-4 leading-tight focus:outline-none dark:bg-black dark:text-white"
                id="geminiapikey" type="text" v-model="form.geminiapikey">
        </div>

        <div>
            <button class="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded mt-5">
                Save
            </button>
        </div>
    </div>
</template>

<script setup>
definePageMeta({
    layout: 'default'
})

const form = ref({
    stravaclientid: '',
    stravaclientsecret: '',
    openaiapikey: '',
    geminiapikey: ''
});
</script>
