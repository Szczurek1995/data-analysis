<template>
    <div class="container">
        <div class="flex items-center justify-between gap-4">
            <h2 class="text-3xl font-semibold tracking-tight dark:text-white md:text-4xl mb-4">Activities</h2>
            <Button @click="restartLastSyncDate()" variant="outline" v-if="lastSync" :disabled="loading"
                class="ml-auto">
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
import { Icon } from '@iconify/vue'

const appStore = useAppStore()
const { setActivities } = useAppStore();
const { fetchActivities } = useStrava();
const { isAuth, activities } = storeToRefs(appStore);
const { setNewData } = appStore;

const loading = ref(false);
const lastSync = useCookie("strava_last_sync");
const dialogOpen = ref(false);
const form = ref({
    quantity: 0
});

definePageMeta({
    layout: 'default'
})

onMounted(async () => {
    if (isAuth.value) {
        loadStoredActivities();
    } else {
        setActivities([]);
    }
})

const loadStoredActivities = () => {
    const storedActivities = localStorage.getItem('strava_activities');

    if (storedActivities) {
        try {
            setActivities(JSON.parse(storedActivities));

        } catch (e) {
            console.error('Error parsing activities from localStorage:', e)
        }
    }
}

const restartLastSyncDate = () => {
    lastSync.value = null
}

const downloadActivities = async () => {
    loading.value = true
    const res = await fetchActivities({ page: 1, per_page: form.value.quantity || 50 })

    if (res.data && res.data.length > 0) {
        try {
            setActivities(res.data);

            localStorage.setItem('strava_activities', JSON.stringify(res.data))
            setNewData(true);

            loading.value = false;
            dialogOpen.value = false;
            form.value.quantity = 0;
            return navigateTo('/', { redirectCode: 302 })
        } catch (e) {
            console.error('Error saving activities to localStorage:', e)

            loading.value = false
        }
    }
}
</script>
