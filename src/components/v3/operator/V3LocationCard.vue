<template>
  <V3Card :title="$t('V3.card.location')">
    <template #extra>
      <V3StatusBadge :tone="localization.tone">{{ localization.label }}</V3StatusBadge>
    </template>
    <div class="v3-route">
      <div class="v3-route__point">
        <span class="v3-route__label">{{ $t('current_position') }}</span>
        <span class="v3-route__value">{{ currentPoint || '—' }}</span>
      </div>
      <i class="bi bi-arrow-right v3-route__arrow" aria-hidden="true"></i>
      <div class="v3-route__point">
        <span class="v3-route__label">{{ $t('target_position') }}</span>
        <span class="v3-route__value">{{ targetPoint || '—' }}</span>
      </div>
    </div>
  </V3Card>
</template>

<script setup>
import V3Card from '@/components/v3/base/V3Card.vue'
import V3StatusBadge from '@/components/v3/base/V3StatusBadge.vue'
import { useVehicleStatus } from '@/composables/v3/useVehicleStatus'

const { currentPoint, targetPoint, localization } = useVehicleStatus()
</script>

<style lang="scss" scoped>
.v3-route {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: var(--v3-gap);
}

.v3-route__point {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.v3-route__label {
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
}

.v3-route__value {
  overflow-wrap: anywhere;
  font-size: var(--v3-font-lg);
  font-weight: 700;
  line-height: 1.25;
}

.v3-route__arrow {
  color: var(--v3-text-muted);
  font-size: var(--v3-font-lg);
}
</style>
