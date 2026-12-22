import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { BatteryLockCtrl } from '@/api/VMSAPI'
import { AGVStatusStore, DIOStore, SystemSettingsStore } from '@/store'

/** 此版本的巡檢車以 IO 判斷電池位置，其餘由車輛狀態提供 */
const IO_POSITION_VERSION = 2
const IO_POSITION = Object.freeze({ installed: 'installed', installing: 'docking', removed: 'absent' })
const POSITION_TONE = Object.freeze({ installed: 'ok', docking: 'warn', absent: 'neutral' })

function resolvePosition(number, battery) {
  if (!battery) return 'absent'
  if (Number(SystemSettingsStore.getters.Settings.Version) === IO_POSITION_VERSION) {
    return IO_POSITION[DIOStore.getters.DemoMiniAGVBatteryStatus[`battery${number}`]] ?? 'absent'
  }
  const { IsExistSensor1ON: exists, IsDockingSensor1ON: isDocked } = battery.SensorInfo ?? {}
  if (!exists) return 'absent'
  return isDocked ? 'installed' : 'docking'
}

/** 巡檢車的電池位置與鎖定控制 */
export function useBatteryLocks() {
  const { t } = useI18n({ useScope: 'global' })
  const busyNumber = ref(0)

  const slots = computed(() =>
    [1, 2].map((number) => {
      const battery = AGVStatusStore.getters[`Battery${number}Status`]
      const position = resolvePosition(number, battery)
      const { IsLockSensorON: isLocked, IsUnlockSensorON: isUnlocked } = battery?.SensorInfo ?? {}
      const lockState = isLocked ? 'locked' : isUnlocked ? 'unlocked' : 'lock_unknown'
      return {
        number,
        level: battery?.BatteryLevel ?? 0,
        hasBattery: !!battery,
        tone: POSITION_TONE[position],
        positionLabel: t(`V3.battery.${position}`),
        lockLabel: t(`V3.battery.${lockState}`),
        // 鎖定狀態不明時兩者皆可操作，與 / 相同
        canLock: isUnlocked || !isLocked,
        canUnlock: isLocked || !isUnlocked
      }
    })
  )

  async function setLocked(number, isLocked) {
    busyNumber.value = number
    try {
      await BatteryLockCtrl(number, isLocked)
    } catch {
      // axios 攔截器已顯示錯誤
    } finally {
      busyNumber.value = 0
    }
  }

  return { slots, busyNumber, setLocked }
}
