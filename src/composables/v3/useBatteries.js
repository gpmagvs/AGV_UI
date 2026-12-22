import { computed, effectScope, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ROS_STORE } from '@/store/ros_store'
import { BATTERY_ERROR_FLAGS, CHARGING_THRESHOLD_MA, DISCHARGING_THRESHOLD_MA } from '@/constants/v3Diagnostics'
import { formatNumber, formatText } from '@/utils/v3Format'

const COMMUNICATION_ERROR_STATE = -1

/** 車控每次只回報一顆電池，需依編號累積；全域共用一份 */
const rawBatteries = shallowRef({})
let isListening = false

/** 進入 /v3 就開始累積；等診斷頁開啟才開始，會漏掉其他顆電池的異常 */
export function startBatteryCollection() {
  if (isListening) return
  isListening = true
  effectScope(true).run(() => {
    watch(
      () => ROS_STORE.getters.BatteryInfo,
      (battery) => {
        if (battery?.batteryID === undefined || battery.batteryID === null) return
        rawBatteries.value = { ...rawBatteries.value, [battery.batteryID]: battery }
      },
      { immediate: true }
    )
  })
}

const clampPercent = (value) => Math.min(100, Math.max(0, Number(value) || 0))

/** 電池詳細資料，供診斷使用；主畫面的電量另取自車輛狀態 */
export function useBatteries() {
  const { t } = useI18n({ useScope: 'global' })
  startBatteryCollection()

  function toBattery(raw) {
    const chargeCurrent = Number(raw.chargeCurrent) || 0
    const dischargeCurrent = Number(raw.dischargeCurrent) || 0
    const milliVolt = Number(raw.voltage ?? raw.Voltage) || 0
    const errorCode = Number(raw.errorCode) || 0
    const isOffline = Number(raw.state) === COMMUNICATION_ERROR_STATE
    const isCharging = chargeCurrent > CHARGING_THRESHOLD_MA
    const isDischarging = dischargeCurrent > DISCHARGING_THRESHOLD_MA
    const level = clampPercent(raw.batteryLevel)

    const resolveStatus = () => {
      if (isOffline) return { tone: 'danger', label: t('V3.battery.offline') }
      if (errorCode) return { tone: 'danger', label: t('V3.battery.fault') }
      if (isCharging) return { tone: 'info', label: t('V3.battery.charging') }
      if (level < 20) return { tone: 'danger', label: t('V3.battery.low') }
      if (isDischarging) return { tone: 'ok', label: t('V3.battery.discharging') }
      return { tone: level < 40 ? 'warn' : 'ok', label: t('V3.battery.standby') }
    }

    return {
      id: raw.batteryID,
      level,
      isCharging,
      isDischarging,
      hasFault: isOffline || errorCode > 0,
      errorCode,
      errors: BATTERY_ERROR_FLAGS.filter((flag) => errorCode & flag).map((flag) => t(`V3.battery.error_${flag}`)),
      ...resolveStatus(),
      voltage: formatNumber(milliVolt / 1000),
      chargeAmp: formatNumber(chargeCurrent / 1000),
      dischargeAmp: formatNumber(dischargeCurrent / 1000),
      loadWatt: formatNumber((milliVolt / 1000) * (dischargeCurrent / 1000), 0),
      minTemperature: formatText(raw.minCellTemperature),
      maxTemperature: formatText(raw.maxCellTemperature),
      cycle: formatText(raw.cycle),
      stateCode: formatText(raw.state),
      chargeTime: formatText(raw.chargeTime),
      useTime: formatText(raw.useTime)
    }
  }

  const batteries = computed(() =>
    Object.values(rawBatteries.value).sort((a, b) => Number(a.batteryID) - Number(b.batteryID)).map(toBattery)
  )

  return { batteries }
}
