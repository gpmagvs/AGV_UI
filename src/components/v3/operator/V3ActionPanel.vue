<template>
  <div class="v3-actions">
    <V3ModeSwitch :label="$t('V3.command.online_mode')" :model-value="isOnline" :options="onlineOptions"
      :loading="isSwitchingOnline" :disabled="isLocked" @request-change="setOnlineMode" />
    <V3ModeSwitch :label="$t('V3.command.auto_mode')" :model-value="isAuto" :options="autoOptions"
      :loading="isSwitchingAuto" :disabled="isLocked" @request-change="setAutoMode" />

    <V3Button large icon="bi-power" :variant="needsInitialize ? 'primary' : 'default'" :disabled="isLocked"
      :loading="isSendingInitialize || isInitializing" @click="initialize">
      {{ isInitializing ? $t('initializing') : $t('initialize') }}
    </V3Button>
    <V3Button large icon="bi-arrow-counterclockwise" :variant="hasActiveAlarm ? 'danger' : 'default'"
      :disabled="isDisconnected" @click="resetAlarm">
      {{ $t('reset_alarm') }}
    </V3Button>
    <V3Button large :icon="isBuzzerMuted ? 'bi-volume-mute' : 'bi-volume-up'"
      :variant="isBuzzerPlaying ? 'primary' : 'default'" :disabled="isDisconnected" @click="turnOffBuzzer">
      {{ $t('buzzer_off') }}
    </V3Button>
    <V3Button v-if="isCstReadable" large icon="bi-box-arrow-up" :disabled="isDisconnected" @click="removeCargoData">
      {{ $t('cst-remove') }}
    </V3Button>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import V3Button from '@/components/v3/base/V3Button.vue'
import V3ModeSwitch from '@/components/v3/base/V3ModeSwitch.vue'
import { useBackendConnection } from '@/composables/v3/useBackendConnection'
import { useHasActiveAlarm, useVehicleCommands } from '@/composables/v3/useVehicleCommands'
import { useVehicleStatus } from '@/composables/v3/useVehicleStatus'

const { t } = useI18n({ useScope: 'global' })
const { isDisconnected, hasReceivedStatus } = useBackendConnection()
const { isOnline, isAuto, isInitialized, isInitializing, isCstReadable } = useVehicleStatus()
const {
  isSwitchingOnline, isSwitchingAuto, isSendingInitialize, isBuzzerPlaying, isBuzzerMuted,
  initialize, resetAlarm, turnOffBuzzer, removeCargoData, setAutoMode, setOnlineMode
} = useVehicleCommands()
const hasActiveAlarm = useHasActiveAlarm()

/** 尚未收到車輛狀態時，車種與模式都還是預設值，不可據此操作 */
const isLocked = computed(() => isDisconnected.value || !hasReceivedStatus.value || isInitializing.value)
/** 有異常時先引導排除異常，之後才引導初始化 */
const needsInitialize = computed(() => hasReceivedStatus.value && !isInitialized.value && !hasActiveAlarm.value)

const onlineOptions = computed(() => [
  { value: false, label: t('V3.command.offline') },
  { value: true, label: t('V3.command.online') }
])
const autoOptions = computed(() => [
  { value: false, label: t('V3.command.manual') },
  { value: true, label: t('V3.command.auto') }
])
</script>

<style lang="scss" scoped>
@use '@/styles/v3-mixins' as v3;

.v3-actions {
  display: flex;
  flex-direction: column;
  gap: var(--v3-gap-sm);

  > * {
    flex-shrink: 0;
  }

  @include v3.short-landscape {
    gap: 6px;
  }

  @include v3.narrow {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
