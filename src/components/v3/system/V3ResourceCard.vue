<template>
  <V3Card :title="$t('V3.system.computer')">
    <div class="v3-resource">
      <div v-for="resource in resources" :key="resource.id" class="v3-resource__item">
        <V3MetricTile :label="resource.label" :value="resource.value" large :tone="isAbnormal(resource) ? resource.tone : 'neutral'" />
        <V3Sparkline v-if="history[resource.id]" :values="history[resource.id]" :max="SPARKLINE_MAX[resource.id]" :tone="resource.tone" />
        <V3Meter v-else :label="resource.label" :percent="resource.percent" :tone="resource.tone" />
        <span class="v3-resource__detail">{{ resource.detail }}</span>
      </div>
    </div>
  </V3Card>
</template>

<script setup>
import V3Card from '@/components/v3/base/V3Card.vue'
import V3Meter from '@/components/v3/base/V3Meter.vue'
import V3MetricTile from '@/components/v3/base/V3MetricTile.vue'
import V3Sparkline from '@/components/v3/base/V3Sparkline.vue'
import { RESOURCE_THRESHOLDS } from '@/constants/v3Diagnostics'
import { useResourceUsage } from '@/composables/v3/useResourceUsage'

const SPARKLINE_MAX = Object.freeze({ cpu: 100, memory: RESOURCE_THRESHOLDS.memory.critical })

const { resources, history } = useResourceUsage()
const isAbnormal = ({ tone }) => tone === 'warn' || tone === 'danger'
</script>

<style lang="scss" scoped>
.v3-resource {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
  gap: var(--v3-gap-lg);
}

.v3-resource__item {
  display: grid;
  grid-template-rows: auto 44px auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.v3-resource__detail {
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
}
</style>
