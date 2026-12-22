<template>
  <V3Card :title="$t('laser_switch.title')">
    <template #extra>
      <V3StatusBadge :tone="isBypassed ? 'warn' : 'info'">{{ $t('laser_switch.current') }} {{ modeText }}</V3StatusBadge>
    </template>
    <div class="v3-laser">
      <button v-for="mode in namedModes" :key="mode.mode" type="button" class="v3-laser__mode" :class="{ 'is-current': mode.mode === currentMode }"
        :aria-pressed="mode.mode === currentMode" :disabled="isSwitching" @click="switchMode(mode)">
        <span class="v3-laser__number">{{ mode.mode }}</span>
        <span>{{ mode.name }}</span>
      </button>
    </div>
    <div v-if="unnamedModes.length" class="v3-laser__unnamed">
      <span>{{ $t('V3.sensor.unnamed_modes') }}</span>
      <button v-for="mode in unnamedModes" :key="mode.mode" type="button" class="v3-laser__mode is-unnamed"
        :class="{ 'is-current': mode.mode === currentMode }" :aria-pressed="mode.mode === currentMode" :disabled="isSwitching" @click="switchMode(mode)">
        {{ mode.mode }}
      </button>
    </div>
  </V3Card>
</template>

<script setup>
import { computed } from 'vue'
import V3Card from '@/components/v3/base/V3Card.vue'
import V3StatusBadge from '@/components/v3/base/V3StatusBadge.vue'
import { useLaserMode } from '@/composables/v3/useLaserMode'

const { modes, modeText, currentMode, isSwitching, switchMode } = useLaserMode()
const namedModes = computed(() => modes.value.filter(({ name }) => name))
const unnamedModes = computed(() => modes.value.filter(({ name }) => !name))
const isBypassed = computed(() => !!modes.value.find(({ mode }) => mode === currentMode.value)?.isBypass)
</script>

<style lang="scss" scoped>
.v3-laser {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 164px), 1fr));
  gap: var(--v3-gap-sm);
}

.v3-laser__mode {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: var(--v3-touch);
  min-height: var(--v3-touch);
  padding: 6px 10px;
  border: 1px solid var(--v3-line);
  border-radius: 6px;
  background: var(--v3-surface);
  color: var(--v3-text);
  font-size: var(--v3-font-sm);
  font-weight: 600;
  text-align: left;
  touch-action: manipulation;

  &.is-unnamed {
    justify-content: center;
    font-weight: 400;
  }

  &.is-current {
    border-color: var(--v3-accent);
    background: var(--v3-accent);
    color: var(--v3-on-accent);

    .v3-laser__number {
      color: inherit;
    }
  }

  &:focus-visible {
    outline: 3px solid var(--v3-accent);
    outline-offset: 2px;
  }

  &:disabled {
    opacity: 0.55;
  }
}

.v3-laser__number {
  min-width: 20px;
  color: var(--v3-text-muted);
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.v3-laser__unnamed {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--v3-gap-sm);
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
}
</style>
