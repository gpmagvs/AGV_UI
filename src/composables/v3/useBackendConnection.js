import { computed, effectScope, readonly, ref, watch } from 'vue'
import bus from '@/event-bus.js'
import { AGVStatusStore } from '@/store'

export const CONNECTION = Object.freeze({
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected'
})

/** 連線狀態全域共用一份，事件只註冊一次，不隨元件卸載停止 */
const connectionState = ref(CONNECTION.CONNECTING)
/** 尚未收到前，store 內只有預設值，不可當成車輛現況顯示 */
const hasReceivedStatus = ref(false)
let isListening = false

function startListening() {
  if (isListening) return
  isListening = true

  bus.on('hub-connected', () => { connectionState.value = CONNECTION.CONNECTED })
  bus.on('hub-reconnecting', () => { connectionState.value = CONNECTION.CONNECTING })
  bus.on('ws_disconnect', () => { connectionState.value = CONNECTION.DISCONNECTED })

  // 自動重連成功時沒有事件，以收到新的車輛狀態判定已恢復
  effectScope(true).run(() => {
    watch(
      () => AGVStatusStore.state.AGVStatus,
      () => {
        connectionState.value = CONNECTION.CONNECTED
        hasReceivedStatus.value = true
      }
    )
  })
}

export function useBackendConnection() {
  startListening()
  return {
    connectionState: readonly(connectionState),
    hasReceivedStatus: readonly(hasReceivedStatus),
    isConnected: computed(() => connectionState.value === CONNECTION.CONNECTED),
    isDisconnected: computed(() => connectionState.value === CONNECTION.DISCONNECTED)
  }
}
