<template>
  <div class="v3-log-toolbar">
    <slot />
    <V3TimeRangePicker v-if="hasRange" v-model="range" />
    <div class="v3-log-toolbar__actions">
      <V3Button variant="primary" icon="bi-search" :loading="loading" :disabled="disabled" @click="$emit('query')">{{ $t('V3.common.query') }}</V3Button>
      <V3Button v-if="exportable !== null" icon="bi-download" :disabled="!exportable || loading" @click="$emit('export')">CSV</V3Button>
    </div>
  </div>
</template>

<script setup>
import V3Button from '@/components/v3/base/V3Button.vue'
import V3TimeRangePicker from '@/components/v3/base/V3TimeRangePicker.vue'
import { useLogRange } from '@/composables/v3/useLogRange'

defineProps({
  loading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  hasRange: { type: Boolean, default: true },
  /** null 代表不提供匯出 */
  exportable: { type: Boolean, default: null }
})
defineEmits(['query', 'export'])

const { range } = useLogRange()
</script>

<style lang="scss" scoped>
.v3-log-toolbar {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--v3-gap-sm);
}

/* 自訂區間時各部分直接參與換列，查詢鈕才會接在最後一項後面 */
.v3-log-toolbar > :deep(.v3-range.is-custom) {
  display: contents;
}

.v3-log-toolbar__actions {
  display: flex;
  gap: var(--v3-gap-sm);
}
</style>
