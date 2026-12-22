<template>
  <nav v-if="total" class="v3-pagination" :aria-label="$t('V3.common.pagination')">
    <span class="v3-pagination__range">{{ $t('V3.common.page_range', { from: firstRow, to: lastRow, total }) }}</span>
    <V3Button icon="bi-chevron-double-left" :aria-label="$t('V3.common.first_page')" :disabled="isFirst || disabled" @click="go(1)" />
    <V3Button icon="bi-chevron-left" :aria-label="$t('V3.common.previous_page')" :disabled="isFirst || disabled" @click="go(page - 1)" />
    <span class="v3-pagination__page">{{ page }} / {{ pageCount }}</span>
    <V3Button icon="bi-chevron-right" :aria-label="$t('V3.common.next_page')" :disabled="isLast || disabled" @click="go(page + 1)" />
    <V3Button icon="bi-chevron-double-right" :aria-label="$t('V3.common.last_page')" :disabled="isLast || disabled" @click="go(pageCount)" />
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import V3Button from './V3Button.vue'

const props = defineProps({
  page: { type: Number, required: true },
  pageSize: { type: Number, required: true },
  total: { type: Number, required: true },
  disabled: { type: Boolean, default: false }
})
const emit = defineEmits(['update:page'])

const pageCount = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const isFirst = computed(() => props.page <= 1)
const isLast = computed(() => props.page >= pageCount.value)
const firstRow = computed(() => (props.page - 1) * props.pageSize + 1)
const lastRow = computed(() => Math.min(props.total, props.page * props.pageSize))

function go(page) {
  emit('update:page', page)
}
</script>

<style lang="scss" scoped>
.v3-pagination {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  /* App.vue 對所有 nav 設有 30px 內距 */
  padding: 0;
}

.v3-pagination__range {
  margin-right: auto;
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
}

.v3-pagination__page {
  min-width: 72px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  text-align: center;
}

:deep(.v3-button) {
  padding: 0;
}

:deep(.v3-button__label:empty) {
  display: none;
}
</style>
