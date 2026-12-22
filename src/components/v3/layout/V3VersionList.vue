<template>
  <dl class="v3-version-list">
    <div v-for="{ id, label, version } in versions" :key="id" class="v3-version-list__item">
      <dt>{{ label }}</dt>
      <dd>{{ version || '—' }}</dd>
    </div>
  </dl>
</template>

<script setup>
defineProps({
  /** [{ id, label, version }] */
  versions: { type: Array, required: true }
})
</script>

<style lang="scss" scoped>
.v3-version-list {
  margin: 0;
  padding: 4px 16px;
  border: 1px solid var(--v3-line);
  border-radius: var(--v3-radius);
  background: var(--v3-surface);
  box-shadow: 0 8px 24px rgb(22 32 43 / 24%);
}

.v3-version-list__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--v3-gap-lg);
  min-height: 48px;
  white-space: nowrap;

  & + & {
    border-top: 1px solid var(--v3-line);
  }

  dt {
    color: var(--v3-text-muted);
    font-weight: 400;
  }

  dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
  }
}
</style>
