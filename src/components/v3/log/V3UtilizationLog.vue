<template>
  <V3LogToolbar :loading="isLoading" :exportable="hasData" @query="query" @export="exportCsv" />
  <div v-if="hasData" class="v3-utilization">
    <div class="v3-utilization__headline">
      <V3MetricTile :label="$t('V3.utilization.run_rate')" :value="runRate" unit="%" large />
      <V3MetricTile :label="$t('V3.utilization.total')" :value="formatDuration(data.totalSeconds)" large />
    </div>
    <div class="v3-utilization__share" role="img" :aria-label="$t('V3.log.view_utilization')">
      <span v-for="state in data.states" :key="state.id" :style="{ flexGrow: state.seconds, background: state.color }"></span>
    </div>
    <dl class="v3-utilization__states">
      <div v-for="state in data.states" :key="state.id">
        <dt><i :style="{ background: state.color }" aria-hidden="true"></i>{{ $t(`V3.run_state.${state.id}`) }}</dt>
        <dd>{{ formatNumber(state.percent, 1) }}% <small>{{ formatDuration(state.seconds) }}</small></dd>
      </div>
    </dl>
    <V3StateTimeline v-if="data.segments.length" :segments="data.segments" />
  </div>
  <V3EmptyState v-else :state="emptyState" :loading="isLoading" />
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { DataAnalysisAPI } from '@/api/VMSAPI'
import V3EmptyState from '@/components/v3/base/V3EmptyState.vue'
import V3MetricTile from '@/components/v3/base/V3MetricTile.vue'
import V3LogToolbar from './V3LogToolbar.vue'
import V3StateTimeline from './V3StateTimeline.vue'
import { useLogRange } from '@/composables/v3/useLogRange'
import { useQuery } from '@/composables/v3/useQuery'
import { RUN_STATES } from '@/constants/v3Diagnostics'
import { downloadCsv, formatDuration, formatNumber, toApiTime } from '@/utils/v3Format'

/** 後端回傳欄位的前綴與對應狀態 */
const FIELDS = Object.freeze([
  { prefix: 'RUN', state: RUN_STATES[2] },
  { prefix: 'IDLE', state: RUN_STATES[1] },
  { prefix: 'CHARGING', state: RUN_STATES[4] },
  { prefix: 'DOWN', state: RUN_STATES[3] }
])

const { t } = useI18n({ useScope: 'global' })
const { resolveApiRange } = useLogRange()

function toUtilization(response) {
  const totalSeconds = FIELDS.reduce((sum, { prefix }) => sum + (Number(response[`${prefix}_Sec`]) || 0), 0)
  const states = FIELDS.map(({ prefix, state }) => {
    const seconds = Number(response[`${prefix}_Sec`]) || 0
    return { ...state, seconds, percent: totalSeconds ? (seconds / totalSeconds) * 100 : 0 }
  })
  const segments = FIELDS.flatMap(({ prefix, state }) =>
    (response[`${prefix}_Times`] ?? []).map(([from, to]) => ({ ...state, from: new Date(from).getTime(), to: new Date(to).getTime() }))
  )
    .filter(({ from, to }) => to > from)
    .sort((a, b) => a.from - b.from)
  return { totalSeconds, states, segments }
}

const { data, isLoading, hasData, emptyState, run: query } = useQuery(async () => {
  const { from, to } = resolveApiRange()
  return toUtilization(await DataAnalysisAPI.QueryAvalibility(from, to))
}, { isEmpty: ({ totalSeconds }) => !totalSeconds })

const runRate = computed(() => formatNumber(data.value.states.find(({ id }) => id === 'run').percent, 1))

function exportCsv() {
  downloadCsv('Utilization', [
    { label: t('V3.utilization.state'), value: ({ id }) => t(`V3.run_state.${id}`) },
    { label: t('V3.transfer.start'), value: ({ from }) => toApiTime(from) },
    { label: t('V3.transfer.end'), value: ({ to }) => toApiTime(to) },
    { label: `${t('V3.transfer.time_spend')} (s)`, value: ({ from, to }) => Math.round((to - from) / 1000) }
  ], data.value.segments)
}

onMounted(query)
</script>

<style lang="scss" scoped>
.v3-utilization {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: var(--v3-gap-lg);
  min-height: 0;
  overflow: auto;
}

.v3-utilization__headline {
  display: flex;
  flex-wrap: wrap;
  gap: var(--v3-gap) 48px;
}

.v3-utilization__share {
  display: flex;
  flex-shrink: 0;
  gap: 2px;
  height: 28px;
  overflow: hidden;
  border-radius: 6px;

  span {
    flex-basis: 0;
  }
}

.v3-utilization__states {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: var(--v3-gap);
  margin: 0;

  dt {
    color: var(--v3-text-muted);
    font-size: var(--v3-font-xs);
    font-weight: 400;
  }

  dd {
    margin: 0;
    font-size: 20px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
  }

  small {
    color: var(--v3-text-muted);
    font-size: var(--v3-font-xs);
    font-weight: 400;
  }

  i {
    display: inline-block;
    width: 12px;
    height: 12px;
    margin-right: 6px;
    border-radius: 3px;
    vertical-align: -1px;
  }
}
</style>
