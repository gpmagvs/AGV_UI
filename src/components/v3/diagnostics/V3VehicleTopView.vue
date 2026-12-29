<template>
  <svg class="v3-top-view" viewBox="0 0 400 440" role="group" :aria-label="$t('V3.sensor.top_view')">
    <g v-for="zone in zones" :key="zone.id" class="v3-top-view__zone" :class="resolveClass(zone)" @click="$emit('select', zone.id)">
      <path :d="zone.path" />
      <text :x="zone.x" :y="zone.y">{{ zone.shortLabel }}</text>
      <text class="v3-top-view__state" :x="zone.x" :y="zone.y + 20">{{ zone.statusLabel }}</text>
    </g>

    <!-- 車體四角的超音波感測器 -->
    <g v-for="corner in corners" :key="corner.id" class="v3-top-view__corner" :class="resolveClass(corner)" @click="$emit('select', corner.id)">
      <circle :cx="corner.dotX" :cy="corner.dotY" r="8" />
      <text :x="corner.x" :y="corner.y">{{ corner.shortLabel }}</text>
      <text class="v3-top-view__state" :x="corner.x" :y="corner.y + 19">{{ corner.distanceText }}</text>
    </g>

    <!-- 車體；牙叉車的牙叉朝上，立柱與車身在下 -->
    <rect v-if="bumper" class="v3-top-view__bumper" :class="resolveClass(bumper)" x="121" y="121" width="158" height="198" rx="20"
      @click="$emit('select', bumper.id)" />
    <template v-if="hasFork">
      <rect class="v3-top-view__fork" x="158" y="140" width="20" height="90" rx="4" />
      <rect class="v3-top-view__fork" x="222" y="140" width="20" height="90" rx="4" />
      <rect class="v3-top-view__body" x="132" y="226" width="136" height="82" rx="10" />
    </template>
    <rect v-else class="v3-top-view__body" x="132" y="132" width="136" height="176" rx="14" />
    <path v-if="!hasFork" class="v3-top-view__heading" d="M200 146 l13 18 h-26 z" />

    <rect v-for="part in parts" :key="part.id" class="v3-top-view__part" :class="resolveClass(part)" :x="part.x" :y="part.y"
      :width="part.width" :height="part.height" rx="4" @click="$emit('select', part.id)" />
  </svg>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/** 各方向保護區的扇形與文字位置 */
const ZONE_SHAPES = Object.freeze({
  front: { path: 'M136 112 L92 18 Q200 -10 308 18 L264 112 Z', x: 200, y: 52 },
  back: { path: 'M136 328 L92 422 Q200 450 308 422 L264 328 Z', x: 200, y: 376 },
  left: { path: 'M112 136 L18 96 Q-6 220 18 344 L112 304 Z', x: 60, y: 214 },
  right: { path: 'M288 136 L382 96 Q406 220 382 344 L288 304 Z', x: 340, y: 214 }
})

/** 超音波感測器的圓點與文字位置，落在四個雷射扇形之間 */
const CORNER_SHAPES = Object.freeze({
  front_left: { dotX: 110, dotY: 110, x: 48, y: 44 },
  front_right: { dotX: 290, dotY: 110, x: 352, y: 44 },
  rear_left: { dotX: 110, dotY: 330, x: 48, y: 388 },
  rear_right: { dotX: 290, dotY: 330, x: 352, y: 388 }
})

const wheel = (x, y) => Object.freeze({ x, y, width: 14, height: 38 })
/** 以驅動器數量決定輪子位置；牙叉車的輪子在車身段 */
const WHEEL_SHAPES = Object.freeze({
  2: [wheel(138, 201), wheel(248, 201)],
  4: [wheel(138, 146), wheel(248, 146), wheel(138, 256), wheel(248, 256)]
})
const FORK_WHEEL_SHAPES = Object.freeze([wheel(138, 260), wheel(248, 260)])
const PART_SHAPES = Object.freeze({
  vertical: { x: 156, y: 232, width: 88, height: 14 },
  'fork-obstacle': { x: 154, y: 128, width: 92, height: 10 }
})

const props = defineProps({
  /** useSensors 的 sensors */
  sensors: { type: Array, required: true },
  selectedId: { type: String, default: '' },
  hasFork: { type: Boolean, default: false }
})
defineEmits(['select'])

const { t } = useI18n({ useScope: 'global' })

const zones = computed(() =>
  props.sensors.filter(({ side }) => side).map((sensor) => ({ ...sensor, ...ZONE_SHAPES[sensor.side], shortLabel: t(`V3.sensor.side_${sensor.side}`) }))
)
const corners = computed(() =>
  props.sensors.filter(({ corner }) => corner).map((sensor) => ({ ...sensor, ...CORNER_SHAPES[sensor.corner], shortLabel: t(`V3.sensor.corner_${sensor.corner}`) }))
)
const bumper = computed(() => props.sensors.find(({ id }) => id === 'bumper'))

const parts = computed(() => {
  const wheels = props.sensors.filter(({ id }) => id.startsWith('wheel-'))
  const wheelShapes = props.hasFork && wheels.length === 2 ? FORK_WHEEL_SHAPES : WHEEL_SHAPES[wheels.length] ?? []
  const others = props.sensors.filter(({ id }) => PART_SHAPES[id]).map((sensor) => ({ ...sensor, ...PART_SHAPES[sensor.id] }))
  return [...wheelShapes.map((shape, index) => ({ ...wheels[index], ...shape })), ...others]
})

function resolveClass({ id, tone, status }) {
  return [`v3-tone-${tone}`, { 'is-selected': id === props.selectedId, 'is-bypass': status === 'bypass' }]
}
</script>

<style lang="scss" scoped>
.v3-top-view {
  display: block;
  width: 100%;
  max-width: 460px;
  max-height: 62vh;
  margin: 0 auto;
}

.v3-top-view__zone {
  cursor: pointer;

  path {
    fill: var(--tone-soft);
    stroke: var(--tone);
    stroke-width: 1.5;
    transition: fill 0.2s ease;
  }

  text {
    fill: var(--v3-text);
    font-size: 15px;
    text-anchor: middle;
  }

  .v3-top-view__state {
    fill: var(--tone);
    font-weight: 700;
  }

  &.is-bypass path {
    fill: transparent;
    stroke-dasharray: 6 5;
  }

  &.v3-tone-danger path,
  &.v3-tone-warn path {
    stroke-width: 3;
  }

  &.is-selected path {
    stroke: var(--v3-accent);
    stroke-width: 4;
  }
}

.v3-top-view__corner {
  cursor: pointer;

  circle {
    fill: var(--tone);
    stroke: var(--v3-surface, #fff);
    stroke-width: 2;
  }

  text {
    fill: var(--v3-text);
    font-size: 14px;
    text-anchor: middle;
  }

  .v3-top-view__state {
    fill: var(--tone);
    font-weight: 700;
  }

  &.is-bypass circle {
    fill: transparent;
    stroke: var(--tone);
    stroke-dasharray: 4 3;
  }

  &.is-selected circle {
    stroke: var(--v3-accent);
    stroke-width: 4;
  }
}

.v3-top-view__bumper {
  fill: none;
  stroke: var(--tone);
  stroke-width: 5;
  cursor: pointer;
  pointer-events: stroke;

  &.is-selected {
    stroke: var(--v3-accent);
    stroke-width: 8;
  }
}

.v3-top-view__body {
  fill: #dfe5eb;
  stroke: #8593a1;
  stroke-width: 1.5;
}

.v3-top-view__fork {
  fill: #aab6c2;
  stroke: #8593a1;
}

.v3-top-view__heading {
  fill: #8593a1;
}

.v3-top-view__part {
  fill: var(--tone);
  stroke: transparent;
  stroke-width: 12;
  cursor: pointer;

  &.is-selected {
    stroke: var(--v3-accent);
    stroke-width: 4;
  }
}
</style>
