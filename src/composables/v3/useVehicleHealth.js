import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBatteries } from './useBatteries'
import { useDeviceConnections } from './useDeviceConnections'
import { useDrivers } from './useDrivers'
import { useResourceUsage } from './useResourceUsage'
import { useSensors } from './useSensors'
import { useVehicleStatus } from './useVehicleStatus'

const TONE_RANK = Object.freeze({ danger: 3, warn: 2, ok: 1, info: 1, neutral: 0 })
const worstTone = (tones) => tones.reduce((worst, tone) => (TONE_RANK[tone] > TONE_RANK[worst] ? tone : worst), 'neutral')

/** 彙整各子系統的檢查結果；sectionId 為可進一步查看的頁面 */
export function useVehicleHealth() {
  const { t } = useI18n({ useScope: 'global' })
  const { vehicle, isForkAgv, localization } = useVehicleStatus()
  const { devices } = useDeviceConnections()
  const { abnormalSensors, hasIoData } = useSensors()
  const { drivers } = useDrivers()
  const { batteries } = useBatteries()
  const { resources } = useResourceUsage()

  /** 只列第一項名稱與其餘數量，細節在各頁查看 */
  const summarize = (items) => (items.length > 1 ? `${items[0].label} +${items.length - 1}` : items[0].label)
  const isAbnormal = ({ tone }) => tone === 'warn' || tone === 'danger'
  const isUnknown = ({ tone }) => tone === 'neutral'
  const noData = () => ({ tone: 'neutral', detail: t('V3.health.no_data') })

  /** 只要有一項沒有資料，就不能判定為正常 */
  function checkGroup(items, abnormalItems) {
    if (abnormalItems.length) return { tone: worstTone(abnormalItems.map(({ tone }) => tone)), detail: summarize(abnormalItems) }
    const unknownItems = items.filter(isUnknown)
    if (unknownItems.length === items.length) return noData()
    if (unknownItems.length) return { tone: 'neutral', detail: t('V3.health.item_no_data', { name: summarize(unknownItems) }) }
    return { tone: 'ok', detail: t('V3.health.normal') }
  }

  function checkMapMatching() {
    const rate = Number(vehicle.value.MapComparsionRate)
    if (!Number.isFinite(rate) || rate < 0) return noData()
    return rate === 0 ? { tone: 'danger', detail: t('V3.health.match_failed') } : { tone: 'ok', detail: String(rate) }
  }

  function checkDrivers() {
    const faults = drivers.value.filter(({ hasError }) => hasError).map((driver) => ({ ...driver, tone: 'danger' }))
    return checkGroup(drivers.value, faults)
  }

  function checkSensors() {
    if (!hasIoData.value) return noData()
    return checkGroup([true], abnormalSensors.value)
  }

  function checkBatteries() {
    const abnormal = batteries.value.filter(isAbnormal).map((battery) => ({ tone: battery.tone, label: `#${battery.id} ${battery.label}` }))
    return checkGroup(batteries.value, abnormal)
  }

  const checks = computed(() => {
    const list = [
      { id: 'connection', icon: 'bi-hdd-network', ...checkGroup(devices.value, devices.value.filter(isAbnormal)) },
      { id: 'localization', icon: 'bi-geo-alt', tone: localization.value.tone, detail: localization.value.label },
      { id: 'matching', icon: 'bi-map', ...checkMapMatching() },
      { id: 'sensors', icon: 'bi-broadcast', sectionId: 'sensors', ...checkSensors() },
      { id: 'drivers', icon: 'bi-gear-wide-connected', ...checkDrivers() },
      { id: 'battery', icon: 'bi-battery-half', sectionId: 'battery', ...checkBatteries() },
      { id: 'computer', icon: 'bi-cpu', sectionId: 'system', ...checkGroup(resources.value, resources.value.filter(isAbnormal)) }
    ]
    if (isForkAgv.value) {
      const isAboveSafety = !!vehicle.value.IsForkHeightAboveSafty
      list.push({
        id: 'fork',
        icon: 'bi-arrow-down-up',
        sectionId: 'fork',
        tone: isAboveSafety ? 'danger' : 'ok',
        detail: t(isAboveSafety ? 'V3.health.fork_above' : 'V3.health.fork_safe')
      })
    }
    return list.map((check) => ({ ...check, label: t(`V3.health.check_${check.id}`) }))
  })

  const issueCount = computed(() => checks.value.filter(isAbnormal).length)
  const unknownCount = computed(() => checks.value.filter(isUnknown).length)
  const overallTone = computed(() => worstTone(checks.value.map(({ tone }) => tone)))

  return { checks, issueCount, unknownCount, overallTone }
}
