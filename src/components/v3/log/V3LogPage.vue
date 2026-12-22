<template>
  <div class="v3-log-page">
    <V3ModeSwitch class="v3-log-page__views" :label="$t('V3.section.log')" :model-value="viewId" :options="viewOptions"
      @request-change="viewId = $event" />
    <V3Card class="v3-log-page__content" align-top>
      <KeepAlive>
        <component :is="VIEWS[viewId]" />
      </KeepAlive>
    </V3Card>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import V3Card from '@/components/v3/base/V3Card.vue'
import V3ModeSwitch from '@/components/v3/base/V3ModeSwitch.vue'
import V3ParkingLog from './V3ParkingLog.vue'
import V3SystemLog from './V3SystemLog.vue'
import V3TransferLog from './V3TransferLog.vue'
import V3UtilizationLog from './V3UtilizationLog.vue'
import V3VibrationLog from './V3VibrationLog.vue'

const VIEWS = Object.freeze({
  system: V3SystemLog,
  parking: V3ParkingLog,
  transfer: V3TransferLog,
  utilization: V3UtilizationLog,
  vibration: V3VibrationLog
})

const { t } = useI18n({ useScope: 'global' })
const viewId = ref('system')
const viewOptions = computed(() => Object.keys(VIEWS).map((id) => ({ value: id, label: t(`V3.log.view_${id}`) })))
</script>

<style lang="scss" scoped>
.v3-log-page {
  display: flex;
  flex-direction: column;
  gap: var(--v3-gap);
  height: 100%;
  min-height: 440px;
}

.v3-log-page__views {
  width: min(100%, 720px);
  background: var(--v3-surface);
}

.v3-log-page__content {
  flex: 1 1 auto;
}
</style>
