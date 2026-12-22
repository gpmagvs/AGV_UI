<template>
  <V3LogToolbar :loading="isLoading" :exportable="hasData" :has-range="queryBy === 'time'" :disabled="queryBy === 'task' && !taskName.trim()"
    @query="query" @export="exportCsv">
    <V3ModeSwitch :label="$t('V3.parking.query_by')" :model-value="queryBy" :options="queryByOptions" @request-change="queryBy = $event" />
    <el-input v-if="queryBy === 'task'" v-model="taskName" class="v3-vibration__task" size="large" clearable :placeholder="$t('V3.log.task_name')" />
  </V3LogToolbar>
  <template v-if="hasData">
    <V3MetricGrid class="v3-vibration__statistics" min-width="170px">
      <V3MetricTile v-for="item in statistics" :key="item.axis" :label="$t('V3.vibration.range', { axis: item.axis })" :value="item.range" unit="m/s²"
        :hint="$t('V3.vibration.average', { value: item.average })" />
    </V3MetricGrid>
    <V3TimeChart :chart="chart" />
  </template>
  <V3EmptyState v-else :state="emptyState" :loading="isLoading" />
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { LogAPI } from '@/api/VMSAPI'
import V3EmptyState from '@/components/v3/base/V3EmptyState.vue'
import V3MetricGrid from '@/components/v3/base/V3MetricGrid.vue'
import V3MetricTile from '@/components/v3/base/V3MetricTile.vue'
import V3ModeSwitch from '@/components/v3/base/V3ModeSwitch.vue'
import V3TimeChart from '@/components/v3/base/V3TimeChart.vue'
import V3LogToolbar from './V3LogToolbar.vue'
import { useLogRange } from '@/composables/v3/useLogRange'
import { useQuery } from '@/composables/v3/useQuery'
import { downloadCsv, formatNumber } from '@/utils/v3Format'

const AXES = Object.freeze([
  { id: 'x', color: '#1b5a93' },
  { id: 'y', color: '#c2631a' },
  { id: 'z', color: '#1a7440' }
])
/** 後端沒有時間的紀錄會以最小時間回傳 */
const isValidTime = (text) => !!text && !text.startsWith('0001')

const { t } = useI18n({ useScope: 'global' })
const { resolveApiRange } = useLogRange()
const queryBy = ref('time')
const queryByOptions = computed(() => ['time', 'task'].map((id) => ({ value: id, label: t(`V3.vibration.by_${id}`) })))
const taskName = ref('')

async function fetchVibration() {
  const { from, to } = resolveApiRange()
  const response = queryBy.value === 'task'
    ? await LogAPI.QueryVibrationRecordsByTaskName(taskName.value.trim())
    : await LogAPI.QueryVibrationRecordsByTime(from, to)
  return (response?.data ?? [])
    .filter(({ Time_str: time }) => isValidTime(time))
    .map(({ Time_str: text, AccelermetorValue: { x, y, z } }) => ({ text, time: new Date(text).getTime(), x, y, z }))
    .sort((a, b) => a.time - b.time)
}

const { data, isLoading, hasData, emptyState, run: query } = useQuery(fetchVibration, { isEmpty: (rows) => rows.length < 2 })

const chart = computed(() => ({
  times: data.value.map(({ time }) => time),
  series: AXES.map(({ id, color }) => ({ label: id.toUpperCase(), color, values: data.value.map((row) => row[id]) })),
  formatValue: (value) => value.toFixed(2)
}))

const statistics = computed(() =>
  AXES.map(({ id }) => {
    const values = data.value.map((row) => row[id])
    const min = values.reduce((lowest, value) => Math.min(lowest, value), Infinity)
    const max = values.reduce((highest, value) => Math.max(highest, value), -Infinity)
    return {
      axis: id.toUpperCase(),
      range: `${formatNumber(min, 3)} ~ ${formatNumber(max, 3)}`,
      average: formatNumber(values.reduce((sum, value) => sum + value, 0) / values.length, 3)
    }
  })
)

function exportCsv() {
  downloadCsv('Vibration', [
    { label: 'Time', value: (row) => row.text },
    ...AXES.map(({ id }) => ({ label: `${id.toUpperCase()} (m/s2)`, value: (row) => row[id] }))
  ], data.value)
}
</script>

<style lang="scss" scoped>
.v3-vibration__task {
  width: 280px;
}

.v3-vibration__statistics {
  flex-shrink: 0;
}
</style>
