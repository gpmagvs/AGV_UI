<template>
  <div class="v3-sensor-page">
    <V3Card align-top :title="$t('V3.sensor.top_view')">
      <template #extra>
        <V3StatusBadge :tone="summary.tone">{{ summary.label }}</V3StatusBadge>
      </template>
      <V3VehicleTopView :sensors="sensors" :selected-id="selectedId" :has-fork="isForkAgv" @select="toggleSelection" />
    </V3Card>
    <V3Card align-top :title="$t('V3.sensor.list')">
      <V3SensorList v-if="sensors.length" :sensors="sensors" :kind-notes="kindNotes" :selected-id="selectedId" @select="toggleSelection" />
      <V3EmptyState v-if="!hasIoData" :message="$t('V3.sensor.no_io')" />
    </V3Card>
    <V3LaserModeCard class="v3-sensor-page__laser" />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import V3Card from '@/components/v3/base/V3Card.vue'
import V3EmptyState from '@/components/v3/base/V3EmptyState.vue'
import V3StatusBadge from '@/components/v3/base/V3StatusBadge.vue'
import V3LaserModeCard from './V3LaserModeCard.vue'
import V3SensorList from './V3SensorList.vue'
import V3VehicleTopView from './V3VehicleTopView.vue'
import { useSensors } from '@/composables/v3/useSensors'
import { useVehicleStatus } from '@/composables/v3/useVehicleStatus'

const { t } = useI18n({ useScope: 'global' })
const { vehicle, isForkAgv } = useVehicleStatus()
const { sensors, hasIoData } = useSensors()

const kindNotes = computed(() => {
  const { StopDistance: stop, SpeedDecreaseDistance: slow } = vehicle.value.UltrasonicStatus ?? {}
  return { ultrasonic: t('StatusInfo.ultrasonic_note', { stop, slow }) }
})

/** 車體圖與清單共用同一個選取項目 */
const selectedId = ref('')
function toggleSelection(id) {
  selectedId.value = selectedId.value === id ? '' : id
}

const summary = computed(() => {
  const abnormal = sensors.value.filter(({ tone }) => tone === 'warn' || tone === 'danger')
  if (abnormal.length) {
    const tone = abnormal.some((sensor) => sensor.tone === 'danger') ? 'danger' : 'warn'
    return { tone, label: t('V3.health.issues', { count: abnormal.length }) }
  }
  return hasIoData.value ? { tone: 'ok', label: t('V3.health.all_normal') } : { tone: 'neutral', label: t('V3.health.no_data') }
})
</script>

<style lang="scss" scoped>
.v3-sensor-page {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr));
  gap: var(--v3-gap);
}

.v3-sensor-page__laser {
  grid-column: 1 / -1;
}
</style>
