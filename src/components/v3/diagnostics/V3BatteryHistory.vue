<template>
  <V3Card class="v3-battery-history" align-top>
    <V3TimeRangePicker v-model="range">
      <V3Button variant="primary" icon="bi-search" :loading="isLoading" @click="query">{{ $t('V3.common.query') }}</V3Button>
    </V3TimeRangePicker>
    <div class="v3-battery-history__options">
      <V3ModeSwitch v-if="batteryOptions.length > 1" :label="$t('V3.card.battery')" :model-value="batteryIndex" :options="batteryOptions"
        @request-change="changeOption(() => (batteryIndex = $event))" />
      <V3ModeSwitch class="v3-battery-history__items" :label="$t('V3.battery.history_item')" :model-value="item" :options="itemOptions"
        @request-change="changeOption(() => (item = $event))" />
    </div>
    <template v-if="hasData">
      <V3TimeChart :chart="data" />
      <V3StateLegend />
    </template>
    <V3EmptyState v-else :state="emptyState" :loading="isLoading" />
  </V3Card>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { BatteryAPI } from '@/api/VMSAPI'
import { buildHistorySamples, formatHistoryValue, yRange } from '@/components/Battery/batteryHistorySeries.js'
import V3Button from '@/components/v3/base/V3Button.vue'
import V3Card from '@/components/v3/base/V3Card.vue'
import V3EmptyState from '@/components/v3/base/V3EmptyState.vue'
import V3ModeSwitch from '@/components/v3/base/V3ModeSwitch.vue'
import V3TimeChart from '@/components/v3/base/V3TimeChart.vue'
import V3TimeRangePicker from '@/components/v3/base/V3TimeRangePicker.vue'
import V3StateLegend from './V3StateLegend.vue'
import { useQuery } from '@/composables/v3/useQuery'
import { useVehicleStatus } from '@/composables/v3/useVehicleStatus'
import { RUN_STATES, UNKNOWN_RUN_STATE } from '@/constants/v3Diagnostics'
import { toApiTime } from '@/utils/v3Format'
import { createTimeRange, resolveTimeRange } from '@/utils/v3TimeRange'

const ITEMS = ['Level', 'Voltage', 'Charge_current', 'Discharge_current']
const LINE_COLOR = '#1b5a93'

const { t } = useI18n({ useScope: 'global' })
const { batteries } = useVehicleStatus()

const range = ref(createTimeRange())
const batteryIndex = ref(0)
const item = ref(ITEMS[0])
const itemOptions = computed(() => ITEMS.map((value) => ({ value, label: t(`V3.battery.item_${value}`) })))
const batteryOptions = computed(() => batteries.value.map((_, index) => ({ value: index, label: t('V3.battery.name', { id: index + 1 }) })))

/** 區間較長時資料量大，一律使用後端降取樣 */
async function fetchHistory() {
  const { from, to } = resolveTimeRange(range.value)
  const queriedItem = item.value
  const records = await BatteryAPI.Query({
    id: batteryIndex.value,
    item: queriedItem,
    downsample: true,
    time_range: [toApiTime(from), toApiTime(to)]
  })
  const { times, values, statuses } = await buildHistorySamples(records)
  const states = Array.from(statuses, (status) => RUN_STATES[status] ?? UNKNOWN_RUN_STATE)
  return {
    times,
    series: [{ label: t(`V3.battery.item_${queriedItem}`), color: LINE_COLOR, values }],
    stateColors: states.map(({ color }) => color),
    stateLabels: states.map(({ id }) => t(`V3.run_state.${id}`)),
    range: (min, max) => yRange(queriedItem, min, max),
    formatValue: (value) => formatHistoryValue(queriedItem, value)
  }
}

const { data, isLoading, hasData, emptyState, run: query } = useQuery(fetchHistory, { isEmpty: ({ times }) => times.length < 2 })

function changeOption(apply) {
  apply()
  query()
}

onMounted(query)
</script>

<style lang="scss" scoped>
.v3-battery-history {
  min-height: 460px;
}

.v3-battery-history__options {
  display: flex;
  flex-wrap: wrap;
  gap: var(--v3-gap-sm);
}

.v3-battery-history__items {
  flex: 0 1 460px;
}
</style>
