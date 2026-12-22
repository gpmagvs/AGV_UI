<template>
  <ul class="v3-devices" :aria-label="$t('connection-states')">
    <li v-for="device in devices" :key="device.id" class="v3-devices__item" :class="`v3-tone-${device.tone}`"
      :title="device.description" :aria-label="device.description">
      <i class="bi" :class="device.icon" aria-hidden="true"></i>
      <span class="v3-devices__label">{{ device.label }}</span>
    </li>
  </ul>
</template>

<script setup>
import { useDeviceConnections } from '@/composables/v3/useDeviceConnections'

const { devices } = useDeviceConnections()
</script>

<style lang="scss" scoped>
@use '@/styles/v3-mixins' as v3;

.v3-devices {
  display: flex;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;

  @include v3.short-landscape {
    flex-direction: column;
  }
}

.v3-devices__item {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 30px;
  padding: 0 4px;
  border-radius: 6px;
  background: var(--tone-soft);
  color: var(--tone);
  font-size: var(--v3-font-xs);
  font-weight: 600;
  white-space: nowrap;

  @include v3.short-landscape {
    justify-content: flex-start;
    padding: 0 6px;
  }
}

.v3-devices__label {
  color: var(--v3-text);
}
</style>
