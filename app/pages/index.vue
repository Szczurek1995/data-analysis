<template>
    <div class="container w-full max-w-none">
        <div class="mb-6 flex items-center justify-between gap-4 flex-wrap">
            <div class="min-w-0">
                <h2 class="my-0 text-3xl font-extrabold tracking-tight md:text-4xl">Activities</h2>
                <p class="my-0 mt-2 text-sm text-muted-foreground">Your activities, your progress. Every session counts.</p>
            </div>
            <Dialog v-model:open="dialogOpen">
                <ResponsivePageActions>
                    <Button size="icon" class="shrink-0 border border-transparent p-0 sm:w-auto sm:px-4" type="button" aria-label="Sync new activities" title="Sync new activities" aria-haspopup="dialog" aria-controls="activity-download-dialog" :disabled="loading || !data.ready.value" @click="openSyncDownload($event)">
                        <Icon icon="radix-icons:download" class="size-4" aria-hidden="true" />
                        <span class="hidden sm:inline">Sync new activities</span>
                    </Button>
                    <Button size="icon" class="shrink-0 p-0 sm:w-auto sm:px-4" type="button" variant="outline" aria-label="Refresh older activities" title="Refresh older activities" aria-haspopup="dialog" aria-controls="activity-download-dialog" :disabled="loading || !data.ready.value" @click="openHistoryDownload($event)">
                        <Icon icon="radix-icons:reload" class="size-4" aria-hidden="true" />
                        <span class="hidden sm:inline">Refresh older activities</span>
                    </Button>
                </ResponsivePageActions>
                <DialogContent id="activity-download-dialog" size="sm" @close-auto-focus="restoreDownloadFocus">
                    <template #header>
                    <DialogHeader>
                        <DialogTitle>{{ historyMode ? 'Refresh older activities' : 'Sync new activities' }}
                        </DialogTitle>
                    </DialogHeader>
                    </template>
                    <div class="grid gap-4">
                        <p v-if="!historyMode" class="text-sm">
                            Download new activities and refresh the 30 days before your latest saved activity. The first sync downloads your entire
                            available history.
                        </p>
                        <div v-else class="grid gap-3">
                            <p class="text-sm">Refresh the selected number of your most recent activities, including
                                saved records. Your sync date and remaining history will not change.</p>
                            <FormField id="quantity" v-slot="{ controlAttrs }" label="Number of activities"><Input v-bind="controlAttrs" v-model="form.quantity" type="number" name="quantity" min="1" max="10000" step="1" /></FormField>
                        </div>
                    </div>
                    <template #footer>
                        <DialogClose as-child>
                            <Button variant="outline" :disabled="loading">
                                Cancel
                            </Button>
                        </DialogClose>
                        <Button
                            type="submit"
                            :disabled="loading || !data.ready.value || (historyMode && !validQuantity)"
                            @click="downloadActivities">
                            <Spinner v-if="loading" />
                            <Icon v-else icon="radix-icons:download" class="size-6 cursor-pointer" />
                            Download
                        </Button>
                    </template>
                </DialogContent>
            </Dialog>
        </div>
        <TrainingMatchSuggestions />
        <ActivitiesMain v-if="showActivityViews && (route.path !== '/' || interfacePrefs.loaded.value)" />
        <p v-else-if="activities.length > 0 && !interfacePrefs.loadError.value" class="text-sm text-muted-foreground" role="status">Loading your preferences…</p>
        <InterfacePreferencesStatus v-else-if="interfacePrefs.loadError.value" />
        <div v-else>
            No activity, download from strava.

            <div class="mt-5">
                <Button
                    variant="outline" :disabled="loading || !data.ready.value"
                    @click="openSyncDownload($event)">
                    <Icon icon="radix-icons:download" class="size-6 cursor-pointer" />
                    Sync activities
                </Button>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import FormField from '~/components/shared/FormField.vue'
import { Spinner } from '@/components/ui/spinner'
import { useAppStore } from '~/stores/app';
import { useToast } from '~/composables/useToast';
import { Icon } from '@iconify/vue'
import { activityEntryPath } from '~/utils/preferences/interface-preferences';
import ResponsivePageActions from '~/components/shared/ResponsivePageActions.vue';
import { activityViewFromPath, type ActivityView } from '#shared/utils/activity-views';

const appStore = useAppStore()
const data = useFirestoreData();
const interfacePrefs = useInterfacePreferences();
const route = useRoute();
const viewTitles: Record<ActivityView, string> = {
    table: 'Activities - Table',
    calendar: 'Activities - Calendar',
    charts: 'Activities - Charts',
    custom: 'Activities - Custom Dashboard',
};
useSeoMeta({
    title: () => route.path === '/' ? 'Activities' : viewTitles[activityViewFromPath(route.path)],
});
watch([() => route.path, interfacePrefs.loaded], ([path, loaded]) => {
    if (loaded && path === '/') void navigateTo(activityEntryPath(path, interfacePrefs.state.value), { replace: true });
}, { immediate: true });
const { fetchActivities } = useStrava();
const { activities } = storeToRefs(appStore);
const showActivityViews = computed(() => activities.value.length > 0 || data.training.workouts.value.length > 0 || route.path === '/activities/calendar');
const { toast } = useToast();

const downloadTrigger = shallowRef<HTMLElement | null>(null);
function rememberDownloadFocus(event?: MouseEvent) {
    downloadTrigger.value = event?.currentTarget instanceof HTMLElement ? event.currentTarget : null;
}
function restoreDownloadFocus(event: Event) {
    if (downloadTrigger.value?.getClientRects().length) {
        event.preventDefault();
        downloadTrigger.value.focus();
    }
}
function openSyncDownload(event?: MouseEvent) {
    rememberDownloadFocus(event);
    historyMode.value = false;
    dialogOpen.value = true;
}
const loading = ref(false);
const historyMode = ref(false);
const dialogOpen = ref(false);
const form = ref({
    quantity: 100
});
const validQuantity = computed(() => Number.isSafeInteger(Number(form.value.quantity)) && Number(form.value.quantity) >= 1 && Number(form.value.quantity) <= 10000);

definePageMeta({
    layout: 'default',
    key: 'activities',
    scrollToTop: (_to, from) => from.meta.key !== 'activities'
})

const openHistoryDownload = (event?: MouseEvent) => {
    rememberDownloadFocus(event);
    historyMode.value = true;
    dialogOpen.value = true;
}

const downloadActivities = async () => {
    if (!data.ready.value || loading.value || (historyMode.value && !validQuantity.value)) return;
    const refreshingHistory = historyMode.value;
    loading.value = true
    const res = await fetchActivities({ mode: refreshingHistory ? "history" : "sync", quantity: Number(form.value.quantity) })

    if (res.error) {
        const error = res.error;
        const statusCode = error?.statusCode || error?.status;
        let errorMsg = 'Failed to download activities from Strava.';

        if (statusCode === 401) {
            errorMsg = 'Session expired. Please log in again.';
        } else if (statusCode === 429) {
            errorMsg = 'Rate limit exceeded. Please try again later.';
        } else if ((statusCode ?? 0) >= 500) {
            errorMsg = 'Strava service is temporarily unavailable.';
        }

        toast({
            title: "Download failed",
            description: errorMsg,
            variant: "error",
        });

        loading.value = false;
        return;
    }

    if (res.data && res.data.length > 0) {
        try {
            await data.saveActivities(res.data, { advanceSync: !refreshingHistory });

            toast({
                title: refreshingHistory ? "History refreshed" : "Sync complete",
                description: `Saved ${res.data.length} activities.`,
                variant: "success",
            });

            loading.value = false;
            dialogOpen.value = false;
            return
        } catch {
            toast({
                title: "Storage error",
                description: "Could not save activities to Firestore. Please download them again.",
                variant: "error",
            });
            loading.value = false;
        }
    } else {
        toast({
            title: "No activities to download",
            description: refreshingHistory ? "Strava returned no activities." : "No activities were found to sync.",
            variant: "default",
        });
        loading.value = false;
        dialogOpen.value = false;
    }
}
</script>
