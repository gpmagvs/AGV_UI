<template>
  <div class="v3-action-row">
    <i class="bi v3-action-row__icon" :class="icon" aria-hidden="true"></i>
    <div class="v3-action-row__text">
      <strong>{{ title }}</strong>
      <span v-if="description">{{ description }}</span>
    </div>
    <div class="v3-action-row__control"><slot /></div>
  </div>
</template>

<script setup>
/** 一列一項功能：左側說明用途與影響，右側是控制項 */
defineProps({
  icon: { type: String, required: true },
  title: { type: String, required: true },
  description: { type: String, default: '' }
})
</script>

<style lang="scss" scoped>
.v3-action-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--v3-gap-sm) var(--v3-gap);
  padding: var(--v3-gap-sm) 0;

  & + & {
    border-top: 1px solid var(--v3-line);
  }
}

.v3-action-row__icon {
  flex: 0 0 28px;
  color: var(--v3-text-muted);
  font-size: 22px;
  line-height: 1;
  text-align: center;
}

.v3-action-row__text {
  display: flex;
  flex: 1 1 200px;
  flex-direction: column;
  min-width: 0;

  span {
    color: var(--v3-text-muted);
    font-size: var(--v3-font-xs);
  }
}

.v3-action-row__control {
  min-width: 132px;
  margin-left: auto;

  > :deep(.v3-button) {
    width: 100%;
  }
}
</style>
