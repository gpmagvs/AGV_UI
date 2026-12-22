<template>
  <div class="v3-chart">
    <div class="v3-chart__bar">
      <div class="v3-chart__readout">
        <span class="v3-chart__time">{{ readoutTime }}</span>
        <span v-for="item in readout" :key="item.label" class="v3-chart__item">
          <i class="v3-chart__swatch" :style="{ background: item.color }" aria-hidden="true"></i>
          {{ item.label }} <strong v-if="item.value">{{ item.value }}</strong>
        </span>
        <span v-if="readoutState" class="v3-chart__item">{{ readoutState }}</span>
      </div>
      <div class="v3-chart__tools">
        <V3Button icon="bi-zoom-in" :aria-label="$t('V3.common.zoom_in')" @click="zoomIn" />
        <V3Button icon="bi-zoom-out" :aria-label="$t('V3.common.zoom_out')" @click="zoomOut" />
        <V3Button icon="bi-arrows-angle-expand" :aria-label="$t('V3.common.zoom_reset')" @click="resetZoom" />
      </div>
    </div>
    <div ref="plotHost" class="v3-chart__plot"></div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import moment from 'moment'
import { useTimeChart } from '@/composables/v3/useTimeChart'
import V3Button from './V3Button.vue'

const props = defineProps({
  /** 內容格式見 useTimeChart；另可帶 stateLabels 顯示游標所在的狀態 */
  chart: { type: Object, required: true }
})

const plotHost = ref(null)
const { cursorIndex, zoomIn, zoomOut, resetZoom } = useTimeChart(plotHost, () => props.chart)

const formatTime = (time) => moment(time).format('MM/DD HH:mm:ss')
const readoutTime = computed(() => {
  const { times } = props.chart
  if (cursorIndex.value === null) return `${formatTime(times[0])} – ${formatTime(times[times.length - 1])}`
  return formatTime(times[cursorIndex.value])
})
const readout = computed(() =>
  props.chart.series.map(({ label, color, values }) => {
    const value = cursorIndex.value === null ? null : values[cursorIndex.value]
    return { label, color, value: value === null || value === undefined ? '' : props.chart.formatValue?.(value) ?? String(value) }
  })
)
const readoutState = computed(() => (cursorIndex.value === null ? '' : props.chart.stateLabels?.[cursorIndex.value] ?? ''))
</script>

<style lang="scss" scoped>
.v3-chart {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: var(--v3-gap-sm);
  min-width: 0;
}

.v3-chart__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--v3-gap);
}

.v3-chart__readout {
  display: flex;
  flex-wrap: wrap;
  gap: 2px var(--v3-gap);
  min-width: 0;
  font-size: var(--v3-font-xs);
  font-variant-numeric: tabular-nums;
}

.v3-chart__time {
  color: var(--v3-text-muted);
}

.v3-chart__swatch {
  display: inline-block;
  width: 12px;
  height: 4px;
  margin-right: 2px;
  border-radius: 2px;
  vertical-align: middle;
}

.v3-chart__tools {
  display: flex;
  flex-shrink: 0;
  gap: 4px;

  :deep(.v3-button) {
    padding: 0;
  }

  :deep(.v3-button__label:empty) {
    display: none;
  }
}

.v3-chart__plot {
  /* 高度固定由此決定，避免 uPlot 內容反過來撐開容器 */
  position: relative;
  flex: 1 1 300px;
  min-height: 260px;
  overflow: hidden;
  touch-action: pan-y;

  :deep(.uplot) {
    position: absolute;
    inset: 0;
  }
}
</style>
