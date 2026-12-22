<template>
  <div class="v3-battery-page">
    <V3BatteryLockCard v-if="isInspectionAgv" />
    <V3ModeSwitch class="v3-battery-page__views" :label="$t('V3.section.battery')" :model-value="view" :options="viewOptions"
      @request-change="view = $event" />

    <template v-if="view === 'status'">
      <div v-if="batteries.length" class="v3-battery-page__cards">
        <V3BatteryStatusCard v-for="battery in batteries" :key="battery.id" :battery="battery" />
      </div>
      <V3Card v-else><V3EmptyState :message="$t('V3.battery.no_data')" /></V3Card>
      <V3ChargeCircuitCard />
    </template>
    <V3BatteryHistory v-else-if="view === 'history'" class="v3-battery-page__history" />
    <V3FakeBatteryCard v-else />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import V3Card from '@/components/v3/base/V3Card.vue'
import V3EmptyState from '@/components/v3/base/V3EmptyState.vue'
import V3ModeSwitch from '@/components/v3/base/V3ModeSwitch.vue'
import V3BatteryHistory from './V3BatteryHistory.vue'
import V3BatteryLockCard from './V3BatteryLockCard.vue'
import V3BatteryStatusCard from './V3BatteryStatusCard.vue'
import V3ChargeCircuitCard from './V3ChargeCircuitCard.vue'
import V3FakeBatteryCard from './V3FakeBatteryCard.vue'
import { useBatteries } from '@/composables/v3/useBatteries'
import { useVehicleStatus } from '@/composables/v3/useVehicleStatus'

const VIEWS = ['status', 'history', 'fake']

const { t } = useI18n({ useScope: 'global' })
const { isInspectionAgv } = useVehicleStatus()
const { batteries } = useBatteries()

const view = ref(VIEWS[0])
const viewOptions = computed(() => VIEWS.map((id) => ({ value: id, label: t(`V3.battery.view_${id}`) })))
</script>

<style lang="scss" scoped>
.v3-battery-page {
  display: flex;
  flex-direction: column;
  gap: var(--v3-gap);
  min-height: 100%;
}

.v3-battery-page__views {
  width: min(100%, 420px);
  background: var(--v3-surface);
}

.v3-battery-page__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
  gap: var(--v3-gap);
}

.v3-battery-page__history {
  flex: 1 1 auto;
}
</style>
