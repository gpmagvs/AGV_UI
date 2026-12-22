import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { DIOStore, SystemSettingsStore } from '@/store'
import { CONTACT_SENSORS, DEFAULT_CONTACT_TYPE, LASER_ZONES, LASER_ZONE_LEVELS } from '@/constants/v3Diagnostics'
import { useDrivers } from './useDrivers'
import { useVehicleStatus } from './useVehicleStatus'

const STATUS_TONE = Object.freeze({ normal: 'ok', slow: 'warn', stop: 'danger', triggered: 'danger', bypass: 'neutral', fault: 'danger' })

function toSignalMap(signals) {
  return new Map((signals ?? []).map(({ Name: name, State: state }) => [String(name ?? '').trim(), !!state]))
}

/** 保護區訊號為 B 接點，false 代表觸發；沒有定義任何一段時回傳 null */
function resolveLaserStatus(zone, inputs, outputs) {
  const levels = LASER_ZONE_LEVELS.filter((level) => inputs.has(zone.signalPrefix + level))
  if (!levels.length) return null
  if (outputs.get(zone.bypassSignal)) return 'bypass'
  const triggered = levels.filter((level) => !inputs.get(zone.signalPrefix + level))
  if (triggered.includes(levels[levels.length - 1])) return 'stop'
  return triggered.length ? 'slow' : 'normal'
}

/** 車身感測器目前狀態；車上沒有定義的訊號不列出 */
export function useSensors() {
  const { t } = useI18n({ useScope: 'global' })
  const { isForkAgv } = useVehicleStatus()
  const { drivers } = useDrivers()

  const inputs = computed(() => toSignalMap(DIOStore.getters.DIOStates?.Inputs))
  const outputs = computed(() => toSignalMap(DIOStore.getters.DIOStates?.Outputs))
  const hasIoData = computed(() => inputs.value.size > 0)

  const toSensor = (id, kind, status, extra = {}) => ({
    id,
    kind,
    status,
    tone: STATUS_TONE[status],
    label: t(`V3.sensor.${id.replace(/-/g, '_')}`),
    statusLabel: t(`V3.sensor_state.${status}`),
    ...extra
  })

  const laserZones = computed(() =>
    LASER_ZONES.map((zone) => ({ zone, status: resolveLaserStatus(zone, inputs.value, outputs.value) }))
      .filter(({ status }) => status)
      .map(({ zone, status }) => toSensor(zone.id, 'laser', status, { side: zone.side }))
  )

  function isContactTriggered(signal) {
    const contactType = SystemSettingsStore.state.Settings.InputContactTypeDefines?.[signal] ?? DEFAULT_CONTACT_TYPE
    const isOn = inputs.value.get(signal)
    return contactType === 'A' ? isOn : !isOn
  }

  const contactSensors = computed(() =>
    CONTACT_SENSORS.filter(({ signal, isForkOnly }) => inputs.value.has(signal) && (!isForkOnly || isForkAgv.value))
      .map(({ id, signal }) => toSensor(id, 'contact', isContactTriggered(signal) ? 'triggered' : 'normal'))
  )

  const driverSensors = computed(() =>
    drivers.value.map((driver) => ({
      id: driver.id,
      kind: 'driver',
      status: driver.hasError ? 'fault' : 'normal',
      tone: driver.hasError ? 'danger' : 'ok',
      label: driver.label,
      statusLabel: driver.hasError ? t('V3.driver.error_code', { code: driver.errorCode }) : t('V3.sensor_state.normal')
    }))
  )

  const sensors = computed(() => [...laserZones.value, ...contactSensors.value, ...driverSensors.value])
  const abnormalSensors = computed(() => [...laserZones.value, ...contactSensors.value].filter(({ tone }) => tone === 'warn' || tone === 'danger'))

  return { sensors, laserZones, contactSensors, driverSensors, abnormalSensors, hasIoData }
}
