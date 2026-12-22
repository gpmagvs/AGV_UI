<template>
  <div class="v3-timeline">
    <h3>{{ $t('V3.utilization.timeline') }}</h3>
    <div v-for="day in days" :key="day.label" class="v3-timeline__row">
      <span class="v3-timeline__day">{{ day.label }}</span>
      <svg viewBox="0 0 1440 10" preserveAspectRatio="none" role="img" :aria-label="day.label">
        <rect v-for="(block, index) in day.blocks" :key="index" :x="block.x" y="0" :width="block.width" height="10" :fill="block.color" />
      </svg>
    </div>
    <div class="v3-timeline__row" aria-hidden="true">
      <span class="v3-timeline__day"></span>
      <div class="v3-timeline__hours"><span v-for="hour in HOURS" :key="hour">{{ hour }}</span></div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import moment from 'moment'

const props = defineProps({
  /** [{ color, from(ms), to(ms) }]，依時間排序 */
  segments: { type: Array, required: true }
})

const HOURS = ['00:00', '06:00', '12:00', '18:00', '24:00']
const MINUTE_MS = 60000
/** 過短的狀態仍需看得到 */
const MIN_WIDTH = 1.5

/** 一天一列、橫軸為 24 小時；跨日的狀態切成多段 */
const days = computed(() => {
  const rows = new Map()
  props.segments.forEach(({ from, to, color }) => {
    let start = from
    while (start < to) {
      const dayStart = moment(start).startOf('day')
      const end = Math.min(to, moment(dayStart).add(1, 'day').valueOf())
      const label = dayStart.format('MM/DD')
      if (!rows.has(label)) rows.set(label, [])
      rows.get(label).push({
        color,
        x: (start - dayStart.valueOf()) / MINUTE_MS,
        width: Math.max(MIN_WIDTH, (end - start) / MINUTE_MS)
      })
      start = end
    }
  })
  return Array.from(rows, ([label, blocks]) => ({ label, blocks }))
})
</script>

<style lang="scss" scoped>
.v3-timeline {
  display: flex;
  flex-direction: column;
  gap: 6px;

  h3 {
    margin: 0;
    color: var(--v3-text-muted);
    font-size: var(--v3-font-sm);
    font-weight: 600;
  }

  svg {
    flex: 1 1 auto;
    min-width: 0;
    height: 30px;
    border-radius: 4px;
    background: var(--v3-bg);
  }
}

.v3-timeline__row {
  display: flex;
  align-items: center;
  gap: var(--v3-gap-sm);
}

.v3-timeline__day {
  flex: 0 0 48px;
  font-size: var(--v3-font-xs);
  font-variant-numeric: tabular-nums;
}

.v3-timeline__hours {
  display: flex;
  flex: 1 1 auto;
  justify-content: space-between;
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
  font-variant-numeric: tabular-nums;
}
</style>
