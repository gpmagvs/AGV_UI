import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { BatteryAPI } from '@/api/VMSAPI'
import bus from '@/event-bus.js'
import { useVehicleStatus } from './useVehicleStatus'

const CHANGED_EVENT = 'ReChargeCircuitChanged'

/** 充電迴路開關。狀態不在車輛資料中，開啟頁面時讀取一次，之後以車載通知更新 */
export function useChargeCircuit() {
  const { isUniversalAgv } = useVehicleStatus()
  /** 通用底車沒有充電迴路硬體 */
  const hasCircuit = computed(() => !isUniversalAgv.value)
  /** null 代表尚未取得 */
  const isOpened = ref(null)
  const isSwitching = ref(false)

  function handleChanged(value) {
    isOpened.value = !!value
  }

  /** 失敗時 axios 攔截器已顯示錯誤 */
  async function refresh() {
    try {
      handleChanged(await BatteryAPI.GetChargeCicuitState())
    } catch {
      isOpened.value = null
    }
  }

  async function setOpened(value) {
    isSwitching.value = true
    try {
      await BatteryAPI.ChargeCicuitSwitch(value)
      await refresh()
    } catch {
      // 攔截器已顯示錯誤，畫面維持原狀態
    } finally {
      isSwitching.value = false
    }
  }

  onMounted(() => {
    bus.on(CHANGED_EVENT, handleChanged)
    if (hasCircuit.value) refresh()
  })
  onBeforeUnmount(() => bus.off(CHANGED_EVENT, handleChanged))

  return { hasCircuit, isOpened, isSwitching, setOpened }
}
