<template>
    <div class="container">
        <h2 class="text-3xl font-semibold tracking-tight dark:text-white md:text-4xl mb-4">Settings</h2>
        <div class="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-md backdrop-blur mb-5">
            <div class="grid gap-4">
                <div class="grid gap-3">
                    <Label for="stravaclientid">
                        STRAVA CLIENT ID
                    </Label>
                    <Input id="stravaclientid" type="text" v-model="form.stravaclientid" />
                </div>
                <div class="grid gap-3">
                    <Label for="stravaclientsecret">
                        STRAVA CLIENT SECRET
                    </Label>
                    <Input id="stravaclientsecret" type="text" v-model="form.stravaclientsecret" />
                </div>
                <div class="grid gap-3">
                    <Label for="openaiapikey">
                        OPENAI API KEY
                    </Label>
                    <Input id="openaiapikey" type="text" v-model="form.openaiapikey" />
                </div>
                <div class="grid gap-3">
                    <Label for="geminiapikey">
                        GEMINI API KEY
                    </Label>
                    <Input id="geminiapikey" type="text" v-model="form.geminiapikey" />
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
