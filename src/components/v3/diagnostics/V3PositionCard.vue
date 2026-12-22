<template>
  <V3Card align-top :title="$t('V3.vehicle.position')">
    <template #extra>
      <V3StatusBadge :tone="localization.tone">{{ localization.label }}</V3StatusBadge>
    </template>
    <div class="v3-position__route">
      <V3MetricTile :label="$t('V3.vehicle.current_point')" :value="currentPoint || '—'" large />
      <i class="bi bi-arrow-right" aria-hidden="true"></i>
      <V3MetricTile :label="$t('V3.vehicle.target_point')" :value="targetPoint || '—'" large />
    </div>
    <V3MetricGrid min-width="96px">
      <V3MetricTile v-for="item in coordinates" :key="item.id" :label="item.label" :value="item.value" :unit="item.unit" />
    </V3MetricGrid>
    <div v-if="tag" class="v3-position__tag">
      <V3MetricGrid min-width="96px">
        <V3MetricTile label="Tag" :value="tag.id" />
        <V3MetricTile v-for="item in tag.offsets" :key="item.id" :label="item.label" :value="item.value" :unit="item.unit" />
      </V3MetricGrid>
    </div>
    <V3Button v-if="isInspectionAgv" icon="bi-geo-alt" @click="isLocalizeDialogVisible = true">{{ $t('V3.vehicle.localize') }}</V3Button>
    <V3LocalizeDialog v-if="isInspectionAgv" v-model="isLocalizeDialogVisible" />
  </V3Card>
</template>

<script setup>
import { ref } from 'vue'
import V3Button from '@/components/v3/base/V3Button.vue'
import V3Card from '@/components/v3/base/V3Card.vue'
import V3MetricGrid from '@/components/v3/base/V3MetricGrid.vue'
import V3MetricTile from '@/components/v3/base/V3MetricTile.vue'
import V3StatusBadge from '@/components/v3/base/V3StatusBadge.vue'
import V3LocalizeDialog from './V3LocalizeDialog.vue'
import { useVehicleReadings } from '@/composables/v3/useVehicleReadings'
import { useVehicleStatus } from '@/composables/v3/useVehicleStatus'

const { currentPoint, targetPoint, localization, isInspectionAgv } = useVehicleStatus()
const { coordinates, tag } = useVehicleReadings()
const isLocalizeDialogVisible = ref(false)
</script>

<style lang="scss" scoped>
.v3-position__route {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--v3-gap) var(--v3-gap-lg);

  > .bi {
    padding-bottom: 8px;
    color: var(--v3-text-muted);
    font-size: 22px;
  }
}

.v3-position__tag {
  padding-top: var(--v3-gap-sm);
  border-top: 1px solid var(--v3-line);
}
</style>
