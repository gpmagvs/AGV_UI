<template>
  <section v-if="topAlarm" v-click-outside="close" class="v3-active-alarm" role="alert" @keydown.esc="close">
    <button type="button" class="v3-active-alarm__banner" :class="topAlarm.isWarning ? 'v3-tone-warn' : 'v3-tone-danger'"
      :aria-expanded="isExpanded" @click="isExpanded = !isExpanded">
      <i class="bi" :class="topAlarm.isWarning ? 'bi-exclamation-triangle-fill' : 'bi-x-octagon-fill'" aria-hidden="true"></i>
      <span class="v3-active-alarm__code">{{ topAlarm.code }}</span>
      <span class="v3-active-alarm__text">{{ topAlarm.text }}</span>
      <span v-if="hiddenCount" class="v3-active-alarm__more">{{ $t('V3.alarm.more', { count: hiddenCount }) }}</span>
      <time v-else class="v3-active-alarm__time">{{ topAlarm.time }}</time>
      <i class="bi" :class="isExpanded ? 'bi-chevron-up' : 'bi-chevron-down'" aria-hidden="true"></i>
    </button>
    <V3AlarmList v-if="isExpanded" class="v3-active-alarm__list" :label="$t('V3.alarm.list')" :alarms="activeAlarms" />
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ClickOutside as vClickOutside } from 'element-plus'
import V3AlarmList from './V3AlarmList.vue'
import { useActiveAlarms } from '@/composables/v3/useActiveAlarms'

const route = useRoute()
const { activeAlarms } = useActiveAlarms()

/** 固定只佔一列，避免異常數量改變版面；其餘展開後以浮層顯示 */
const topAlarm = computed(() => activeAlarms.value[0])
const hiddenCount = computed(() => activeAlarms.value.length - 1)

const isExpanded = ref(false)
function close() {
  isExpanded.value = false
}
watch([() => route.fullPath, () => !topAlarm.value], close)
</script>

<style lang="scss" scoped>
.v3-active-alarm {
  position: relative;
  z-index: 20;
}

.v3-active-alarm__banner {
  display: flex;
  align-items: center;
  gap: var(--v3-gap);
  width: 100%;
  height: 60px;
  padding: 0 16px;
  border: 0;
  border-radius: var(--v3-radius);
  background: var(--tone);
  color: var(--v3-on-accent);
  font-size: var(--v3-font-md);
  text-align: left;
  touch-action: manipulation;

  &:focus-visible {
    outline: 3px solid var(--v3-accent);
    outline-offset: 2px;
  }
}

.v3-active-alarm__code {
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}

.v3-active-alarm__text {
  display: -webkit-box;
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  overflow-wrap: anywhere;
  font-weight: 600;
  line-height: 1.3;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.v3-active-alarm__more,
.v3-active-alarm__time {
  flex-shrink: 0;
  font-size: var(--v3-font-sm);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.v3-active-alarm__list {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  left: 0;
  max-height: min(50vh, 440px);
}
</style>
