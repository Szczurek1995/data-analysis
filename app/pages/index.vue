<template>
    <div class="container w-full max-w-none">
        <div class="flex items-center justify-between gap-4 flex-wrap">
            <h2 class="text-3xl font-semibold tracking-tight dark:text-white md:text-4xl mb-4">Activities</h2>
            <div class="flex flex-wrap gap-4 justify-start mb-4 mt-3">
                <Button variant="outline" :disabled="loading || !data.ready.value" @click="openHistoryDownload()">
                    <Icon icon="radix-icons:reload" class="size-4 cursor-pointer" />
                    Refresh older activities
                </Button>
                <Dialog v-model:open="dialogOpen">
                    <DialogTrigger v-if="activities.length > 0" as-child>
                        <Button variant="outline" :disabled="loading || !data.ready.value" @click="historyMode = false">
                            <Icon icon="radix-icons:download" class="size-6 cursor-pointer" />
                            Sync new activities
                        </Button>
                    </DialogTrigger>
                    <DialogContent class="sm:max-w-[425px]">
                        <DialogHeader>
                            <DialogTitle>{{ historyMode ? 'Refresh older activities' : 'Sync new activities' }}
                            </DialogTitle>
                        </DialogHeader>
                        <div class="grid gap-4">
                            <p v-if="!historyMode" class="text-sm">
                                Download all activities since the last sync. The first sync downloads your entire
                                available history.
                            </p>
                            <div v-else class="grid gap-3">
                                <p class="text-sm">Refresh the selected number of your most recent activities, including
                                    saved records. Your sync date and remaining history will not change.</p>
                                <Label for="quantity">Number of activities</Label>
                                <Input
                                    id="quantity" v-model="form.quantity" type="number" name="quantity" min="1"
                                    max="10000" step="1" />
                            </div>
                        </div>
                        <DialogFooter>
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
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </div>
        <ActivitiesMain v-if="activities.length > 0" />
        <div v-else>
            No activity, download from strava.

            <div class="mt-5">
                <Button
                    variant="outline" :disabled="loading || !data.ready.value"
                    @click="historyMode = false; dialogOpen = true">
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
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import { useAppStore } from '~/utils/stores/app';
import { useToast } from '~/composables/useToast';
import { Icon } from '@iconify/vue'

const appStore = useAppStore()
const data = useFirestoreData();
const { fetchActivities } = useStrava();
const { activities } = storeToRefs(appStore);
const { toast } = useToast();

const loading = ref(false);
const historyMode = ref(false);
const dialogOpen = ref(false);
const form = ref({
    quantity: 100
});
const validQuantity = computed(() => Number.isSafeInteger(Number(form.value.quantity)) && Number(form.value.quantity) >= 1 && Number(form.value.quantity) <= 10000);

definePageMeta({
    layout: 'default'
})

const openHistoryDownload = () => {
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
