<template>
  <div class="v3-mode-switch" role="radiogroup" :aria-label="label" :aria-busy="loading">
    <button v-for="option in options" :key="String(option.value)" type="button" role="radio" class="v3-mode-switch__option"
      :class="{ 'is-selected': option.value === modelValue }" :aria-checked="option.value === modelValue"
      :disabled="disabled || loading" @click="select(option.value)">
      {{ option.label }}
    </button>
  </div>
</template>

<script setup>
const props = defineProps({
  label: { type: String, required: true },
  modelValue: { type: [Boolean, String, Number], required: true },
  /** [{ value, label }] */
  options: { type: Array, required: true },
  loading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false }
})

/** 只提出切換要求；是否切換成功以車輛回報的狀態為準 */
const emit = defineEmits(['request-change'])

function select(value) {
  if (value !== props.modelValue) emit('request-change', value)
}
</script>

<style lang="scss" scoped>
.v3-mode-switch {
  display: grid;
  grid-auto-columns: 1fr;
  grid-auto-flow: column;
  gap: 4px;
  padding: 4px;
  border-radius: var(--v3-radius);
  background: var(--v3-bg);
}

.v3-mode-switch__option {
  min-width: 0;
  min-height: var(--v3-touch);
  padding: 0 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--v3-text-muted);
  font-size: var(--v3-font-sm);
  font-weight: 600;
  touch-action: manipulation;

  &.is-selected {
    background: var(--v3-accent);
    color: var(--v3-on-accent);
  }

  &:focus-visible {
    outline: 3px solid var(--v3-accent);
    outline-offset: 2px;
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
}
</style>
