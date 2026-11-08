<template>
  <div class="min-w-0 space-y-5">
    <dl v-if="parameters.length" class="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-7">
      <div v-for="parameter in parameters" :key="parameter.label" class="min-w-0 rounded-xl border border-border bg-muted/40 p-3">
        <dt class="text-xs font-medium text-muted-foreground">{{ parameter.label }}</dt>
        <dd class="mt-1 text-sm font-semibold [overflow-wrap:anywhere]">{{ parameter.value }}</dd>
      </div>
    </dl>
    <div v-if="entry.description" class="rounded-xl border border-border p-4">
      <h3 class="m-0 text-sm font-semibold">Additional instructions</h3>
      <p class="mb-0 mt-2 whitespace-pre-wrap text-sm text-muted-foreground [overflow-wrap:anywhere]">{{ entry.description }}</p>
    </div>
    <ClientOnly>
      <div v-if="entry.analysis" lang="pl" class="analysis-reader min-w-0 border-t border-border pt-5" v-html="preparedHtml" />
    </ClientOnly>
    <PlanReview v-if="entry.proposedWorkouts?.length && entry.id" :key="entry.id" :proposals="entry.proposedWorkouts" :rejected-proposal-ids="entry.rejectedProposalIds" :source-id="entry.id" />
  </div>
</template>
<script setup lang="ts">
import { computed } from 'vue';
import type { AnalysisEntry } from '#shared/types/domain';
import { analysisParameters } from '~/utils/analysis/analysis-presentation';
import { prepareAnalysisHtml } from '~/utils/analysis/analysis-html';
import PlanReview from '../training/PlanReview.vue';
const props = defineProps<{ entry: AnalysisEntry }>();
const parameters = computed(() => analysisParameters(props.entry));
const preparedHtml = computed(() => prepareAnalysisHtml(props.entry.analysis));
</script>
<style scoped>
.analysis-reader { font-size: 1rem; line-height: 1.8; overflow-wrap: anywhere; color: hsl(var(--foreground)); }
.analysis-reader :deep(h1), .analysis-reader :deep(h2), .analysis-reader :deep(h3), .analysis-reader :deep(h4), .analysis-reader :deep(h5), .analysis-reader :deep(h6) { margin: 1.75rem 0 0.75rem; font-weight: 750; line-height: 1.35; letter-spacing: -0.02em; }
.analysis-reader :deep(h1), .analysis-reader :deep(h2) { font-size: 1.5rem; }
.analysis-reader :deep(h3) { font-size: 1.25rem; }
.analysis-reader :deep(h4), .analysis-reader :deep(h5), .analysis-reader :deep(h6) { font-size: 1.1rem; }
.analysis-reader :deep(> :first-child) { margin-top: 0; }
.analysis-reader :deep(p), .analysis-reader :deep(ul), .analysis-reader :deep(ol), .analysis-reader :deep(blockquote) { margin: 0.75rem 0 1rem; }
.analysis-reader :deep(ul), .analysis-reader :deep(ol) { padding-left: 1.5rem; }
.analysis-reader :deep(ul) { list-style: disc; }
.analysis-reader :deep(ol) { list-style: decimal; }
.analysis-reader :deep(li) { margin: 0.4rem 0; }
.analysis-reader :deep(blockquote) { border-left: 3px solid hsl(var(--primary)); padding: 0.5rem 1rem; background: hsl(var(--muted) / 0.5); }
.analysis-reader :deep(blockquote::before) { content: none; }
.analysis-reader :deep(a) { color: hsl(var(--primary)); text-decoration: underline; }
.analysis-reader :deep(pre) { max-width: 100%; overflow: auto; background: hsl(var(--muted)); color: inherit; padding: 1rem; border-radius: 0.75rem; }
.analysis-reader :deep(.analysis-table-scroll) { width: 100%; overflow-x: auto; margin: 1.25rem 0; border: 1px solid hsl(var(--border)); border-radius: 0.75rem; }
.analysis-reader :deep(.analysis-table-scroll:focus-visible) { outline: 2px solid hsl(var(--ring)); outline-offset: 2px; }
.analysis-reader :deep(table) { width: 100%; min-width: 36rem; border-collapse: collapse; font-size: 0.875rem; line-height: 1.65; }
.analysis-reader :deep(th), .analysis-reader :deep(td) { padding: 0.85rem 1rem; border-bottom: 1px solid hsl(var(--border)); text-align: left; vertical-align: top; }
.analysis-reader :deep(th) { background: hsl(var(--muted)); font-weight: 650; }
.analysis-reader :deep(tr:last-child td) { border-bottom: 0; }
.analysis-reader :deep(caption) { padding: 0.75rem; font-weight: 600; text-align: left; }
</style>
