<template>
  <svg class="v3-target" viewBox="-112 -112 224 224" role="img" :aria-label="$t('V3.parking.target')">
    <circle v-for="ring in rings" :key="ring.radius" class="v3-target__ring" r="0" :style="{ r: `${ring.radius}px` }" />
    <path class="v3-target__axis" d="M-104 0 H104 M0 -104 V104" />
    <text x="106" y="11" text-anchor="end">X</text>
    <text x="5" y="-100">Y</text>
    <path class="v3-target__points v3-tone-info" :d="goodPath" />
    <path class="v3-target__points v3-tone-danger" :d="badPath" />
    <text v-for="ring in rings" :key="`label-${ring.radius}`" class="v3-target__label" x="3" :y="ring.radius - 3">{{ ring.label }}</text>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  /** 停車紀錄，X、Y 為與 Tag 中心的偏差（mm） */
  points: { type: Array, required: true }
})

const RADIUS = 100
const SCALE_STEPS = [5, 10, 20, 30, 50, 100, 200, 500, 1000]

/** 靶圖外圈代表的距離，取剛好能容納所有點的刻度 */
const limit = computed(() => {
  const farthest = props.points.reduce((max, { X, Y }) => Math.max(max, Math.hypot(X, Y)), 0)
  return SCALE_STEPS.find((step) => step >= farthest) ?? Math.ceil(farthest)
})
const rings = computed(() => [0.5, 1].map((ratio) => ({ radius: RADIUS * ratio, label: `${limit.value * ratio} mm` })))

/** 零長度線段搭配圓形端點即為圓點，筆數多時仍只有一個元素 */
const toPath = (points) => points.map(({ X, Y }) => `M${((X / limit.value) * RADIUS).toFixed(1)} ${((-Y / limit.value) * RADIUS).toFixed(1)}h0`).join('')
const goodPath = computed(() => toPath(props.points.filter(({ IsGoodParkingLoaction: isGood }) => isGood)))
const badPath = computed(() => toPath(props.points.filter(({ IsGoodParkingLoaction: isGood }) => !isGood)))
</script>

<style lang="scss" scoped>
.v3-target {
  display: block;
  width: 100%;
  max-width: 420px;
  max-height: 46vh;
  margin: 0 auto;

  text {
    fill: var(--v3-text-muted);
    font-size: 8px;
  }
}

/* 白邊讓刻度文字壓在點上仍可閱讀 */
.v3-target__label {
  paint-order: stroke;
  stroke: var(--v3-surface);
  stroke-width: 3px;
}

.v3-target__ring {
  fill: none;
  stroke: var(--v3-line);
}

.v3-target__axis {
  stroke: var(--v3-line);
}

.v3-target__points {
  fill: none;
  stroke: var(--tone);
  stroke-linecap: round;
  stroke-opacity: 0.65;
  stroke-width: 5;
}
</style>
