<template>
  <V3Card align-top :title="$t('V3.battery.name', { id: battery.id })">
    <template #extra>
      <V3StatusBadge :tone="battery.tone">{{ battery.label }}</V3StatusBadge>
    </template>
    <V3BatteryFlow :battery="battery" />
    <ul v-if="battery.errors.length" class="v3-battery-card__errors">
      <li v-for="error in battery.errors" :key="error">
        <i class="bi bi-x-octagon-fill" aria-hidden="true"></i>{{ error }}
      </li>
    </ul>
    <V3MetricGrid min-width="110px">
      <V3MetricTile :label="$t('V3.battery.voltage')" :value="battery.voltage" unit="V" />
      <V3MetricTile :label="$t('V3.battery.temperature')" :value="`${battery.minTemperature} – ${battery.maxTemperature}`" unit="°C" />
      <V3MetricTile :label="$t('V3.battery.cycle')" :value="battery.cycle" />
      <V3MetricTile :label="$t('V3.battery.charge_time')" :value="battery.chargeTime" />
      <V3MetricTile :label="$t('V3.battery.use_time')" :value="battery.useTime" />
      <V3MetricTile :label="$t('V3.battery.codes')" :value="`${battery.stateCode} / ${battery.errorCode}`" />
    </V3MetricGrid>
  </V3Card>
</template>

<script setup>
import V3Card from '@/components/v3/base/V3Card.vue'
import V3MetricGrid from '@/components/v3/base/V3MetricGrid.vue'
import V3MetricTile from '@/components/v3/base/V3MetricTile.vue'
import V3StatusBadge from '@/components/v3/base/V3StatusBadge.vue'
import V3BatteryFlow from './V3BatteryFlow.vue'

defineProps({
  /** useBatteries 的單顆電池 */
  battery: { type: Object, required: true }
})
</script>

<style lang="scss" scoped>
.v3-battery-card__errors {
  display: flex;
  flex-wrap: wrap;
  gap: 4px var(--v3-gap);
  margin: 0;
  padding: 10px 12px;
  border-radius: 6px;
  background: var(--v3-danger-soft);
  color: var(--v3-danger);
  font-weight: 600;
  list-style: none;

  .bi {
    margin-right: 6px;
  }
}
</style>
