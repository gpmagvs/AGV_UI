<template>
  <div class="v3-sensor-list">
    <section v-for="group in groups" :key="group.kind">
      <h3>{{ $t(`V3.sensor.kind_${group.kind}`) }}<template v-if="kindNotes[group.kind]">（{{ kindNotes[group.kind] }}）</template></h3>
      <button v-for="sensor in group.sensors" :key="sensor.id" type="button" class="v3-sensor-list__row"
        :class="{ 'is-selected': sensor.id === selectedId }" :aria-pressed="sensor.id === selectedId" @click="$emit('select', sensor.id)">
        <span>{{ sensor.label }}</span>
        <V3StatusBadge :tone="sensor.tone">{{ sensor.statusLabel }}</V3StatusBadge>
      </button>
    </section>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import V3StatusBadge from '@/components/v3/base/V3StatusBadge.vue'

const KINDS = ['laser', 'ultrasonic', 'contact', 'driver']

const props = defineProps({
  /** useSensors 的 sensors */
  sensors: { type: Array, required: true },
  /** 顯示在群組標題後的補充說明，以感測器種類為 key */
  kindNotes: { type: Object, default: () => ({}) },
  selectedId: { type: String, default: '' }
})
defineEmits(['select'])

const groups = computed(() =>
  KINDS.map((kind) => ({ kind, sensors: props.sensors.filter((sensor) => sensor.kind === kind) })).filter(({ sensors }) => sensors.length)
)
</script>

<style lang="scss" scoped>
.v3-sensor-list {
  display: flex;
  flex-direction: column;
  gap: var(--v3-gap);
}

h3 {
  margin: 0 0 4px;
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
  font-weight: 600;
}

.v3-sensor-list__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--v3-gap);
  width: 100%;
  min-height: var(--v3-touch);
  padding: 4px 8px;
  border: 0;
  border-bottom: 1px solid var(--v3-line);
  background: transparent;
  color: var(--v3-text);
  font-size: var(--v3-font-sm);
  text-align: left;
  touch-action: manipulation;

  &.is-selected {
    background: var(--v3-accent-soft);
  }

  &:focus-visible {
    outline: 3px solid var(--v3-accent);
    outline-offset: -3px;
  }
}
</style>
