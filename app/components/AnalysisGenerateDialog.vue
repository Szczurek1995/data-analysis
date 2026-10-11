<template>
    <Dialog v-model:open="dialogOpen">
        <DialogTrigger as-child>
            <Button v-if="hasActivities" class="absolute top-3 right-3 z-10 w-9 px-0 sm:static sm:z-auto sm:w-auto sm:px-4" type="button" aria-label="Generate analysis" title="Generate analysis"><Icon icon="radix-icons:magic-wand" aria-hidden="true" /><span class="hidden sm:inline">Generate analysis</span></Button>
        </DialogTrigger>
        <DialogScrollContent class="analysis-generation-dialog w-[calc(100%_-_1.5rem)] max-w-[760px] max-h-[90dvh] overflow-y-auto rounded-xl p-4 sm:p-6">
            <DialogHeader class="pr-6 text-left">
                <DialogTitle>Generate analysis</DialogTitle>
                <DialogDescription class="m-0">{{ hasHistory ? 'Your latest saved analysis will be used to keep the plan consistent.' : 'Choose your activities, goal and training schedule.' }}</DialogDescription>
            </DialogHeader>
            <div class="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                <fieldset class="min-w-0 rounded-xl border border-border p-4 sm:col-span-2">
                    <legend class="px-2 text-sm font-bold text-primary">Activities</legend>
                <div class="grid gap-3">
                    <Label for="activitySelectionMode">Activities to analyze</Label>
                    <Select v-model="form.activitySelectionMode" :disabled="loading">
                        <SelectTrigger id="activitySelectionMode"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="latest">Latest activities</SelectItem><SelectItem value="range">Date range</SelectItem></SelectContent>
                    </Select>
                    <template v-if="form.activitySelectionMode === 'latest'">
                        <Label for="activityLimit">Number of latest activities</Label>
                        <Input
                            id="activityLimit" v-model="form.activityLimit" type="number" min="1" max="100"
                            :disabled="loading" />
                    </template>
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
                <div class="grid gap-3">
                    <Label for="trainingGoal">Training goal</Label>
                    <Select v-model="form.trainingGoal" :disabled="loading">
                        <SelectTrigger id="trainingGoal"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem v-for="goal in TRAINING_GOALS" :key="goal.value" :value="goal.value">{{ goal.label }}</SelectItem></SelectContent>
                    </Select>
                </div>
                <div class="grid gap-3">
                    <Label>Distance</Label>
                    <div class="flex flex-wrap gap-2">
                        <Button
                            v-for="preset in DISTANCE_PRESETS" :key="preset.value"
                            :variant="form.distance === preset.value ? 'default' : 'outline'" :aria-pressed="form.distance === preset.value" size="sm" type="button"
                            :disabled="loading" class="text-xs"
                            @click="form.distance = preset.value; form.customDistance = ''">
                            {{ preset.label }}
                        </Button>
                        <Button
                            :variant="form.distance === 'custom' ? 'default' : 'outline'" :aria-pressed="form.distance === 'custom'" size="sm" type="button"
                            :disabled="loading" class="text-xs" @click="form.distance = 'custom'">
                            Custom
                        </Button>
                    </div>
                    <Input
                        v-if="form.distance === 'custom'" id="customDistance" v-model="form.customDistance"
                        type="text" name="customDistance" placeholder="e.g. 15km, 30km" :disabled="loading"
                        class="mt-1" />
                </div>
                <div class="grid gap-3">
                    <Label for="date">
                        Competition date
                    </Label>
                    <Popover>
                        <PopoverTrigger as-child>
                            <Button
                                id="date" variant="outline"
                                :class="cn('w-full min-w-0 justify-start text-left font-normal', !form.date && 'text-muted-foreground')"
                                :disabled="loading">
                                <CalendarIcon />
                                <span class="min-w-0 truncate">{{ form.date ? df.format(form.date.toDate(getLocalTimeZone())) : "Pick a date"
                                }}</span>
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent class="w-auto p-0" align="start">
                            <Calendar
                                :model-value="form.date ?? undefined" :default-placeholder="defaultPlaceholder"
                                layout="month-and-year" initial-focus :min-value="defaultPlaceholder"
                                :week-starts-on="0"
                                @update:model-value="(value) => { form.date = value instanceof CalendarDate ? value : null }" />
                        </PopoverContent>
                    </Popover>
                </div>
                </fieldset>
                <fieldset class="min-w-0 space-y-5 rounded-xl border border-border p-4">
                    <legend class="px-2 text-sm font-bold text-primary">Schedule</legend>
                <div class="grid gap-3">
                    <Label for="days">Days a week</Label>
                    <Input
                        id="days" v-model="form.days" type="number" name="days" default-value="1" :max="7" :min="1"
                        :disabled="form.daysAISuggestion || loading" />
                </div>
                <div class="grid gap-3">
                    <div class="flex items-start gap-3">
                        <Checkbox
                            id="daysAISuggestion" v-model="form.daysAISuggestion" :default-value="false"
                            :disabled="loading" />
                        <div class="grid">
                            <Label for="daysAISuggestion">Days a week - AI Suggestion</Label>
                            <p class="text-muted-foreground text-sm mt-1">
                                AI will adjust the number of days based on your activities.
                            </p>
                        </div>
                    </div>
                </div>
                <div class="grid gap-3">
                    <Label>Training days</Label>
                    <p class="text-muted-foreground text-xs -mt-1">Select which days you want to train</p>
                    <div class="flex flex-wrap gap-2">
                        <Button
                            v-for="day in WEEKDAYS" :key="day.value"
                            :variant="form.selectedDays.includes(day.value) ? 'default' : 'outline'" :aria-pressed="form.selectedDays.includes(day.value)" size="sm"
                            type="button" :disabled="loading" class="text-xs px-2.5"
                            @click="emit('toggle-day', day.value)">
                            {{ day.short }}
                        </Button>
                    </div>
                </div>
                <div v-if="form.selectedDays.length > 0" class="grid gap-3">
                    <Label>Long run day</Label>
                    <div class="flex flex-wrap gap-2">
                        <Button
                            v-for="day in WEEKDAYS.filter(d => form.selectedDays.includes(d.value))"
                            :key="day.value" :variant="form.longRunDay === day.value ? 'default' : 'outline'" :aria-pressed="form.longRunDay === day.value" size="sm"
                            type="button" :disabled="loading" class="text-xs px-2.5"
                            @click="form.longRunDay = form.longRunDay === day.value ? null : day.value">
                            {{ day.short }}
                        </Button>
                    </div>
                </div>
                </fieldset>
                <fieldset class="min-w-0 rounded-xl border border-border p-4 sm:col-span-2">
                    <legend class="px-2 text-sm font-bold text-primary">Additional instructions</legend>
                <div class="grid gap-3">
                    <Label for="description">
                        Instructions for your plan
                    </Label>
                    <Textarea
                        id="description" v-model="form.description"
                        placeholder="Tell us about your preferences, available time or anything else the plan should consider..." class="min-h-24" :disabled="loading" />
                </div>
                </fieldset>
            </div>
            <DialogFooter class="sticky -bottom-4 z-10 -mx-4 -mb-4 gap-2 border-t border-border bg-background px-4 py-4 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6">
                <DialogClose as-child><Button type="button" variant="outline" :disabled="loading">Cancel</Button></DialogClose>
                <Button type="button" :disabled="loading || !canGenerate" @click="emit('generate')"><Spinner v-if="loading" /><Icon v-else icon="radix-icons:magic-wand" aria-hidden="true" />{{ loading ? 'Generating analysis…' : 'Generate' }}</Button>
                <span v-if="loading" class="sr-only" role="status">Generating analysis…</span>
            </DialogFooter>
        </DialogScrollContent>
    </Dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Dialog, DialogClose, DialogScrollContent, DialogFooter, DialogHeader, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import ActivityDateRangePicker from '~/components/ActivityDateRangePicker.vue';
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { Icon } from '@iconify/vue';
import { CalendarIcon } from 'lucide-vue-next';
import { DateFormatter, getLocalTimeZone, today, CalendarDate } from '@internationalized/date';
import Calendar from '@/components/ui/calendar/Calendar.vue';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { WEEKDAYS, TRAINING_GOALS, DISTANCE_PRESETS, type Weekday } from '~/utils/types/types';
import type { AnalysisForm } from '~/utils/types/analysis-form';

const props = defineProps<{
    form: AnalysisForm;
    loading: boolean;
    hasActivities: boolean;
    hasHistory: boolean;
    selectedCount: number;
    canEditActivities: boolean;
    activitySelectionError: string;
    criteriaChangeOpen: boolean;
    canGenerate: boolean;
}>();
const dialogOpen = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{
    'update:form': [patch: Partial<AnalysisForm>];
    'toggle-day': [day: Weekday];
    'edit-activities': [];
    'keep-criteria': [];
    'overwrite-criteria': [];
    generate: [];
}>();
// Emit field patches; the page remains the sole owner of reactive form state.
const form = computed(() => new Proxy(props.form, {
    set(_target, key, value) {
        emit('update:form', { [key]: value });
        return true;
    },
}));
const defaultPlaceholder = today(getLocalTimeZone());
const df = new DateFormatter('en-GB', { dateStyle: 'short' });
</script>

<style scoped>
.analysis-generation-dialog p { margin-block: 0; }
</style>
