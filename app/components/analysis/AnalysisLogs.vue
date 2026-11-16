<script setup lang="ts">
import type { AnalysisAttempt, AnalysisAttemptFilters } from '#shared/types/analysis-attempt';
import { AI_PROVIDER_LABELS } from '#shared/types/ai';
import { attemptCanRetry, attemptDuration, attemptStatusLabel } from '~/utils/analysis/attempt-presentation';
import { formatAnalysisCreatedAt } from '~/utils/analysis/analysis-presentation';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '~/components/ui/select';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import FormField from '~/components/shared/FormField.vue';
import ActivityDateRangePicker from '~/components/activities/ActivityDateRangePicker.vue';
import { toLocalBoundary } from '~/utils/activities/activity-dates';
import { analysisViewPaths, analysisLogPath } from '#shared/utils/analysis-views';

const props = defineProps<{ busy: boolean }>();
const emit = defineEmits<{ retry: [attempt: AnalysisAttempt] }>();
const route = useRoute(), router = useRouter(), data = useFirestoreData();
const logs = useAnalysisAttempts(data.uid);
const status = ref('all'), provider = ref('all'), model = ref(''), from = ref(''), to = ref('');
const now = ref(Date.now());
let timer: ReturnType<typeof setInterval> | undefined;
const queryText = (key: string) => typeof route.query[key] === 'string' ? route.query[key] as string : '';
function filters(): AnalysisAttemptFilters {
  return { ...(['running', 'generated', 'failed', 'cancelled'].includes(queryText('status')) ? { status: queryText('status') as AnalysisAttemptFilters['status'] } : {}), ...(['gemini', 'openai'].includes(queryText('provider')) ? { provider: queryText('provider') as AnalysisAttemptFilters['provider'] } : {}), ...(queryText('model') ? { model: queryText('model') } : {}), ...(queryText('from') ? { from: toLocalBoundary(queryText('from')) ?? undefined } : {}), ...(queryText('to') ? { to: toLocalBoundary(queryText('to'), true) ?? undefined } : {}) };
}
async function applyFilters(clear = false) {
  await router.push({ path: analysisViewPaths.logs, query: { ...route.query, status: !clear && status.value !== 'all' ? status.value : undefined, provider: !clear && provider.value !== 'all' ? provider.value : undefined, model: !clear && model.value.trim() ? model.value.trim() : undefined, from: !clear && from.value ? from.value : undefined, to: !clear && to.value ? to.value : undefined } });
}
watch(() => [data.ready.value, data.uid.value, route.query.status, route.query.provider, route.query.model, route.query.from, route.query.to], () => {
  status.value = queryText('status') || 'all'; provider.value = queryText('provider') || 'all'; model.value = queryText('model'); from.value = toLocalBoundary(queryText('from')) ? queryText('from') : ''; to.value = toLocalBoundary(queryText('to')) ? queryText('to') : '';
  if (data.ready.value) void logs.load(filters());
}, { immediate: true });
onMounted(() => { timer = setInterval(() => { now.value = Date.now(); }, 15_000); });
onUnmounted(() => clearInterval(timer));
const retryDisabled = (attempt: AnalysisAttempt) => props.busy || !data.ready.value || !attemptCanRetry(attempt, now.value);
</script>

<template>
  <section class="min-w-0 space-y-4" aria-label="Analysis logs">
    <form class="activity-card grid min-w-0 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3" @submit.prevent="applyFilters()">
      <FormField v-slot="{ controlAttrs }" label="Status"><Select v-model="status"><SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem><SelectItem value="running">In progress / unknown</SelectItem><SelectItem value="generated">Generated</SelectItem><SelectItem value="failed">Failed</SelectItem><SelectItem value="cancelled">Cancelled</SelectItem></SelectContent></Select></FormField>
      <FormField v-slot="{ controlAttrs }" label="Provider"><Select v-model="provider"><SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All providers</SelectItem><SelectItem value="gemini">Gemini</SelectItem><SelectItem value="openai">OpenAI</SelectItem></SelectContent></Select></FormField>
      <FormField v-slot="{ controlAttrs }" label="Model ID (exact)"><Input v-bind="controlAttrs" v-model="model" maxlength="150" /></FormField>
      <div class="sm:col-span-2"><ActivityDateRangePicker v-model:start="from" v-model:end="to" /></div>
      <div class="flex flex-wrap items-end gap-2"><Button type="submit">Apply filters</Button><Button type="button" variant="outline" @click="applyFilters(true)">Clear filters</Button></div>
    </form>
    <div class="flex items-center justify-between gap-3"><p class="text-sm text-muted-foreground">Logs cannot be edited or deleted. Generation and result saving are tracked separately.</p><Button variant="outline" :disabled="logs.loading.value" @click="logs.load(filters())">Refresh logs</Button></div>

    <p v-if="logs.error.value" role="alert" class="text-sm text-destructive">{{ logs.error.value }} <Button variant="outline" @click="logs.load(filters())">Retry loading logs</Button></p>
    <p v-if="logs.loading.value" role="status">Loading analysis logs…</p>
    <p v-else-if="!logs.entries.value.length && !logs.error.value" class="activity-card p-6 text-muted-foreground">No analysis attempts match these filters. Only attempts made after logging was enabled appear here.</p>
    <article v-for="attempt in logs.entries.value" :key="attempt.id" class="activity-card min-w-0 space-y-3 p-4">
      <div class="flex flex-wrap items-center justify-between gap-3"><Button as-child variant="link" class="h-auto max-w-full px-0 whitespace-normal text-left"><NuxtLink :to="{ path: analysisLogPath(attempt.id), query: route.query }" :aria-label="'View log ' + attempt.id">{{ formatAnalysisCreatedAt(attempt.createdAt) }}</NuxtLink></Button><span class="text-sm font-semibold" :class="attempt.status === 'failed' ? 'text-destructive' : 'text-primary'">{{ attemptStatusLabel(attempt, now) }}</span></div>
      <p class="break-words text-sm">{{ AI_PROVIDER_LABELS[attempt.requestedAi.provider] }} · {{ attempt.requestedAi.model }} · {{ attemptDuration(attempt.durationMs) }}</p>
      <p v-if="attempt.error" class="text-sm text-muted-foreground">{{ attempt.error.message }}</p>
      <div class="flex flex-wrap items-center gap-3"><Button variant="outline" :disabled="retryDisabled(attempt)" @click="emit('retry', attempt)">Retry analysis</Button><span v-if="attempt.status === 'generated'" class="text-xs text-muted-foreground">{{ attempt.saveConfirmedAt ? 'Save previously confirmed' : 'Save not confirmed' }}</span><code class="break-all text-xs text-muted-foreground">{{ attempt.id }}</code></div>
    </article>
    <Button v-if="logs.nextCursor.value" variant="outline" :disabled="logs.loading.value" @click="logs.loadMore()">Load older attempts</Button>

  </section>
</template>
