<template>
  <V3LogToolbar :loading="isLoading" :exportable="hasData" @query="query" @export="exportCsv" />
  <template v-if="hasData">
    <V3MetricGrid class="v3-transfer__summary" min-width="130px">
      <V3MetricTile :label="$t('V3.transfer.count')" :value="data.length" />
      <V3MetricTile :label="$t('V3.transfer.average_time')" :value="summary.averageTime" />
      <V3MetricTile :label="$t('V3.transfer.longest_time')" :value="summary.longestTime" />
      <V3MetricTile :label="$t('V3.transfer.average_loss')" :value="summary.averageLoss" unit="%" />
    </V3MetricGrid>
    <V3DataTable class="v3-transfer__table" :columns="columns" :rows="pageRows" :loading="isLoading" />
    <V3Pagination v-model:page="page" :page-size="pageSize" :total="total" />
  </template>
  <V3EmptyState v-else :state="emptyState" :loading="isLoading" />
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { LogAPI } from '@/api/VMSAPI'
import V3DataTable from '@/components/v3/base/V3DataTable.vue'
import V3EmptyState from '@/components/v3/base/V3EmptyState.vue'
import V3MetricGrid from '@/components/v3/base/V3MetricGrid.vue'
import V3MetricTile from '@/components/v3/base/V3MetricTile.vue'
import V3Pagination from '@/components/v3/base/V3Pagination.vue'
import V3LogToolbar from './V3LogToolbar.vue'
import { useClientPaging } from '@/composables/v3/useClientPaging'
import { useLogRange } from '@/composables/v3/useLogRange'
import { useQuery } from '@/composables/v3/useQuery'
import { downloadCsv, formatDateTime, formatDuration, formatNumber } from '@/utils/v3Format'

const { t } = useI18n({ useScope: 'global' })
const { resolveApiRange } = useLogRange()
const { data, isLoading, hasData, emptyState, run: query } = useQuery(() => {
  const { from, to } = resolveApiRange()
  return LogAPI.GetTransferLog(from, to)
})
const { page, pageSize, total, pageRows } = useClientPaging(() => data.value)

const summary = computed(() => {
  const times = data.value.map(({ TimeSpend }) => Number(TimeSpend) || 0)
  const losses = data.value.map(({ BatLoss }) => Number(BatLoss) || 0)
  const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length
  return {
    averageTime: formatDuration(average(times)),
    longestTime: formatDuration(times.reduce((max, value) => Math.max(max, value), 0)),
    averageLoss: formatNumber(average(losses), 1)
  }
})

const toMeters = ({ Odometry: kilometers }) => formatNumber(Number(kilometers) * 1000, 1)

const columns = computed(() => [
  { id: 'start', label: t('V3.transfer.start'), value: (row) => formatDateTime(row.StartTime), isNowrap: true },
  { id: 'end', label: t('V3.transfer.end'), value: (row) => formatDateTime(row.EndTime), isNowrap: true },
  { id: 'spend', label: t('V3.transfer.time_spend'), value: (row) => formatDuration(row.TimeSpend), isNumber: true },
  { id: 'from', label: t('V3.transfer.from'), value: (row) => row.FromName },
  { id: 'to', label: t('V3.transfer.to'), value: (row) => row.ToName },
  { id: 'origin', label: t('V3.transfer.start_location'), value: (row) => row.StartLocName },
  { id: 'battery', label: t('V3.transfer.battery'), value: (row) => `${row.BatLvStart} → ${row.BatLvEnd}`, isNumber: true },
  { id: 'loss', label: t('V3.transfer.loss'), value: (row) => row.BatLoss, isNumber: true },
  { id: 'distance', label: t('V3.transfer.distance'), value: toMeters, isNumber: true }
])

function exportCsv() {
  downloadCsv('Transfer_Log', [
    { label: t('V3.transfer.start'), value: (row) => row.StartTime },
    { label: t('V3.transfer.end'), value: (row) => row.EndTime },
    { label: `${t('V3.transfer.time_spend')} (s)`, value: (row) => row.TimeSpend },
    { label: t('V3.transfer.from'), value: (row) => row.FromName },
    { label: t('V3.transfer.to'), value: (row) => row.ToName },
    { label: t('V3.transfer.start_location'), value: (row) => row.StartLocName },
    { label: t('V3.transfer.battery_start'), value: (row) => row.BatLvStart },
    { label: t('V3.transfer.battery_end'), value: (row) => row.BatLvEnd },
    { label: t('V3.transfer.loss'), value: (row) => row.BatLoss },
    { label: t('V3.transfer.distance'), value: toMeters }
  ], data.value)
}

onMounted(query)
</script>

<style lang="scss" scoped>
.v3-transfer__summary {
  flex-shrink: 0;
  padding: var(--v3-gap-sm) 0;
}

.v3-transfer__table {
  flex: 1 1 auto;
}
</style>
