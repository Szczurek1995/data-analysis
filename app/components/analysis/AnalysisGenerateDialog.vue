<template>
    <Dialog :open="dialogOpen" @update:open="onOpenChange">
        <ResponsivePageActions v-if="hasActivities">
        <DialogTrigger as-child>
            <Button class="w-9 px-0 sm:w-auto sm:px-4" type="button" aria-label="Generate analysis" title="Generate analysis"><Icon icon="radix-icons:magic-wand" aria-hidden="true" /><span class="hidden sm:inline">Generate analysis</span></Button>
        </DialogTrigger>
        </ResponsivePageActions>
        <DialogContent size="lg" :dismissible="!loading">
            <template #header>
            <DialogHeader>
                <DialogTitle>Generate analysis</DialogTitle>
                <DialogDescription>{{ hasHistory ? 'Your latest saved analysis will be used to keep the plan consistent.' : 'Choose your activities, goal and training schedule.' }}</DialogDescription>
            </DialogHeader>
            </template>
            <div class="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                <p v-if="retryMessage" class="text-sm text-muted-foreground sm:col-span-2" role="status">{{ retryMessage }}</p>
                <div v-if="missingActivities" class="space-y-2 sm:col-span-2" role="alert"><p class="text-sm text-destructive">{{ missingActivities }} previously selected activities are unavailable. Review the remaining activity list before generating.</p><Button type="button" variant="outline" :disabled="loading" @click="emit('confirm-missing')">I reviewed the remaining activities</Button></div>
                <p class="text-sm text-muted-foreground sm:col-span-2" role="status">{{ aiMessage }} <span v-if="loading" aria-disabled="true">AI settings</span><NuxtLink v-else to="/settings/ai" class="text-primary underline underline-offset-4">AI settings</NuxtLink></p>
                <p class="text-sm text-muted-foreground sm:col-span-2">All selected sports inform your proposal for next week, together with your saved plan, completed activities, notes and effort. Review and approve the proposed workouts in the analysis before adding them to your calendar.</p>
                <fieldset class="min-w-0 rounded-xl border border-border p-4 sm:col-span-2">
                    <legend class="px-2 text-sm font-bold text-primary">Activities</legend>
                <div class="grid gap-3">
                    <FormField id="activitySelectionMode" v-slot="{ controlAttrs }" label="Activities to analyze">
                    <Select v-model="form.activitySelectionMode" :disabled="loading">
                        <SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="latest">Latest activities</SelectItem><SelectItem value="range">Date range</SelectItem></SelectContent>
                    </Select>
                    </FormField>
                    <FormField v-if="form.activitySelectionMode === 'latest'" id="activityLimit" v-slot="{ controlAttrs }" label="Number of latest activities">
                        <Input
                            v-bind="controlAttrs" v-model="form.activityLimit" type="number" min="1" max="100"
                            :disabled="loading" />
                    </FormField>
                    <template v-else>
                        <ActivityDateRangePicker
                            :start="form.activityRangeStart" :end="form.activityRangeEnd"
                            :disabled="loading" @update:start="form.activityRangeStart = $event"
                            @update:end="form.activityRangeEnd = $event" />
                    </template>
                    <p class="text-sm text-muted-foreground">
                        {{ selectedCount }} activities selected (maximum 100).
                    </p>
                    <Button
                        type="button" variant="outline" :disabled="loading || !canEditActivities"
                        @click="emit('edit-activities')">
                        Edit activity list ({{ selectedCount }})
                    </Button>
                    <p v-if="activitySelectionError" class="text-sm text-red-700 dark:text-red-400">{{ activitySelectionError }}</p>
                    <div
                        v-if="criteriaChangeOpen"
                        class="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
                        <p class="font-medium">Overwrite activity edits?</p>
                        <p class="mt-1 text-muted-foreground">Changing the automatic selection removes your manual
                            exclusions.</p>
                        <div class="mt-3 flex flex-wrap justify-end gap-2">
                            <Button type="button" size="sm" variant="outline" @click="emit('keep-criteria')">Keep
                                current criteria</Button>
                            <Button type="button" size="sm" @click="emit('overwrite-criteria')">Overwrite
                                changes</Button>
                        </div>
                    </div>
                </div>
                </fieldset>
                <fieldset class="min-w-0 space-y-5 rounded-xl border border-border p-4">
                    <legend class="px-2 text-sm font-bold text-primary">Goal</legend>
                <FormField id="trainingGoal" v-slot="{ controlAttrs }" label="Training goal" description="Choose Race preparation only when training for a specific competition. Other goals do not require a competition date.">
                    <Select v-model="form.trainingGoal" :disabled="loading">
                        <SelectTrigger v-bind="controlAttrs"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem v-for="goal in TRAINING_GOALS" :key="goal.value" :value="goal.value">{{ goal.label }}</SelectItem></SelectContent>
                    </Select>
                </FormField>
                <TrainingProfileFields v-if="form.trainingProfile" :model-value="form.trainingProfile" :race="form.trainingGoal === 'race'" :disabled="loading" @update:model-value="form.trainingProfile = $event" />
                <p v-if="profileError" role="alert" class="text-sm text-destructive">{{ profileError }}</p>
                <FormField v-if="form.trainingGoal === 'race'" id="date" v-slot="{ controlAttrs }" label="Competition date" description="Race preparation ends on this date. Next week's proposal never extends beyond race day." :error="eventDateError">
                    <DatePicker v-bind="controlAttrs" :model-value="form.date" :disabled="loading" :default-placeholder="defaultPlaceholder" :min-value="defaultPlaceholder" @update:model-value="form.date = $event" />
                </FormField>
                </fieldset>
                <fieldset class="min-w-0 space-y-5 rounded-xl border border-border p-4">
                    <legend class="px-2 text-sm font-bold text-primary">Schedule</legend>
                <FormField id="days" v-slot="{ controlAttrs }" label="Days a week">
                    <Input
                        v-bind="controlAttrs" v-model="form.days" type="number" name="days" default-value="1" :max="7" :min="1"
                        :disabled="form.daysAISuggestion || loading" />
                </FormField>
                <CheckboxField id="daysAISuggestion" v-model="form.daysAISuggestion" :disabled="loading" label="Days a week - AI Suggestion" description="AI chooses how many of your available days to use, based on your activities and recovery." />
                <FormField label="Available training days" group :description="form.daysAISuggestion ? 'Select at least one day when you can train. AI chooses how many of these days to use and spaces them for recovery.' : 'Select days when you can train. Choose at least the number in Days a week; AI selects that many days from this pool and spaces them for recovery.'" :error="scheduleError">
                    <div class="flex flex-wrap gap-2">
                        <Button
                            v-for="day in WEEKDAYS" :key="day.value"
                            :variant="form.selectedDays.includes(day.value) ? 'default' : 'outline'" :aria-pressed="form.selectedDays.includes(day.value)" size="sm"
                            type="button" :disabled="loading" class="text-xs px-2.5"
                            @click="emit('toggle-day', day.value)">
                            {{ day.short }}
                        </Button>
                    </div>
                </FormField>
                <FormField v-if="form.selectedDays.length > 0 && (form.trainingProfile?.primarySport === 'Run' || form.trainingProfile?.focus === 'triathlon')" label="Long run day" group>
                    <div class="flex flex-wrap gap-2">
                        <Button
                            v-for="day in WEEKDAYS.filter(d => form.selectedDays.includes(d.value))"
                            :key="day.value" :variant="form.longRunDay === day.value ? 'default' : 'outline'" :aria-pressed="form.longRunDay === day.value" size="sm"
                            type="button" :disabled="loading" class="text-xs px-2.5"
                            @click="form.longRunDay = form.longRunDay === day.value ? null : day.value">
                            {{ day.short }}
                        </Button>
                    </div>
                </FormField>
                </fieldset>
                <fieldset class="min-w-0 rounded-xl border border-border p-4 sm:col-span-2">
                    <legend class="px-2 text-sm font-bold text-primary">Additional instructions</legend>
                <FormField id="description" v-slot="{ controlAttrs }" label="Instructions for your plan">
                    <Textarea
                        v-bind="controlAttrs" v-model="form.description"
                        placeholder="Tell us about your preferences, available time or anything else the plan should consider..." :disabled="loading" />
                </FormField>
                </fieldset>
            </div>
            <template #footer>
                <DialogClose as-child><Button type="button" variant="outline" :disabled="loading">Cancel</Button></DialogClose>
                <Button v-if="loading && canCancel" type="button" variant="destructive" @click="emit('cancel')"><Icon icon="radix-icons:stop" aria-hidden="true" />Stop generation</Button>
                <Button type="button" :disabled="loading || !canGenerate" @click="emit('generate')"><Spinner v-if="loading" /><Icon v-else icon="radix-icons:magic-wand" aria-hidden="true" />{{ loading ? (canCancel ? 'Generating analysis…' : 'Saving analysis…') : 'Generate' }}</Button>
                <span v-if="loading" class="sr-only" role="status">{{ canCancel ? 'Generating analysis…' : 'Saving analysis…' }}</span>
            </template>
        </DialogContent>
    </Dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import ResponsivePageActions from '~/components/shared/ResponsivePageActions.vue';
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import ActivityDateRangePicker from '~/components/activities/ActivityDateRangePicker.vue';
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import FormField from '../shared/FormField.vue';
import CheckboxField from '../shared/CheckboxField.vue';
import { Textarea } from '@/components/ui/textarea';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { Icon } from '@iconify/vue';
import { getLocalTimeZone, today } from '@internationalized/date';
import DatePicker from '../shared/DatePicker.vue';
import TrainingProfileFields from '../training/TrainingProfileFields.vue';
import { WEEKDAYS, TRAINING_GOALS, type Weekday } from '#shared/types/domain';
import type { AnalysisForm } from '~/types/analysis';

const props = defineProps<{
    retryMessage?: string;
    missingActivities?: number;
    aiMessage: string;
    form: AnalysisForm;
    loading: boolean;
    canCancel: boolean;
    hasActivities: boolean;
    hasHistory: boolean;
    selectedCount: number;
    canEditActivities: boolean;
    activitySelectionError: string;
    profileError: string;
    eventDateError: string;
    scheduleError: string;
    criteriaChangeOpen: boolean;
    canGenerate: boolean;
}>();
const dialogOpen = defineModel<boolean>('open', { required: true });
function onOpenChange(open: boolean) {
    if (!open && props.loading) return;
    dialogOpen.value = open;
}
const emit = defineEmits<{
    'confirm-missing': [];
    'update:form': [patch: Partial<AnalysisForm>];
    'toggle-day': [day: Weekday];
    'edit-activities': [];
    'keep-criteria': [];
    'overwrite-criteria': [];
    generate: [];
    cancel: [];
}>();
// Emit field patches; the page remains the sole owner of reactive form state.
const form = computed(() => new Proxy(props.form, {
    set(_target, key, value) {
        emit('update:form', { [key]: value });
        return true;
    },
}));
const defaultPlaceholder = today(getLocalTimeZone());
</script>
