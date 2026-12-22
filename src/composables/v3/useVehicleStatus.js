import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { AGVStatusStore, SystemSettingsStore } from '@/store'

const STATE_TONE = Object.freeze({
  DOWN: 'danger',
  ALARM: 'danger',
  STOP: 'danger',
  ERROR: 'danger',
  SYSTEM_INIT: 'danger',
  WARNING: 'warn',
  IDLE: 'neutral',
  RUN: 'ok',
  WORKING: 'ok',
  CHARGING: 'info',
  INITIALIZE: 'info',
  INITIALIZING: 'info'
})

const NO_ORDER_ACTION = 999
const KNOWN_ORDER_ACTIONS = [0, 1, 2, 3, 6, 7, 8, 9, 10, 12, 13, 14]

const LOCALIZATION_STATE = Object.freeze({
  10: { tone: 'ok', labelKey: 'V3.location.ok' },
  20: { tone: 'warn', labelKey: 'V3.location.warning' },
  30: { tone: 'danger', labelKey: 'V3.location.lost' },
  40: { tone: 'danger', labelKey: 'V3.location.error' }
})
const UNKNOWN_LOCALIZATION = Object.freeze({ tone: 'neutral', labelKey: 'V3.location.unknown' })

function resolveBatteryTone(battery) {
  if (battery.IsCharging) return 'info'
  if (battery.BatteryLevel < 20) return 'danger'
  if (battery.BatteryLevel < 40) return 'warn'
  return 'ok'
}

/** 車輛狀態的唯讀檢視；畫面元件只從這裡取狀態，不直接讀 store */
export function useVehicleStatus() {
  const { t, te } = useI18n({ useScope: 'global' })

  const vehicle = computed(() => AGVStatusStore.getters.AGVStatus)

  const vehicleName = computed(() => vehicle.value.CarName || 'AGV')

  const isForkAgv = computed(() => AGVStatusStore.getters.IsForkAGV)
  const isInspectionAgv = computed(() => AGVStatusStore.getters.IsInspectionAGV)
  const isUniversalAgv = computed(() => AGVStatusStore.getters.IsUniversalAGV)

  const isOnline = computed(() => AGVStatusStore.getters.IsOnline)
  const isAuto = computed(() => AGVStatusStore.getters.IsAuto)
  const isInitialized = computed(() => !!vehicle.value.IsInitialized)
  const isInitializing = computed(() => !!vehicle.value.IsSystemIniting || AGVStatusStore.getters.IsAGVInitializing)
  const isRunning = computed(() => vehicle.value.SubState === 'RUN')

  /** 主狀態代碼，例如 IDLE、RUN；無資料時為空字串 */
  const stateCode = computed(() => String(vehicle.value.SubState || '').trim().toUpperCase())
  const stateTone = computed(() => STATE_TONE[stateCode.value] ?? 'neutral')
  const stateLabel = computed(() => {
    const key = `V3.state.${stateCode.value}`
    if (stateCode.value && te(key)) return t(key)
    return stateCode.value || t('V3.state.UNKNOWN')
  })

  const currentPoint = computed(() => vehicle.value.Last_Visit_MapPoint?.Graph?.Display || '')
  const targetPoint = computed(() => vehicle.value.NavInfo?.DestinationMapPoint?.Graph?.Display || '')
  const localization = computed(() => {
    const { tone, labelKey } = LOCALIZATION_STATE[vehicle.value.LocStatus] ?? UNKNOWN_LOCALIZATION
    return { tone, label: t(labelKey) }
  })

  const order = computed(() => {
    const info = vehicle.value.OrderInfo
    if (!info || info.ActionName === NO_ORDER_ACTION) return null
    const actionLabel = KNOWN_ORDER_ACTIONS.includes(info.ActionName)
      ? t(`V3.order.action_${info.ActionName}`)
      : t('V3.order.action_unknown')
    return { actionLabel, description: info.DisplayText || '' }
  })

  const batteries = computed(() =>
    (vehicle.value.BatteryStatus ?? []).map((battery, index) => ({
      id: battery.BatteryID ?? index,
      level: battery.BatteryLevel,
      isCharging: !!battery.IsCharging,
      tone: resolveBatteryTone(battery)
    }))
  )

  const isCstReadable = computed(() => !isInspectionAgv.value && !!SystemSettingsStore.getters.IsCstIDReadable)

  /** 載具狀態；有料無帳／有帳無料需提醒操作員 */
  const cargo = computed(() => {
    const id = vehicle.value.CST_Data || ''
    const exists = !!vehicle.value.CargoExist
    if (exists && !id && isCstReadable.value) return { id, exists, tone: 'warn', label: t('V3.cargo.no_id') }
    if (!exists && id) return { id, exists, tone: 'warn', label: t('V3.cargo.id_without_cargo') }
    if (exists) return { id, exists, tone: 'ok', label: t('V3.cargo.loaded') }
    return { id, exists, tone: 'neutral', label: t('V3.cargo.empty') }
  })

  return {
    vehicle,
    vehicleName,
    isForkAgv,
    isInspectionAgv,
    isUniversalAgv,
    isOnline,
    isAuto,
    isInitialized,
    isInitializing,
    isRunning,
    stateCode,
    stateTone,
    stateLabel,
    currentPoint,
    targetPoint,
    localization,
    order,
    batteries,
    isCstReadable,
    cargo
  }
}
