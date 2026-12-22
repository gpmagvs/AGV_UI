<template>
  <V3LogToolbar :loading="isLoading" :exportable="hasData" :disabled="!isQueryable" @query="query" @export="exportCsv">
    <V3ModeSwitch :label="$t('V3.parking.query_by')" :model-value="queryBy" :options="queryByOptions" @request-change="queryBy = $event" />
    <el-select v-if="queryBy === 'location'" v-model="selectedTag" class="v3-parking__field" size="large" filterable
      :placeholder="$t('V3.parking.select_location')" @visible-change="$event && loadLocations()">
      <el-option v-for="location in locations" :key="location.tag" :value="location.tag" :label="location.label" />
    </el-select>
    <el-input v-else v-model="taskName" class="v3-parking__field" size="large" clearable :placeholder="$t('V3.log.task_name')" />
  </V3LogToolbar>

  <div v-if="hasData" class="v3-parking__result">
    <div class="v3-parking__overview">
      <V3ParkingTarget :points="data" />
      <V3MetricGrid min-width="160px">
        <V3MetricTile :label="$t('V3.parking.good_rate')" :value="statistics.goodRate" unit="%" :hint="`${statistics.goodCount} / ${data.length}`"
          :tone="statistics.goodCount === data.length ? 'ok' : 'warn'" />
        <V3MetricTile :label="$t('V3.parking.max_distance')" :value="statistics.maxDistance" unit="mm" />
        <V3MetricTile :label="$t('V3.parking.mean_x')" :value="statistics.meanX" unit="mm" :hint="`σ ${statistics.deviationX}`" />
        <V3MetricTile :label="$t('V3.parking.mean_y')" :value="statistics.meanY" unit="mm" :hint="`σ ${statistics.deviationY}`" />
      </V3MetricGrid>
    </div>
    <div class="v3-parking__records">
      <V3DataTable :columns="columns" :rows="pageRows" :row-tone="(row) => (row.IsGoodParkingLoaction ? '' : 'warn')" :loading="isLoading" />
      <V3Pagination v-model:page="page" :page-size="pageSize" :total="total" />
    </div>
  </div>
  <V3EmptyState v-else :state="emptyState" :loading="isLoading" :message="emptyState === 'initial' && !isLoading ? $t('V3.parking.initial') : ''" />
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { LogAPI } from '@/api/VMSAPI'
import V3DataTable from '@/components/v3/base/V3DataTable.vue'
import V3EmptyState from '@/components/v3/base/V3EmptyState.vue'
import V3MetricGrid from '@/components/v3/base/V3MetricGrid.vue'
import V3MetricTile from '@/components/v3/base/V3MetricTile.vue'
import V3ModeSwitch from '@/components/v3/base/V3ModeSwitch.vue'
import V3Pagination from '@/components/v3/base/V3Pagination.vue'
import V3LogToolbar from './V3LogToolbar.vue'
import V3ParkingTarget from './V3ParkingTarget.vue'
import { useClientPaging } from '@/composables/v3/useClientPaging'
import { useLogRange } from '@/composables/v3/useLogRange'
import { useQuery } from '@/composables/v3/useQuery'
import { downloadCsv, formatDateTime, formatNumber } from '@/utils/v3Format'

/** 後端約定：-1 代表不限地點，改以任務名稱查詢 */
const ANY_TAG = -1

const { t } = useI18n({ useScope: 'global' })
const { resolveApiRange } = useLogRange()

const queryBy = ref('location')
const queryByOptions = computed(() => ['location', 'task'].map((id) => ({ value: id, label: t(`V3.parking.by_${id}`) })))
const selectedTag = ref(null)
const taskName = ref('')
const locations = ref([])
const isQueryable = computed(() => (queryBy.value === 'location' ? selectedTag.value !== null : !!taskName.value.trim()))

const { data, isLoading, hasData, emptyState, run: query } = useQuery(() => {
  const { from, to } = resolveApiRange()
  const isByLocation = queryBy.value === 'location'
  return LogAPI.QueryParkingAcq({
    Tag: isByLocation ? selectedTag.value : ANY_TAG,
    TaskName: isByLocation ? '' : taskName.value.trim(),
    StartTimeStr: from,
    EndTimeStr: to
  })
})
const { page, pageSize, total, pageRows } = useClientPaging(() => data.value)

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length
function deviation(values) {
  const average = mean(values)
  return Math.sqrt(mean(values.map((value) => (value - average) ** 2)))
}

const statistics = computed(() => {
  const xs = data.value.map(({ X }) => X)
  const ys = data.value.map(({ Y }) => Y)
  const goodCount = data.value.filter(({ IsGoodParkingLoaction: isGood }) => isGood).length
  return {
    goodCount,
    goodRate: formatNumber((goodCount / data.value.length) * 100, 1),
    maxDistance: formatNumber(data.value.reduce((max, { X, Y }) => Math.max(max, Math.hypot(X, Y)), 0), 1),
    meanX: formatNumber(mean(xs), 1),
    meanY: formatNumber(mean(ys), 1),
    deviationX: formatNumber(deviation(xs), 1),
    deviationY: formatNumber(deviation(ys), 1)
  }
})

const columns = computed(() => [
  { id: 'time', label: t('V3.log.time'), value: (row) => formatDateTime(row.Time), isNowrap: true },
  { id: 'location', label: t('V3.parking.location'), value: (row) => row.ParkingLocation, isNowrap: true },
  { id: 'x', label: 'X (mm)', value: (row) => formatNumber(row.X, 1), isNumber: true },
  { id: 'y', label: 'Y (mm)', value: (row) => formatNumber(row.Y, 1), isNumber: true },
  { id: 'distance', label: t('V3.parking.distance'), value: (row) => formatNumber(row.DistanceToTagCenter, 1), isNumber: true },
  { id: 'task', label: t('V3.log.task_name'), value: (row) => row.TaskName, isNowrap: true }
])

function exportCsv() {
  const fields = ['Time', 'TaskName', 'ParkingTag', 'ParkingLocation', 'X', 'Y', 'DistanceToTagCenter', 'IsGoodParkingLoaction']
  downloadCsv('Parking_Accuracy', fields.map((field) => ({ label: field, value: (row) => row[field] })), data.value)
}

/** 後端格式為「tag:名稱」；每次展開選單時更新 */
async function loadLocations() {
  try {
    const list = await LogAPI.GetParkedLocs()
    locations.value = list
      .map((text) => {
        const [tag, ...nameParts] = text.split(':')
        return { tag: Number(tag), label: `${nameParts.join(':')} (Tag ${tag})` }
      })
      .sort((a, b) => a.tag - b.tag)
  } catch (error) {
    console.error('[v3] 停車地點讀取失敗', error)
  }
}
onMounted(loadLocations)
</script>

<style lang="scss" scoped>
.v3-parking__field {
  width: 240px;
}

.v3-parking__result {
  display: grid;
  flex: 1 1 auto;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: var(--v3-gap-lg);
  min-height: 0;
  overflow: auto;
}

.v3-parking__overview,
.v3-parking__records {
  display: flex;
  flex-direction: column;
  gap: var(--v3-gap);
  min-width: 0;
  min-height: 0;
}
</style>
