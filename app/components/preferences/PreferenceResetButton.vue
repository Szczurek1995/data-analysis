<script setup lang="ts">
import { computed } from 'vue';
import { RotateCcw } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import { hasCustomPreferences, preferenceResetPatch, type PreferenceResetScope } from '~/utils/preferences/interface-preferences';
const props = defineProps<{ scope: PreferenceResetScope }>();
const emit = defineEmits<{ reset: [] }>();
const prefs = useInterfacePreferences();
const visible = computed(() => hasCustomPreferences(prefs.state.value, props.scope));
const label = computed(() => props.scope === 'layout' ? 'Reset view to defaults' : props.scope === 'table' ? 'Reset columns' : 'Reset filters');
function reset() {
  if (!prefs.canEdit.value) return;
  prefs.update(preferenceResetPatch(props.scope), true);
  emit('reset');
}
</script>

<template>
  <Button v-if="visible" type="button" variant="outline" size="sm" class="shrink-0 px-0" :class="scope === 'layout' ? 'h-8 w-8' : 'h-9 w-9'" :aria-label="label" :title="label" :disabled="!prefs.canEdit.value" @click="reset">
    <RotateCcw class="size-4" aria-hidden="true" />
  </Button>
</template>
