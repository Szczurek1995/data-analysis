import { computed } from 'vue';
import { activityViewPaths } from '#shared/utils/activity-views';

export function useDefaultActivityHref() {
  const preferences = useInterfacePreferences();
  return computed(() => activityViewPaths[preferences.state.value.tabs.defaultView]);
}
