import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBackendConnection } from './useBackendConnection'
import { useVehicleStatus } from './useVehicleStatus'

const MOVING_STATES = ['RUN', 'WORKING']
const INITIALIZING_STATES = ['INITIALIZE', 'INITIALIZING']

/** 車輛狀態的顯示內容，主畫面與操作區共用 */
export function useStatusView() {
  const { t } = useI18n({ useScope: 'global' })
  const { isConnected, isDisconnected, hasReceivedStatus } = useBackendConnection()
  const { stateCode, stateTone, stateLabel, currentPoint, targetPoint, batteries } = useVehicleStatus()

  /** 依狀態挑一項當下最有用的資訊；沒有時為空字串 */
  const detail = computed(() => {
    if (INITIALIZING_STATES.includes(stateCode.value)) return ''
    if (stateCode.value === 'CHARGING') return batteries.value.map(({ level }) => `${level}%`).join(' / ')
    if (MOVING_STATES.includes(stateCode.value) && targetPoint.value) return `→ ${targetPoint.value}`
    return currentPoint.value
  })

  /** 未連線時不顯示最後一次的狀態，避免誤認為現況 */
  const statusView = computed(() => {
    if (isDisconnected.value) return { tone: 'danger', label: t('V3.connection.disconnected'), code: '', detail: '' }
    if (!isConnected.value || !hasReceivedStatus.value) return { tone: 'neutral', label: t('V3.connection.connecting'), code: '', detail: '' }
    return { tone: stateTone.value, label: stateLabel.value, code: stateCode.value, detail: detail.value }
  })

  return { statusView }
}
