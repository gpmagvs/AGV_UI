<template>
  <nav class="v3-tabs" :class="[`is-${appearance}`, { 'is-dense': dense }]" :aria-label="label">
    <button v-for="item in items" :key="item.id" type="button" class="v3-tabs__item"
      :class="{ 'is-active': item.id === activeId, 'has-divider': item.hasDivider }" :aria-current="item.id === activeId ? 'page' : undefined"
      @click="$emit('select', item.id)">
      <i v-if="item.icon" class="bi" :class="item.icon" aria-hidden="true"></i>
      <span>{{ item.label }}</span>
      <span v-if="item.count" class="v3-tabs__count">{{ item.count }}</span>
    </button>
  </nav>
</template>

<script setup>
defineProps({
  label: { type: String, required: true },
  /** [{ id, label, icon?, count?, hasDivider? }]，hasDivider 代表與前一項屬於不同群組 */
  items: { type: Array, required: true },
  activeId: { type: String, default: '' },
  /** primary：主導航；secondary：同組頁面切換 */
  appearance: { type: String, default: 'primary' },
  /** 項目較多時使用：窄螢幕隱藏圖示並縮小間距 */
  dense: { type: Boolean, default: false }
})
defineEmits(['select'])
</script>

<style lang="scss" scoped>
.v3-tabs {
  display: flex;
  flex-shrink: 0;
  gap: 4px;
  min-width: 0;
  /* App.vue 對所有 nav 設有 30px 內距 */
  padding: 0;
  overflow-x: auto;
  scrollbar-width: none;
}

.v3-tabs__item {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: var(--v3-touch);
  /* 外層可用 --v3-tab-padding 縮小間距 */
  padding: 0 var(--v3-tab-padding, 16px);
  border: 0;
  border-radius: var(--v3-radius);
  background: transparent;
  color: var(--v3-text-muted);
  font-size: var(--v3-font-sm);
  font-weight: 600;
  white-space: nowrap;
  touch-action: manipulation;

  /* 外層可用 --v3-tab-icon-display 收起圖示 */
  > .bi {
    display: var(--v3-tab-icon-display, inline-block);
  }

  &.is-active {
    background: var(--v3-accent-soft);
    color: var(--v3-accent);
  }

  &.has-divider {
    position: relative;
    margin-left: 13px;

    &::before {
      position: absolute;
      top: 10px;
      bottom: 10px;
      left: -9px;
      width: 1px;
      background: var(--v3-line);
      content: '';
    }
  }

  &:focus-visible {
    outline: 3px solid var(--v3-accent);
    outline-offset: -3px;
  }
}

.is-secondary .v3-tabs__item {
  border-radius: 0;
  border-bottom: 3px solid transparent;

  &.is-active {
    border-bottom-color: var(--v3-accent);
    background: transparent;
  }
}

@media (max-width: 899px) {
  .is-dense {
    gap: 2px;

    .v3-tabs__item {
      gap: 4px;
      min-width: var(--v3-touch);
      padding: 0 6px;
    }

    .v3-tabs__item > .bi {
      display: none;
    }
  }
}

.v3-tabs__count {
  min-width: 24px;
  padding: 0 7px;
  border-radius: 12px;
  background: var(--v3-danger);
  color: var(--v3-on-accent);
  font-size: var(--v3-font-xs);
  line-height: 24px;
  text-align: center;
}
</style>
