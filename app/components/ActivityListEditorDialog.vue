<template>
    <Dialog v-model:open="open">
        <DialogScrollContent class="max-w-5xl max-h-[85vh] overflow-y-auto py-8">
            <DialogHeader>
                <DialogTitle>Edit activity list</DialogTitle>
                <DialogDescription>Select the activities that should be sent to the analysis.</DialogDescription>
            </DialogHeader>
            <div class="flex items-center justify-between gap-3">
                <p class="text-sm text-muted-foreground">{{ activities.length - excludedIds.length }} selected of {{
                    activities.length }}</p>
                <div class="flex gap-2">
                    <Button type="button" variant="outline" size="sm" @click="emit('update:excludedIds', [])">Select
                        all</Button>
                    <Button type="button" variant="outline" size="sm"
                        @click="emit('update:excludedIds', activities.map((activity) => activity.id))">Clear
                        all</Button>
                </div>
            </div>
            <div class="overflow-x-auto border rounded-md">
                <table class="w-full text-sm">
                    <thead class="bg-muted/50">
                        <tr>
                            <th class="p-3 text-left">Include</th>
                            <th class="p-3 text-left">Name</th>
                            <th class="p-3 text-left">Type</th>
                            <th class="p-3 text-left">Date</th>
                            <th class="p-3 text-left">Time</th>
                            <th class="p-3 text-left">Distance</th>
                            <th class="p-3 text-left">Pace</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="activity in activities" :key="activity.id" class="border-t">
                            <td class="p-3">
                                <Checkbox :model-value="!excludedIds.includes(activity.id)"
                                    @update:model-value="(value) => toggleDraftActivity(activity.id, value)" />
                            </td>
                            <td class="p-3 font-medium">{{ activity.name }}</td>
                            <td class="p-3">{{ activity.type || activity.sport_type }}</td>
                            <td class="p-3">{{ new Date(activity.start_date).toLocaleDateString('en-GB') }}</td>
                            <td class="p-3">{{ formatActivityTime(activity) }}</td>
                            <td class="p-3">{{ distanceComputed(activity.distance) }} km</td>
                            <td class="p-3">{{ activity.type === 'Run' ? calculatePace(activity) : '-' }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <DialogFooter class="sticky -bottom-8 z-10 -mx-6 -mb-8 gap-2 border-t bg-background px-6 py-4">
                <Button type="button" variant="outline" @click="open = false">Cancel</Button>
                <Button type="button" :disabled="activities.length === excludedIds.length" @click="emit('apply')">Apply
                    changes</Button>
            </DialogFooter>
        </DialogScrollContent>
    </Dialog>
</template>

<script setup lang="ts">
import { Dialog, DialogScrollContent, DialogFooter, DialogHeader, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import type { ActivityModel } from '~/utils/types/types';
import { calculatePace, distanceComputed } from '~/utils/ui';

const props = defineProps<{ activities: ActivityModel[]; excludedIds: number[] }>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{
    'update:excludedIds': [ids: number[]];
    apply: [];
}>();
function toggleDraftActivity(id: number, checked: boolean | 'indeterminate') {
    emit('update:excludedIds', checked === true
        ? props.excludedIds.filter((item) => item !== id)
        : [...new Set([...props.excludedIds, id])]);
}
function formatActivityTime(activity: ActivityModel): string {
    const seconds = activity.moving_time || activity.elapsed_time;
    return seconds ? new Date(seconds * 1000).toISOString().slice(11, 19) : '-';
}
</script>
