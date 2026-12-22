<template>
  <ul class="v3-state-legend">
    <li v-for="state in states" :key="state.id">
      <i :style="{ background: state.color }" aria-hidden="true"></i>{{ $t(`V3.run_state.${state.id}`) }}
    </li>
  </ul>
</template>

<script setup>
import { RUN_STATES } from '@/constants/v3Diagnostics'

defineProps({
  /** [{ id, color }]，預設列出全部車輛狀態 */
  states: { type: Array, default: () => Object.values(RUN_STATES) }
})
</script>

<style lang="scss" scoped>
.v3-state-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px var(--v3-gap);
  margin: 0;
  padding: 0;
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
  list-style: none;

  i {
    display: inline-block;
    width: 12px;
    height: 12px;
    margin-right: 6px;
    border-radius: 3px;
    vertical-align: -1px;
  }
}
</style>
