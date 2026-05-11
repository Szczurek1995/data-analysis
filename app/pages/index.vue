<template>
    <div class="container w-full max-w-none">
        <div class="flex items-center justify-between gap-4 flex-wrap">
            <h2 class="text-3xl font-semibold tracking-tight dark:text-white md:text-4xl mb-4">Activities</h2>
            <div class="flex flex-wrap gap-4 justify-start mb-4 mt-3">
                <Button @click="restartLastSyncDate()" variant="outline" v-if="lastSync" :disabled="loading">
                    <Icon icon="radix-icons:reload" class="size-4 cursor-pointer"></Icon>
                    Restart the last sync date
                </Button>
                <Dialog v-model:open="dialogOpen">
                    <DialogTrigger as-child v-if="activities.length > 0">
                        <Button variant="outline">
                            <Icon icon="radix-icons:download" class="size-6 cursor-pointer"></Icon>
                            Download activities
                        </Button>
                    </DialogTrigger>
                    <DialogContent class="sm:max-w-[425px]">
                        <DialogHeader>
                            <DialogTitle>Download activities</DialogTitle>
                        </DialogHeader>
                        <div class="grid gap-4">
                            <div class="grid gap-3">
                                <Label for="quantity">Number of activities</Label>
                                <Input id="quantity" type="number" name="quantity" default-value="1"
                                    v-model="form.quantity" />
                            </div>
                        </div>
                        <DialogFooter>
                            <DialogClose as-child>
                                <Button variant="outline" :disabled="loading">
                                    Cancel
                                </Button>
                            </DialogClose>
                            <Button type="submit" :disabled="loading || form.quantity <= 0" @click="downloadActivities">
                                <Spinner v-if="loading" />
                                <Icon v-else icon="radix-icons:download" class="size-6 cursor-pointer"></Icon>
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
                <Button variant="outline" @click="dialogOpen = true">
                    <Icon icon="radix-icons:download" class="size-6 cursor-pointer"></Icon>
                    Download activities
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
const { setActivities } = useAppStore();
const { fetchActivities } = useStrava();
const { activities } = storeToRefs(appStore);
const { setNewData } = appStore;
const { toast } = useToast();

const loading = ref(false);
const lastSync = useCookie("strava_last_sync");
const dialogOpen = ref(false);
const form = ref({
    quantity: 100
});

definePageMeta({
    layout: 'default'
})

const restartLastSyncDate = () => {
    lastSync.value = null
}

const downloadActivities = async () => {
    loading.value = true
    const res = await fetchActivities({ page: 1, per_page: form.value.quantity || 50 })

    if (res.error) {
        const error = res.error as any;
        const statusCode = error?.statusCode || error?.status;
        let errorMsg = 'Failed to download activities from Strava.';

        if (statusCode === 401) {
            errorMsg = 'Session expired. Please log in again.';
        } else if (statusCode === 429) {
            errorMsg = 'Rate limit exceeded. Please try again later.';
        } else if (statusCode >= 500) {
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
            setActivities(res.data);
            localStorage.setItem('strava_activities', JSON.stringify(res.data))
            setNewData(true);

            toast({
                title: "Activities downloaded",
                description: `Successfully loaded ${res.data.length} activities.`,
                variant: "success",
            });

            loading.value = false;
            dialogOpen.value = false;
            form.value.quantity = 0;
            return navigateTo('/', { redirectCode: 302 })
        } catch (e) {
            toast({
                title: "Storage error",
                description: "Failed to save activities to local storage.",
                variant: "error",
            });
            loading.value = false;
        }
    } else {
        toast({
            title: "No new activities",
            description: "No activities found. Try resetting the last sync date first.",
            variant: "default",
        });
        loading.value = false;
        dialogOpen.value = false;
    }
}
</script>
