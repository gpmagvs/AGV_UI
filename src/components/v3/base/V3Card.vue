<template>
  <section class="v3-card" :class="{ 'is-top-aligned': alignTop }">
    <header v-if="title || $slots.extra" class="v3-card__header">
      <h2 class="v3-card__title">{{ title }}</h2>
      <slot name="extra" />
    </header>
    <div class="v3-card__body">
      <slot />
    </div>
  </section>
</template>

<script setup>
defineProps({
  title: { type: String, default: '' },
  /** 卡片被同列撐高時，內容預設置中；清單與表格應靠上 */
  alignTop: { type: Boolean, default: false }
})
</script>

<style lang="scss" scoped>
.v3-card {
  display: flex;
  flex-direction: column;
  gap: var(--v3-gap-sm);
  min-width: 0;
  min-height: 0;
  padding: var(--v3-gap-lg);
  border-radius: var(--v3-radius);
  background: var(--v3-surface);
}

.v3-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--v3-gap);
}

.v3-card__title {
  margin: 0;
  color: var(--v3-text-muted);
  font-size: var(--v3-font-sm);
  font-weight: 600;
  line-height: 1.4;
}

.v3-card__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  justify-content: center;
  gap: var(--v3-gap-sm);
  min-width: 0;
  min-height: 0;

  .is-top-aligned > & {
    justify-content: flex-start;
  }
}
</style>
