<template>
    <section class="relative overflow-hidden bg-slate-950">
        <!-- Background glow -->
        <div class="pointer-events-none absolute inset-0" v-motion-fade-visible-once :delay="150">
            <div
                class="absolute -top-24 left-1/2 h-72 w-[40rem] -translate-x-1/2 rounded-full bg-orange-500/20 blur-3xl">
            </div>
            <div
                class="absolute -bottom-24 left-1/3 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-sky-500/20 blur-3xl">
            </div>
            <div class="absolute inset-0 bg-gradient-to-b from-white/0 via-white/0 to-slate-950"></div>
        </div>

        <div class="relative mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 px-6 py-14 md:grid-cols-2 md:items-center md:py-20"
            v-motion :initial="{
                opacity: 0,
                y: 100,
            }" :enter="{
                opacity: 1,
                y: 0,
                transition: {
                    type: 'spring',
                    stiffness: '100',
                    delay: 100,
                },
            }">
            <!-- Left: Copy -->
            <div class="space-y-6">
                <div
                    class="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-white/80">
                    <span aria-hidden="true">🤖</span>
                    AI-powered training analysis • Secure Strava OAuth
                </div>

                <div class="space-y-4">
                    <h1 class="text-4xl font-semibold tracking-tight text-white md:text-5xl">
                        Train smarter with clear, practical Strava analytics
                    </h1>
                    <p class="max-w-xl text-base leading-relaxed text-white/70 md:text-lg">
                        Convert raw Strava activities into <span class="text-white/90">AI-interpreted insights</span>:
                        training load trends, intensity distribution, consistency signals, and clear
                        “what to do next”—without spreadsheets or guesswork.
                    </p>
                </div>

                <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <!-- OAuth entry point -->
                    <a href="/api/strava/auth"
                        class="inline-flex w-full items-center justify-center gap-3 rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                        v-motion :initial="{
                            scale: 1,
                        }" :visible="{
                            scale: 1,
                        }" :hovered="{
                            scale: 1.025,
                        }">
                        <span class="text-lg" aria-hidden="true">🏃‍♂️</span>
                        Continue with Strava
                        <span class="text-lg" aria-hidden="true">🚴</span>
                    </a>

                    <!-- <a href="/privacy"
                        class="inline-flex w-full items-center justify-center rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-white/90 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 sm:w-auto">
                        Learn about privacy
                    </a> -->
                </div>

                <div class="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-white/60">
                    <div class="flex items-center gap-2">
                        <span aria-hidden="true">⚡</span>
                        Fast dashboard
                    </div>
                    <div class="flex items-center gap-2">
                        <span aria-hidden="true">🤖</span>
                        AI-generated insights
                    </div>
                    <div class="flex items-center gap-2">
                        <span aria-hidden="true">🧠</span>
                        Actionable recommendations
                    </div>
                    <div class="flex items-center gap-2">
                        <span aria-hidden="true">🛡️</span>
                        Tokens stored securely
                    </div>
                </div>

                <div class="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
                    <div class="rounded-xl border border-white/10 bg-white/5 p-4" v-motion :initial="{
                        scale: 1,
                    }" :visible="{
                        scale: 1,
                    }" :hovered="{
                        scale: 1.075,
                    }">
                        <div class="text-lg" aria-hidden="true">📈</div>
                        <div class="mt-2 text-sm font-semibold text-white">Trends</div>
                        <div class="mt-1 text-xs leading-relaxed text-white/65">
                            Weekly load, pace, elevation, and consistency in one place.
                        </div>
                    </div>

                    <div class="rounded-xl border border-white/10 bg-white/5 p-4" v-motion :initial="{
                        scale: 1,
                    }" :visible="{
                        scale: 1,
                    }" :hovered="{
                        scale: 1.075,
                    }">
                        <div class="text-lg" aria-hidden="true">🎯</div>
                        <div class="mt-2 text-sm font-semibold text-white">Focus</div>
                        <div class="mt-1 text-xs leading-relaxed text-white/65">
                            AI analyzes intensity distribution and recovery patterns to highlight what matters most.
                        </div>
                    </div>

                    <div class="rounded-xl border border-white/10 bg-white/5 p-4" v-motion :initial="{
                        scale: 1,
                    }" :visible="{
                        scale: 1,
                    }" :hovered="{
                        scale: 1.075,
                    }">
                        <div class="text-lg" aria-hidden="true">🏁</div>
                        <div class="mt-2 text-sm font-semibold text-white">Milestones</div>
                        <div class="mt-1 text-xs leading-relaxed text-white/65">
                            Personal bests, streaks, and progress highlights.
                        </div>
                    </div>
                </div>
            </div>

            <!-- Right: Visual panel -->
            <div class="relative">
                <!-- Logo badge -->
                <div class="mb-4 flex items-center gap-3">
                    <div
                        class="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                        <img src="/assets/images/logo.png" alt="App logo" class="h-6 w-6 object-contain" />
                    </div>
                    <div class="leading-tight">
                        <div class="text-sm font-semibold text-white">Your Training Analyst</div>
                        <div class="text-xs text-white/60">Strava-powered activity insights</div>
                    </div>
                </div>

                <!-- Mock dashboard -->
                <div class="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-2xl backdrop-blur">
                    <div class="flex items-center justify-between">
                        <div class="text-sm font-semibold text-white/90">This week</div>
                        <div class="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
                            Last 7 days
                        </div>
                    </div>

                    <div class="mt-4 grid grid-cols-3 gap-3">
                        <div class="rounded-xl border border-white/10 bg-slate-950/40 p-3" v-motion-slide-visible-left
                            :delay="450">
                            <div class="text-xs text-white/60">Distance</div>
                            <div class="mt-1 text-lg font-semibold text-white">32.4 km</div>
                            <div class="mt-1 text-xs text-white/50">+8% vs last week</div>
                        </div>
                        <div class="rounded-xl border border-white/10 bg-slate-950/40 p-3" v-motion-fade :delay="450">
                            <div class="text-xs text-white/60">Time</div>
                            <div class="mt-1 text-lg font-semibold text-white">3h 12m</div>
                            <div class="mt-1 text-xs text-white/50">steady volume</div>
                        </div>
                        <div class="rounded-xl border border-white/10 bg-slate-950/40 p-3" v-motion-slide-visible-right
                            :delay="450">
                            <div class="text-xs text-white/60">Effort</div>
                            <div class="mt-1 text-lg font-semibold text-white">Moderate</div>
                            <div class="mt-1 text-xs text-white/50">balanced load</div>
                        </div>
                    </div>

                    <div class="mt-4 rounded-xl border border-white/10 bg-slate-950/40 p-3">
                        <div class="flex items-center justify-between" v-motion-fade :delay="475">
                            <div class="text-xs text-white/60">Training load trend</div>
                            <div class="text-xs text-white/50">7-day moving avg</div>
                        </div>

                        <!-- Simple faux chart -->
                        <div class="mt-3 flex h-24 items-end gap-2">
                            <div class="h-8 w-full rounded-md bg-white/10" v-motion :initial="fadeInInit"
                                :enter="fadeInEnter(350)">
                            </div>
                            <div class="h-10 w-full rounded-md bg-white/10" v-motion :initial="fadeInInit"
                                :enter="fadeInEnter(400)">
                            </div>
                            <div class="h-12 w-full rounded-md bg-white/10" v-motion :initial="fadeInInit"
                                :enter="fadeInEnter(450)">
                            </div>
                            <div class="h-16 w-full rounded-md bg-white/10" v-motion :initial="fadeInInit"
                                :enter="fadeInEnter(500)">
                            </div>
                            <div class="h-14 w-full rounded-md bg-white/10" v-motion :initial="fadeInInit"
                                :enter="fadeInEnter(550)">
                            </div>
                            <div class="h-20 w-full rounded-md bg-white/10" v-motion :initial="fadeInInit"
                                :enter="fadeInEnter(600)">
                            </div>
                            <div class="h-24 w-full rounded-md bg-orange-500/70" v-motion :initial="fadeInInit"
                                :enter="fadeInEnter(650)">
                            </div>
                        </div>

                        <div class="mt-3 grid grid-cols-2 gap-3">
                            <div class="rounded-lg border border-white/10 bg-white/5 p-3" v-motion-slide-visible-left
                                :delay="450">
                                <div class="text-xs text-white/60">Intensity split</div>
                                <div class="mt-2 flex items-center gap-2">
                                    <div class="h-2 w-full rounded-full bg-white/10">
                                        <div class="h-2 w-2/3 rounded-full bg-sky-500/60"></div>
                                    </div>
                                    <div class="text-xs text-white/70">Easy</div>
                                </div>
                                <div class="mt-2 flex items-center gap-2">
                                    <div class="h-2 w-full rounded-full bg-white/10">
                                        <div class="h-2 w-1/4 rounded-full bg-orange-500/70"></div>
                                    </div>
                                    <div class="text-xs text-white/70">Hard</div>
                                </div>
                            </div>

                            <div class="rounded-lg border border-white/10 bg-white/5 p-3" v-motion-slide-visible-right
                                :delay="450">
                                <div class="text-xs text-white/60">AI training recommendation</div>
                                <div class="mt-2 text-sm font-semibold text-white">
                                    Easy run + strides
                                </div>
                                <div class="mt-1 text-xs leading-relaxed text-white/60">
                                    Based on recent load, intensity balance, and recovery trends—generated by AI.
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3"
                        v-motion-fade :delay="475">
                        <div class="flex items-center gap-2 text-xs text-white/70">
                            <span aria-hidden="true">🤖</span>
                            AI-assisted analysis, not automated coaching
                        </div>
                        <div class="text-xs text-white/50">Disconnect anytime</div>
                    </div>
                </div>

                <!-- Decorative corner -->
                <div
                    class="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full border border-white/10 bg-white/5 blur-2xl">
                </div>
            </div>
        </div>
    </section>
</template>

<script setup lang="ts">
definePageMeta({
    layout: 'login'
})

const fadeInInit = ref({
    scale: 0,
})

function fadeInEnter(newDelay: number) {
    return {
        scale: 1,
        transition: {
            delay: newDelay,
        }
    }
}
</script>
