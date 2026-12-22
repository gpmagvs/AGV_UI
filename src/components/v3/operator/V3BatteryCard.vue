<template>
  <V3Card :title="$t('V3.card.battery')">
    <p v-if="!batteries.length" class="v3-battery__empty">—</p>
    <div v-for="battery in batteries" :key="battery.id" class="v3-battery" :class="`v3-tone-${battery.tone}`">
      <div class="v3-battery__row">
        <span class="v3-battery__level">{{ battery.level }}<small>%</small></span>
        <span v-if="battery.isCharging" class="v3-battery__charging">
          <i class="bi bi-lightning-charge-fill" aria-hidden="true"></i>{{ $t('V3.battery.charging') }}
        </span>
        <span v-else-if="battery.tone === 'danger'" class="v3-battery__charging">{{ $t('V3.battery.low') }}</span>
      </div>
      <div class="v3-battery__track" aria-hidden="true">
        <div class="v3-battery__fill" :style="{ width: `${Math.min(100, Math.max(0, battery.level))}%` }"></div>
      </div>
    </div>
  </V3Card>
</template>

<script setup>
import V3Card from '@/components/v3/base/V3Card.vue'
import { useVehicleStatus } from '@/composables/v3/useVehicleStatus'

const { batteries } = useVehicleStatus()
</script>

<style lang="scss" scoped>
.v3-battery__empty {
  margin: 0;
  color: var(--v3-text-muted);
  font-size: var(--v3-font-lg);
}

.v3-battery__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--v3-gap);
}

.v3-battery__level {
  font-size: var(--v3-font-xl);
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1.2;

  small {
    margin-left: 2px;
    font-size: 0.6em;
  }
}

.v3-battery__charging {
  color: var(--tone);
  font-weight: 600;
}

.v3-battery__track {
  height: 12px;
  overflow: hidden;
  border-radius: 6px;
  background: var(--v3-bg);
}

.v3-battery__fill {
  height: 100%;
  background: var(--tone);
}
</style>
