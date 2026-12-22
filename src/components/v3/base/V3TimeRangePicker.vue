<template>
  <div class="v3-range" :class="{ 'is-custom': modelValue.preset === 'custom' }">
    <V3ModeSwitch class="v3-range__presets" :label="$t('V3.range.label')" :model-value="modelValue.preset" :options="presetOptions"
      @request-change="selectPreset" />
    <div v-if="modelValue.preset === 'custom'" class="v3-range__custom">
      <el-date-picker :model-value="modelValue.from" type="datetime" size="large" :clearable="false" format="YYYY/MM/DD HH:mm"
        :aria-label="$t('V3.range.from')" @update:model-value="setBoundary('from', $event)" />
      <span aria-hidden="true">–</span>
      <el-date-picker :model-value="modelValue.to" type="datetime" size="large" :clearable="false" format="YYYY/MM/DD HH:mm"
        :aria-label="$t('V3.range.to')" @update:model-value="setBoundary('to', $event)" />
    </div>
    <slot />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { TIME_PRESETS, resolveTimeRange } from '@/utils/v3TimeRange'
import V3ModeSwitch from './V3ModeSwitch.vue'

const props = defineProps({
  /** { preset, from: Date, to: Date }，見 utils/v3TimeRange.js */
  modelValue: { type: Object, required: true }
})
const emit = defineEmits(['update:modelValue'])

const { t } = useI18n({ useScope: 'global' })
const presetOptions = computed(() => TIME_PRESETS.map((preset) => ({ value: preset, label: t(`V3.range.${preset}`) })))

/** 切到自訂時，以目前的快選區間當起點 */
function selectPreset(preset) {
  emit('update:modelValue', { ...resolveTimeRange(props.modelValue), preset })
}

/** 起訖顛倒時，另一端跟著調整 */
function setBoundary(boundary, value) {
  const next = { ...props.modelValue, [boundary]: value }
  if (next.from > next.to) next[boundary === 'from' ? 'to' : 'from'] = value
  emit('update:modelValue', next)
}
</script>

<style lang="scss" scoped>
.v3-range {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--v3-gap-sm);
}

.v3-range__presets {
  flex: 0 1 460px;
}

.v3-range__custom {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;

  :deep(.el-date-editor) {
    --el-date-editor-width: 200px;
    height: var(--v3-touch);
  }
}
</style>
