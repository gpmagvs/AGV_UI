import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { UIStore } from '@/store'
import { useBackendConnection } from './useBackendConnection'

/** 車載系統回報的連線狀態代碼（ConnectionStateVM.CONNECTION） */
const STATE_VIEW = Object.freeze({
  0: { tone: 'ok', icon: 'bi-check-circle-fill', labelKey: 'V3.device.connected' },
  1: { tone: 'danger', icon: 'bi-x-octagon-fill', labelKey: 'V3.device.disconnected' },
  2: { tone: 'warn', icon: 'bi-arrow-repeat', labelKey: 'V3.device.connecting' }
})
const UNKNOWN_VIEW = Object.freeze({ tone: 'neutral', icon: 'bi-question-circle', labelKey: 'V3.device.unknown' })

const DEVICES = Object.freeze([
  { id: 'agvs', field: 'VMS', shortKey: 'V3.device.agvs_short', nameKey: 'ConnectionStates.AGVS' },
  { id: 'control', field: 'RosbridgeServer', shortKey: 'V3.device.control_short', nameKey: 'ConnectionStates.AGVControlSys' },
  { id: 'io', field: 'WAGO', shortKey: 'V3.device.io_short', nameKey: 'ConnectionStates.IOModule' }
])

/** 車載系統與派車、車控、IO 模組的連線狀態 */
export function useDeviceConnections() {
  const { t } = useI18n({ useScope: 'global' })
  const { isDisconnected } = useBackendConnection()

  const devices = computed(() =>
    DEVICES.map(({ id, field, shortKey, nameKey }) => {
      // 與車載系統斷線時，最後一次的狀態已不可信
      const view = isDisconnected.value ? UNKNOWN_VIEW : STATE_VIEW[UIStore.getters.ConnectionState?.[field]] ?? UNKNOWN_VIEW
      return { id, tone: view.tone, icon: view.icon, label: t(shortKey), description: `${t(nameKey)}: ${t(view.labelKey)}` }
    })
  )

  return { devices }
}
