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

/** 車載約每 250 ms 推一次狀態；超過此時間沒收到，畫面上的資料已不是現況 */
const STATUS_STALE_MS = 5000
let lastAliveAt = 0

function startListening() {
  if (isListening) return
  isListening = true

  // 由 AGVDataFetchWorker 發出，值與 CONNECTION 相同
  bus.on('hub-state', (state) => {
    connectionState.value = state
    if (state === CONNECTION.CONNECTED) lastAliveAt = Date.now()
  })

  effectScope(true).run(() => {
    watch(
      () => AGVStatusStore.state.AGVStatus,
      () => {
        connectionState.value = CONNECTION.CONNECTED
        hasReceivedStatus.value = true
        lastAliveAt = Date.now()
      }
    )
  })

  // 網路卡住時連線可能還沒關閉，SignalR 最長要 30 秒才發現；資料過期就不可再顯示為已連線
  setInterval(() => {
    if (connectionState.value !== CONNECTION.CONNECTED || !hasReceivedStatus.value) return
    if (Date.now() - lastAliveAt > STATUS_STALE_MS) connectionState.value = CONNECTION.CONNECTING
  }, 1000)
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
