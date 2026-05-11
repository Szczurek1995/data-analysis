<template>
    <div class="container">
        <h2 class="text-3xl font-semibold tracking-tight dark:text-white md:text-4xl mb-4">Settings</h2>
        <div class="bg-white rounded-2xl border border-white/10 dark:bg-white/5 p-4 shadow-md backdrop-blur-sm mb-5">
            <div class="grid gap-4">
                <div class="grid gap-3">
                    <Label for="stravaclientid">
                        STRAVA CLIENT ID
                    </Label>
                    <Input
                        id="stravaclientid" v-model="form.stravaclientid" type="text"
                        class="dark:bg-slate-50/20 dark:border-white/10" />
                </div>
                <div class="grid gap-3">
                    <Label for="stravaclientsecret">
                        STRAVA CLIENT SECRET
                    </Label>
                    <Input
                        id="stravaclientsecret" v-model="form.stravaclientsecret" type="text"
                        class="dark:bg-slate-50/20 dark:border-white/10" />
                </div>
                <div class="grid gap-3">
                    <Label for="openaiapikey">
                        OPENAI API KEY
                    </Label>
                    <Input
                        id="openaiapikey" v-model="form.openaiapikey" type="text"
                        class="dark:bg-slate-50/20 dark:border-white/10" />
                </div>
                <div class="grid gap-3">
                    <Label for="geminiapikey">
                        GEMINI API KEY
                    </Label>
                    <Input
                        id="geminiapikey" v-model="form.geminiapikey" type="text"
                        class="dark:bg-slate-50/20 dark:border-white/10" />
                </div>

                <div>
                    <Button variant="outline">
                        Save
                    </Button>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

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
