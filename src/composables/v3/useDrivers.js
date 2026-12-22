import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ROS_STORE } from '@/store/ros_store'
import { formatNumber, formatText } from '@/utils/v3Format'
import { useVehicleStatus } from './useVehicleStatus'

/** 兩輪車種的驅動器順序固定為左、右 */
const TWO_WHEEL_LABELS = Object.freeze(['V3.driver.left', 'V3.driver.right'])
const FOUR_WHEEL_LABELS = Object.freeze(['V3.driver.front_left', 'V3.driver.front_right', 'V3.driver.rear_left', 'V3.driver.rear_right'])

/** 走行與升降驅動器狀態；尚未收到車控資料時為空陣列 */
export function useDrivers() {
  const { t } = useI18n({ useScope: 'global' })
  const { isForkAgv } = useVehicleStatus()

  function resolveWheelLabel(index, count, name) {
    if (count === 2) return t(TWO_WHEEL_LABELS[index])
    if (count === 4) return t(FOUR_WHEEL_LABELS[index])
    return name || t('V3.driver.wheel', { number: index + 1 })
  }

  const toDriver = (id, label, state) => ({
    id,
    label,
    stateCode: formatText(state.state),
    errorCode: Number(state.errorCode) || 0,
    hasError: Number(state.errorCode) > 0,
    // 車控回報的電壓單位為 0.01V
    voltage: formatNumber(Number(state.voltage) / 100, 1),
    current: formatText(state.outCurrent),
    speed: formatNumber(state.speed),
    position: formatNumber(state.position)
  })

  const drivers = computed(() => {
    const { Wheel_Driver: wheelDriver, Action_Driver: actionDriver } = ROS_STORE.getters.Module_Information ?? {}
    const wheels = (wheelDriver?.driversState ?? []).filter(Boolean)
    const list = wheels.map((state, index) => toDriver(`wheel-${index}`, resolveWheelLabel(index, wheels.length, state.name), state))
    if (isForkAgv.value && actionDriver) list.push(toDriver('vertical', t('V3.driver.vertical'), actionDriver))
    return list
  })

  return { drivers }
}
