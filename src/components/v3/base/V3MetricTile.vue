<template>
  <div class="v3-metric" :class="[`v3-tone-${tone}`, { 'has-tone': tone !== 'neutral', 'is-large': large }]">
    <span class="v3-metric__label">{{ label }}</span>
    <span class="v3-metric__value">
      <slot>{{ value }}</slot>
      <small v-if="unit" class="v3-metric__unit">{{ unit }}</small>
    </span>
    <span v-if="hint" class="v3-metric__hint">{{ hint }}</span>
  </div>
</template>

<script setup>
defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], default: '' },
  unit: { type: String, default: '' },
  hint: { type: String, default: '' },
  tone: { type: String, default: 'neutral' },
  large: { type: Boolean, default: false }
})
</script>

<style lang="scss" scoped>
.v3-metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.v3-metric__label {
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
}

.v3-metric__value {
  overflow-wrap: anywhere;
  font-size: 20px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  line-height: 1.3;
}

.is-large .v3-metric__value {
  font-size: var(--v3-font-xl);
}

.has-tone .v3-metric__value {
  color: var(--tone);
}

.v3-metric__unit {
  margin-left: 2px;
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
  font-weight: 400;
}

.v3-metric__hint {
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
}
</style>
