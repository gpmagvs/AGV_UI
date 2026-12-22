import { onBeforeUnmount } from 'vue'

/**
 * 長按成立時手指還按著，放開後的 click 會落在當下同位置的元素上（畫面可能已改變），需攔下。
 * 沒有產生 click 時，於下一次按壓前解除。
 */
function swallowReleaseClick() {
  function stop() {
    window.removeEventListener('click', swallow, true)
    window.removeEventListener('pointerdown', stop, true)
  }
  function swallow(event) {
    // detail 為 0 代表由鍵盤觸發，不是放開手指造成
    if (event.detail === 0) return
    event.stopPropagation()
    event.preventDefault()
    stop()
  }
  window.addEventListener('click', swallow, true)
  window.addEventListener('pointerdown', stop, true)
}

/** 同一個按鈕區分短按與長按 */
export function useLongPress({ onPress, onLongPress, durationMs }) {
  let timer = null

  function cancel() {
    clearTimeout(timer)
    timer = null
  }

  function start(event) {
    cancel()
    if (event.button !== 0 || !event.isPrimary) return
    timer = setTimeout(() => {
      swallowReleaseClick()
      onLongPress()
    }, durationMs)
  }

  function click() {
    cancel()
    onPress()
  }

  onBeforeUnmount(cancel)

  return {
    pointerdown: start,
    pointerup: cancel,
    pointerleave: cancel,
    pointercancel: cancel,
    // 觸控長按會跳出瀏覽器選單並中斷按壓
    contextmenu: (event) => event.preventDefault(),
    click
  }
}
