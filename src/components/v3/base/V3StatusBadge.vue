<template>
  <span class="v3-badge" :class="`v3-tone-${tone}`">
    <i class="bi" :class="icon || TONE_ICON[tone]" aria-hidden="true"></i>
    <slot />
  </span>
</template>

<script setup>
/** 狀態同時以圖示、文字與顏色表達，不只靠顏色 */
const TONE_ICON = {
  neutral: 'bi-dash-circle',
  ok: 'bi-check-circle-fill',
  warn: 'bi-exclamation-triangle-fill',
  danger: 'bi-x-octagon-fill',
  info: 'bi-info-circle-fill'
}

defineProps({
  tone: { type: String, default: 'neutral' },
  icon: { type: String, default: '' }
})
</script>

<style lang="scss" scoped>
.v3-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  padding: 4px 10px;
  border-radius: 6px;
  background: var(--tone-soft);
  color: var(--tone);
  font-size: var(--v3-font-sm);
  font-weight: 600;
  line-height: 1.4;
}
</style>
