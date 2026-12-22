<template>
  <el-drawer :model-value="modelValue" :title="$t('V3.vehicle.raw_data')" size="min(640px, 94vw)" @update:model-value="$emit('update:modelValue', $event)">
    <div class="v3-module-data">
      <el-input v-model="keyword" size="large" clearable :placeholder="$t('V3.vehicle.raw_search')">
        <template #prefix><i class="bi bi-search" aria-hidden="true"></i></template>
      </el-input>
      <details v-for="group in filteredGroups" :key="group.name" class="v3-module-data__group" :open="!!keyword.trim()">
        <summary>{{ group.name }} <span>{{ group.rows.length }}</span></summary>
        <dl>
          <div v-for="row in group.rows" :key="row.path">
            <dt>{{ row.path }}</dt>
            <dd>{{ row.value }}</dd>
          </div>
        </dl>
      </details>
      <V3EmptyState v-if="!filteredGroups.length" />
    </div>
  </el-drawer>
</template>

<script setup>
import { computed, ref } from 'vue'
import V3EmptyState from '@/components/v3/base/V3EmptyState.vue'
import { useModuleData } from '@/composables/v3/useVehicleReadings'

const props = defineProps({
  modelValue: { type: Boolean, required: true }
})
defineEmits(['update:modelValue'])

const { moduleGroups } = useModuleData()
const keyword = ref('')

/** 模組資料更新頻繁，抽屜關閉時不計算 */
const filteredGroups = computed(() => {
  if (!props.modelValue) return []
  const text = keyword.value.trim().toLowerCase()
  if (!text) return moduleGroups.value
  return moduleGroups.value
    .map((group) => (group.name.toLowerCase().includes(text) ? group : { ...group, rows: group.rows.filter(({ path }) => path.toLowerCase().includes(text)) }))
    .filter(({ rows }) => rows.length)
})
</script>

<style lang="scss" scoped>
.v3-module-data {
  display: flex;
  flex-direction: column;
  gap: var(--v3-gap-sm);
}

.v3-module-data__group {
  border-bottom: 1px solid var(--v3-line);

  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: var(--v3-touch);
    font-weight: 600;
    cursor: pointer;

    span {
      color: var(--v3-text-muted);
      font-size: var(--v3-font-xs);
      font-weight: 400;
    }
  }

  dl {
    margin: 0 0 var(--v3-gap);
    font-size: var(--v3-font-xs);

    > div {
      display: flex;
      justify-content: space-between;
      gap: var(--v3-gap);
      padding: 4px 8px;

      &:nth-child(odd) {
        background: var(--v3-surface-sunken);
      }
    }
  }

  dt {
    overflow-wrap: anywhere;
    color: var(--v3-text-muted);
    font-weight: 400;
  }

  dd {
    margin: 0;
    overflow-wrap: anywhere;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    text-align: right;
  }
}
</style>
