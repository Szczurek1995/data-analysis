import type { ActivityModel } from '#shared/types/domain';
import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useAppStore = defineStore('appStore', () =>
{
    const isAuth = ref<boolean>(false);
    const newData = ref<boolean>(false);
    const activities = ref<ActivityModel[]>([]);

    function setIsAuth(newValue: boolean)
    {
        isAuth.value = newValue;
    }

    function setActivities(newValue: ActivityModel[])
    {
        activities.value = newValue;
    }

    function setNewData(newValue: boolean)
    {
        newData.value = newValue;
    }

    return {
        setIsAuth,
        setActivities,
        setNewData,
        activities,
        isAuth,
        newData
    };
});

export type AppStore = ReturnType<typeof useAppStore>;
