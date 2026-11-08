<script setup lang="ts">
import type { AnalysisAttempt, AnalysisAttemptDetail } from '#shared/types/analysis-attempt';
import type { AnalysisEntry } from '#shared/types/domain';
import { AI_PROVIDER_LABELS } from '#shared/types/ai';
import { analysisViewPaths } from '#shared/utils/analysis-views';
import { attemptCanRetry, attemptDuration, attemptOptionRows, attemptStageLabels, attemptStatusLabel } from '~/utils/analysis/attempt-presentation';
import { formatAnalysisCreatedAt } from '~/utils/analysis/analysis-presentation';
import { Button } from '~/components/ui/button';

const props = defineProps<{ id: string; busy: boolean }>();
const emit = defineEmits<{ retry: [attempt: AnalysisAttempt]; result: [entry: AnalysisEntry] }>();
const route = useRoute(), data = useFirestoreData(), store = useAppStore();
const history = useAnalysisAttempts(data.uid);
const detail = ref<AnalysisAttemptDetail | null>(null), detailLoading = ref(false), detailError = ref('');
const result = computed(() => detail.value?.result ?? null);
const now = ref(Date.now()), detailHeading = ref<HTMLElement | null>(null), detailTop = ref<HTMLElement | null>(null);
let epoch = 0;
let timer: ReturnType<typeof setInterval> | undefined;
async function loadDetail(refresh = false) {
  const version = ++epoch;
  if (!refresh) detail.value = null;
  detailError.value = ''; detailLoading.value = true;
  if (!data.ready.value || !data.uid.value) { detailLoading.value = false; return; }
  try {
    if (!/^[\w-]{1,100}$/.test(props.id)) throw new Error('Invalid ID');
    const value = await history.detail(props.id);
    if (version !== epoch) return;
    detail.value = value;
    if (!refresh) { await nextTick(); detailHeading.value?.focus({ preventScroll: true }); detailTop.value?.scrollIntoView({ block: 'start' }); }
  } catch { if (version === epoch) detailError.value = 'Could not load this analysis log. Please retry or return to the list.'; }
  finally { if (version === epoch) detailLoading.value = false; }
}
watch(() => [data.ready.value, data.uid.value, props.id], () => { void loadDetail(); }, { immediate: true });
onMounted(() => { timer = setInterval(() => {
  now.value = Date.now();
  if (detail.value?.attempt.status === 'running' && !attemptCanRetry({ ...detail.value.attempt, retryAvailable: true }, now.value) && !detailLoading.value) void loadDetail(true);
}, 15_000); });
onUnmounted(() => { clearInterval(timer); ++epoch; });
const rows = computed(() => detail.value ? attemptOptionRows(detail.value.attempt, detail.value.source) : []);
const activities = computed(() => {
  const available = new Map(store.activities.map(activity => [activity.id, activity]));
  return (detail.value?.attempt.selectedActivityIds ?? []).map(id => ({ id, activity: available.get(id) }));
});
const retryDisabled = (attempt: AnalysisAttempt) => props.busy || !data.ready.value || !attemptCanRetry(attempt, now.value);
</script>

<template>
  <div ref="detailTop" class="min-w-0 scroll-mt-24 space-y-4">
    <Button as-child variant="outline"><NuxtLink :to="{ path: analysisViewPaths.logs, query: route.query }">Back to logs</NuxtLink></Button>
    <section class="activity-card min-w-0 space-y-4 p-4 sm:p-6" aria-label="Attempt details">
      <h3 ref="detailHeading" tabindex="-1" class="scroll-mt-24 text-xl font-semibold focus-visible:outline-2 focus-visible:outline-ring">Attempt details</h3>
      <p v-if="detailLoading" role="status">Loading attempt…</p>
      <p v-if="detailError" role="alert">{{ detailError }} <Button variant="outline" @click="loadDetail()">Retry opening attempt</Button></p>
      <template v-if="detail">
        <p class="break-all text-sm">{{ detail.attempt.id }} · {{ attemptStatusLabel(detail.attempt, now) }} · {{ attemptDuration(detail.attempt.durationMs) }}</p>
        <p v-if="detail.attempt.actualAi" class="break-words text-sm">Actual model: {{ AI_PROVIDER_LABELS[detail.attempt.actualAi.provider] }} · {{ detail.attempt.actualAi.model }}</p>
        <p v-if="detail.attempt.status === 'running' && attemptStatusLabel(detail.attempt, now) === 'Result unknown'" class="text-sm text-muted-foreground">No final status was received. This does not confirm a model timeout. Retrying starts a new request.</p>
        <p v-if="detail.attempt.error" role="status" class="text-sm text-destructive">{{ detail.attempt.error.message }} Code: {{ detail.attempt.error.code }} · {{ attemptStageLabels[detail.attempt.error.stage] }}</p>
        <div class="flex flex-wrap items-center gap-3"><Button :disabled="retryDisabled(detail.attempt)" @click="emit('retry', detail.attempt)">Retry analysis</Button><Button v-if="result && detail.resultExists" variant="outline" @click="emit('result', result)">Open saved analysis</Button></div>
        <p v-if="detail.attempt.status === 'generated'" class="text-sm text-muted-foreground">{{ detail.resultExists ? 'Result is saved.' : detail.attempt.saveConfirmedAt ? 'Result was saved but is no longer available.' : 'Result saving is not confirmed. If an unsaved result is available, use Retry save instead of generating again.' }}</p>
        <h4 class="font-semibold">Options{{ detail.source ? ' — compared with source attempt' : '' }}</h4>
        <dl class="grid min-w-0 gap-3 sm:grid-cols-2"><div v-for="row in rows" :key="row.label" class="min-w-0 rounded-lg border border-border p-3" :class="row.changed ? 'border-primary' : ''"><dt class="text-xs text-muted-foreground">{{ row.label }}{{ row.changed ? ' · Changed' : '' }}</dt><dd class="m-0 mt-1 whitespace-pre-wrap break-words text-sm">{{ row.value }}</dd><dd v-if="row.changed" class="m-0 mt-2 break-words text-xs text-muted-foreground">Previously: {{ row.previous }}</dd></div></dl>
        <h4 class="font-semibold">Selected activities</h4>
        <ul class="space-y-1 text-sm"><li v-for="item in activities" :key="item.id">{{ item.id }} · {{ item.activity ? item.activity.name + ' · ' + formatAnalysisCreatedAt(item.activity.start_date) : 'Unavailable' }}</li></ul>
        <h4 class="font-semibold">Execution stages</h4>
        <ol class="space-y-2 text-sm"><li v-for="stage in detail.attempt.stages" :key="stage.name">{{ attemptStageLabels[stage.name] }} · {{ formatAnalysisCreatedAt(stage.startedAt) }} · {{ stage.finishedAt ? attemptDuration(stage.durationMs) : 'No completion confirmed' }}</li></ol>
      </template>
    </section>
  </div>
</template>
