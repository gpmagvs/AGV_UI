<template>
  <svg class="v3-sparkline" :class="`v3-tone-${tone}`" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
    <template v-if="points.length > 1">
      <polygon class="v3-sparkline__area" :points="`0,30 ${line} ${lastX},30`" />
      <polyline class="v3-sparkline__line" :points="line" />
    </template>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  values: { type: Array, required: true },
  /** 縱軸上限；資料超過時以資料最大值為準 */
  max: { type: Number, required: true },
  /** 橫軸容納的筆數，資料未滿時由左側開始累積 */
  capacity: { type: Number, default: 90 },
  tone: { type: String, default: 'info' }
})

const points = computed(() => {
  const upper = Math.max(props.max, ...props.values)
  return props.values.map((value, index) => [
    (index / (props.capacity - 1)) * 100,
    29 - (value / upper) * 28
  ])
})
const line = computed(() => points.value.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' '))
const lastX = computed(() => points.value[points.value.length - 1][0].toFixed(2))
</script>

<style lang="scss" scoped>
.v3-sparkline {
  display: block;
  width: 100%;
  height: 44px;
  border-bottom: 1px solid var(--v3-line);
}

.v3-sparkline__area {
  fill: var(--tone-soft);
}

.v3-sparkline__line {
  fill: none;
  stroke: var(--tone);
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}
</style>
