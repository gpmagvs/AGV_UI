import { computed, nextTick, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import bus from '@/event-bus.js'
import { AGVStatusStore, UIStore, UserStore } from '@/store'
import { ROS_STORE } from '@/store/ros_store'
import {
  MAIN_TAB,
  MAIN_TAB_STORAGE_KEY,
  OPERATOR_TAB,
  OPERATOR_TAB_STORAGE_KEY,
  loadStoredTabId
} from '@/constants/tabPages'
import {
  V3_ROUTE,
  findSectionById,
  findSectionByLegacyTab,
  isEngineerSection,
  resolveLegacyTab,
  toSectionRoute
} from '@/constants/v3Pages'
import { canUseEngineerView } from './useEngineerAccess'

const FORK_SECTION_ID = 'fork'
const OPEN_FORK_TEACH_EVENT = 'open-fork-teach-table'

function restoreStorage(key, value) {
  if (value === null) localStorage.removeItem(key)
  else localStorage.setItem(key, value)
}

/** 寫入 UIStore 供既有元件判斷，但不改變 / 首頁記住的分頁 */
function setLegacyTabWithoutPersist({ main, operator }) {
  const storedMain = localStorage.getItem(MAIN_TAB_STORAGE_KEY)
  const storedOperator = localStorage.getItem(OPERATOR_TAB_STORAGE_KEY)
  UIStore.dispatch('navigateTabPage', { main, operator })
  restoreStorage(MAIN_TAB_STORAGE_KEY, storedMain)
  restoreStorage(OPERATOR_TAB_STORAGE_KEY, storedOperator)
}

function canOpenSection(section) {
  return !isEngineerSection(section) || canUseEngineerView()
}

/** 鍵盤控車只在移動控制頁，且符合手動控車條件（與畫面方向鍵相同）時啟用，其餘一律停止 */
function syncKeyboardControl({ main, operator }) {
  const isMoveControl = main === MAIN_TAB.OPERATION && operator === OPERATOR_TAB.MOVE_CONTROL
  const isEnabled = isMoveControl && UserStore.getters.Operationable
  ROS_STORE.dispatch('keyboard_move_enable', isEnabled)
  if (!isEnabled) ROS_STORE.dispatch('force_stop')
}

function publishVehicleEvents() {
  const vehicle = AGVStatusStore.getters.AGVStatus
  bus.emit('/vms_data', vehicle)
  bus.emit('/mileage', vehicle.Mileage)
  bus.emit('/zaxis_driver_state', vehicle.ZAxisDriverState)
  bus.emit('/z_axis_position', vehicle.ZAxisDriverState?.position)
}

/**
 * 讓 /v3 能直接重用既有元件，只在 V3Shell 呼叫一次：
 * 1. 補上原本由 HomeView 發出的車輛資料事件
 * 2. 同步舊分頁 id 與鍵盤控車狀態
 * 3. 既有元件以 navigateTabPage 跳頁時，導向對應的功能頁
 */
export function useLegacyBridge() {
  const route = useRoute()
  const router = useRouter()

  const isActive = computed(() => route.matched.some(({ name }) => name === V3_ROUTE.ROOT))
  const expectedTab = computed(() => resolveLegacyTab(route))

  watch(
    [isActive, () => route.fullPath],
    async ([active], [wasActive] = []) => {
      if (active) {
        setLegacyTabWithoutPersist(expectedTab.value)
        syncKeyboardControl(expectedTab.value)
        await nextTick()
        publishVehicleEvents()
        return
      }
      if (!wasActive) return
      syncKeyboardControl({})
      UIStore.dispatch('navigateTabPage', {
        main: loadStoredTabId(MAIN_TAB_STORAGE_KEY, MAIN_TAB.STATUS),
        operator: loadStoredTabId(OPERATOR_TAB_STORAGE_KEY, OPERATOR_TAB.MOVE_CONTROL)
      })
    },
    { immediate: true }
  )

  // 停在移動控制頁時登入、登出或切換模式，鍵盤控車需跟著變更
  watch(
    () => UserStore.getters.Operationable,
    () => { if (isActive.value) syncKeyboardControl(expectedTab.value) }
  )

  watch(
    () => AGVStatusStore.state.AGVStatus,
    () => { if (isActive.value) publishVehicleEvents() }
  )

  watch(
    () => [UIStore.getters.mainTabId, UIStore.getters.operatorTabId],
    ([main, operator]) => {
      if (!isActive.value) return
      const expected = expectedTab.value
      if (main === expected.main && (!expected.operator || operator === expected.operator)) return

      const section = findSectionByLegacyTab(main, operator)
      if (section && canOpenSection(section)) router.push(toSectionRoute(section))
      else setLegacyTabWithoutPersist(expected)
    }
  )

  /** 牙叉頁尚未開啟時事件會被錯過，切到牙叉頁後補發一次 */
  async function handleOpenForkTeach() {
    if (!isActive.value || route.params.section === FORK_SECTION_ID) return
    await router.push(toSectionRoute(findSectionById(FORK_SECTION_ID)))
    await nextTick()
    if (route.params.section === FORK_SECTION_ID) bus.emit(OPEN_FORK_TEACH_EVENT)
  }

  onMounted(() => bus.on(OPEN_FORK_TEACH_EVENT, handleOpenForkTeach))
  onBeforeUnmount(() => bus.off(OPEN_FORK_TEACH_EVENT, handleOpenForkTeach))
}
