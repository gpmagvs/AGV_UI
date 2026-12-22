<template>
  <V3Card :title="$t('V3.section.safety_plc')">
    <template v-if="hasStatus" #extra>
      <V3StatusBadge :tone="isConnected ? 'ok' : 'danger'">{{ $t(isConnected ? 'SaftyPLC.connected' : 'SaftyPLC.disconnected') }}</V3StatusBadge>
    </template>
    <template v-if="hasStatus">
      <V3MetricGrid min-width="120px">
        <V3MetricTile v-for="metric in metrics" :key="metric.id" :label="metric.label" :value="metric.value" :tone="metric.tone" />
      </V3MetricGrid>
      <V3Button icon="bi-diagram-3" @click="overview.showDialog = true">{{ $t('V3.sys.safety_chain') }}</V3Button>
      <!-- 安全鏈圖與軟體復歸沿用既有對話框，只隱藏它的按鈕 -->
      <div class="v3-safety-plc__legacy"><SaftyPLCStatus ref="overview" /></div>
    </template>
    <V3EmptyState v-else :message="$t('SaftyPLC.no_data')" />
  </V3Card>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { SaftyPLCStore } from '@/store'
import SaftyPLCStatus from '@/components/SaftyPLC/SaftyPLCStatus.vue'
import V3Button from '@/components/v3/base/V3Button.vue'
import V3Card from '@/components/v3/base/V3Card.vue'
import V3EmptyState from '@/components/v3/base/V3EmptyState.vue'
import V3MetricGrid from '@/components/v3/base/V3MetricGrid.vue'
import V3MetricTile from '@/components/v3/base/V3MetricTile.vue'
import V3StatusBadge from '@/components/v3/base/V3StatusBadge.vue'

const { t } = useI18n({ useScope: 'global' })
const hasStatus = computed(() => SaftyPLCStore.getters.HasStatus)
const isConnected = computed(() => SaftyPLCStore.getters.Connected)

/** 安全判定規則只存在既有元件，直接讀取其結果，避免兩處規則不一致 */
const overview = ref(null)
const metrics = computed(() => {
  if (!overview.value) return []
  const { motor1, motor2, abnormalSignals, signalStateText, signalTipClass } = overview.value
  const toMotor = (id, signal) => ({
    id,
    label: t(`SaftyPLCOverview.${id}`),
    value: signalStateText(signal),
    tone: { 'tip-on': 'ok', 'tip-off': 'danger' }[signalTipClass(signal)] ?? 'neutral'
  })
  return [
    toMotor('motor_1', motor1),
    toMotor('motor_2', motor2),
    {
      id: 'abnormal',
      label: t('SaftyPLCOverview.stat_abnormal'),
      value: abnormalSignals.length || t('SaftyPLCOverview.stat_all_normal'),
      tone: abnormalSignals.length ? 'danger' : 'ok'
    }
  ]
})
</script>

<style lang="scss" scoped>
.v3-safety-plc__legacy {
  display: none;
}
</style>
