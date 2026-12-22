<template>
  <div class="v3-metric-grid" :style="{ '--metric-min': minWidth }"><slot /></div>
</template>

<script setup>
defineProps({
  /** 每格最小寬度，放不下時自動換列 */
  minWidth: { type: String, default: '120px' }
})
</script>

<style lang="scss" scoped>
.v3-metric-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--metric-min)), 1fr));
  gap: var(--v3-gap) var(--v3-gap-lg);
}
</style>
