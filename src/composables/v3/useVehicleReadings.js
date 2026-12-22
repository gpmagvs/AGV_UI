import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { AGVStatusStore } from '@/store'
import { ROS_STORE } from '@/store/ros_store'
import { EMPTY_TEXT, formatNumber, formatText } from '@/utils/v3Format'
import { useVehicleStatus } from './useVehicleStatus'

/** 車輛定位與行走相關讀值，已換算為畫面顯示的文字 */
export function useVehicleReadings() {
  const { t } = useI18n({ useScope: 'global' })
  const { vehicle, isForkAgv, isInspectionAgv, isUniversalAgv } = useVehicleStatus()

  const coordinates = computed(() => {
    const { x, y } = vehicle.value.Pose?.position ?? {}
    return [
      { id: 'x', label: 'X', value: formatNumber(x, 3), unit: 'm' },
      { id: 'y', label: 'Y', value: formatNumber(y, 3), unit: 'm' },
      { id: 'theta', label: t('V3.vehicle.theta'), value: formatNumber(vehicle.value.Angle, 1), unit: '°' },
      { id: 'match', label: t('V3.vehicle.map_matching'), value: resolveMapMatching(vehicle.value.MapComparsionRate) }
    ]
  })

  /** 車載預設為 -1，代表尚未取得 */
  function resolveMapMatching(rate) {
    return Number(rate) >= 0 ? formatText(rate) : EMPTY_TEXT
  }

  /** Tag 讀取頭的結果；通用底車沒有讀取頭，巡檢車只回報編號 */
  const tag = computed(() => {
    if (isUniversalAgv.value) return null
    if (isInspectionAgv.value) return { id: formatText(vehicle.value.Last_Visited_Tag), offsets: [] }
    const { tagID, xValue, yValue, theta } = vehicle.value.BCR_State_MoveBase ?? {}
    return {
      id: tagID ? String(tagID) : EMPTY_TEXT,
      offsets: [
        { id: 'tag-x', label: t('V3.vehicle.tag_x'), value: formatNumber(xValue, 1), unit: 'mm' },
        { id: 'tag-y', label: t('V3.vehicle.tag_y'), value: formatNumber(yValue, 1), unit: 'mm' },
        { id: 'tag-theta', label: t('V3.vehicle.tag_theta'), value: formatNumber(theta, 1), unit: '°' }
      ]
    }
  })

  const speedCommand = computed(() => formatText(AGVStatusStore.state.CurrentRobotSpeedCommand))
  const mileage = computed(() => formatNumber(vehicle.value.Mileage))
  const forkHeight = computed(() => {
    if (!isForkAgv.value) return null
    return {
      value: formatNumber(vehicle.value.ZAxisDriverState?.position),
      isAboveSafety: !!vehicle.value.IsForkHeightAboveSafty
    }
  })

  return { coordinates, tag, speedCommand, mileage, forkHeight }
}

/** 車控回報的模組原始資料，攤平成「欄位路徑：值」並依模組分組 */
export function useModuleData() {
  function flatten(value, path, rows) {
    if (value !== null && typeof value === 'object') {
      Object.entries(value).forEach(([key, child]) => flatten(child, path ? `${path}.${key}` : key, rows))
    } else {
      rows.push({ path, value: formatText(value) })
    }
    return rows
  }

  const moduleGroups = computed(() =>
    Object.entries(ROS_STORE.getters.Module_Information ?? {})
      .map(([name, content]) => ({ name, rows: flatten(content, '', []).map((row) => ({ ...row, path: row.path || name })) }))
      .filter(({ rows }) => rows.length)
      .sort((a, b) => a.name.localeCompare(b.name))
  )

  return { moduleGroups }
}
