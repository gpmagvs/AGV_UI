import { computed } from 'vue'
import { AGVStatusStore, UIStore } from '@/store'
import { useBackendConnection } from './useBackendConnection'

/** 系統版本；尚未取得時為空字串，由畫面決定如何表示 */
export function useVersions() {
  const { hasReceivedStatus } = useBackendConnection()

  /** store 的預設版本是 1.0.0，收到車輛資料前不可顯示，避免誤認 */
  const vehicleVersion = computed(() => (hasReceivedStatus.value ? AGVStatusStore.getters.AGVStatus.APPVersion || '' : ''))
  /** 與 / 頂欄相同：優先使用 package.json 的版本，由 vite.config.js 注入 */
  const uiVersion = computed(() => import.meta.env.VITE_PACKAGE_VERSION || UIStore.getters.CurrentUIVersion || '')

  return { vehicleVersion, uiVersion }
}
