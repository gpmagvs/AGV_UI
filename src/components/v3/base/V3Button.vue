<template>
  <button type="button" class="v3-button" :class="[`is-${variant}`, { 'is-primary-size': large }]"
    :disabled="disabled || loading" :aria-busy="loading">
    <i v-if="loading" class="bi bi-arrow-repeat v3-button__spinner" aria-hidden="true"></i>
    <i v-else-if="icon" class="bi" :class="icon" aria-hidden="true"></i>
    <span class="v3-button__label"><slot /></span>
  </button>
</template>

<script setup>
defineProps({
  /** default：一般；primary：建議操作；danger：需要立即處理；quiet：無框 */
  variant: { type: String, default: 'default' },
  icon: { type: String, default: '' },
  /** 主要操作使用較大的觸控高度 */
  large: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false }
})
</script>

<style lang="scss" scoped>
.v3-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--v3-gap-sm);
  min-width: var(--v3-touch);
  min-height: var(--v3-touch);
  padding: 0 16px;
  border: 1px solid var(--v3-line);
  border-radius: var(--v3-radius);
  background: var(--v3-surface);
  color: var(--v3-text);
  font-size: var(--v3-font-sm);
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
  user-select: none;
  touch-action: manipulation;
  transition: background-color 0.12s ease;

  &:active:not(:disabled) {
    background: var(--v3-surface-sunken);
  }

  &:focus-visible {
    outline: 3px solid var(--v3-accent);
    outline-offset: 2px;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .bi {
    flex-shrink: 0;
    font-size: 1.2em;
    line-height: 1;
  }
}

.is-primary-size {
  min-height: var(--v3-touch-primary);
  font-size: var(--v3-font-md);
}

.is-primary {
  border-color: var(--v3-accent);
  background: var(--v3-accent);
  color: var(--v3-on-accent);

  &:active:not(:disabled) {
    background: var(--v3-text);
  }
}

.is-danger {
  border-color: var(--v3-danger);
  background: var(--v3-danger);
  color: var(--v3-on-accent);

  &:active:not(:disabled) {
    background: var(--v3-text);
  }
}

.is-quiet {
  border-color: transparent;
  background: transparent;
}

.v3-button__spinner {
  animation: v3-button-spin 1s linear infinite;
}

@keyframes v3-button-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
