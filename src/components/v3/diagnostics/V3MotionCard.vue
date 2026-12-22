<template>
  <V3Card align-top :title="$t('V3.vehicle.motion')">
    <template #extra>
      <V3StatusBadge :tone="stateTone">{{ stateLabel }}</V3StatusBadge>
    </template>
    <V3MetricGrid min-width="150px">
      <V3MetricTile :label="$t('V3.vehicle.speed_command')" :value="speedCommand" />
      <V3MetricTile v-if="forkHeight" :label="$t('V3.vehicle.fork_height')" :value="forkHeight.value" unit="cm"
        :tone="forkHeight.isAboveSafety ? 'danger' : 'neutral'" :hint="forkHeight.isAboveSafety ? $t('V3.health.fork_above') : ''" />
      <V3MetricTile :label="$t('laser_switch.title')" :value="modeText" />
      <V3MetricTile :label="$t('V3.vehicle.mileage')" :value="mileage" unit="km" />
      <V3MetricTile :label="$t('V3.card.cargo')" :value="cargo.label" :tone="cargo.tone === 'warn' ? 'warn' : 'neutral'" />
      <V3MetricTile v-if="isCstReadable" :label="$t('V3.vehicle.cargo_id')" :value="cargo.id || '—'" />
    </V3MetricGrid>
  </V3Card>
</template>

<script setup>
import V3Card from '@/components/v3/base/V3Card.vue'
import V3MetricGrid from '@/components/v3/base/V3MetricGrid.vue'
import V3MetricTile from '@/components/v3/base/V3MetricTile.vue'
import V3StatusBadge from '@/components/v3/base/V3StatusBadge.vue'
import { useLaserMode } from '@/composables/v3/useLaserMode'
import { useVehicleReadings } from '@/composables/v3/useVehicleReadings'
import { useVehicleStatus } from '@/composables/v3/useVehicleStatus'

const { stateTone, stateLabel, cargo, isCstReadable } = useVehicleStatus()
const { speedCommand, mileage, forkHeight } = useVehicleReadings()
const { modeText } = useLaserMode()
</script>
