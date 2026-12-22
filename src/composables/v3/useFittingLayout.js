import { onBeforeUnmount, onMounted } from 'vue'

/**
 * 依實際內容寬度挑選版面，由寬鬆到緊湊逐一嘗試，採用第一個放得下的。
 * 結果寫在容器的 data-layout，內容（語系、角色、數量）或寬度改變時重新判斷。
 * @param {import('vue').Ref<HTMLElement>} containerRef
 * @param {{ layouts: string[], isFitting: () => boolean }} options 最後一個版面不檢查，作為保底
 */
export function useFittingLayout(containerRef, { layouts, isFitting }) {
  const fallbackLayout = layouts[layouts.length - 1]
  let resizeObserver
  let contentObserver
  let measuredWidth = 0

  /** 同步嘗試並量測，畫面更新前就已定案，不會閃動 */
  function updateLayout() {
    const container = containerRef.value
    if (!container) return
    for (const layout of layouts) {
      container.dataset.layout = layout
      if (layout === fallbackLayout || isFitting()) return
    }
  }

  onMounted(() => {
    updateLayout()
    resizeObserver = new ResizeObserver(([entry]) => {
      // 換列只會改變高度，不需重新判斷
      if (entry.contentRect.width === measuredWidth) return
      measuredWidth = entry.contentRect.width
      updateLayout()
    })
    resizeObserver.observe(containerRef.value)
    contentObserver = new MutationObserver(updateLayout)
    contentObserver.observe(containerRef.value, { childList: true, characterData: true, subtree: true })
    // 字型載入後文字寬度會改變
    document.fonts?.ready.then(updateLayout)
  })

  onBeforeUnmount(() => {
    resizeObserver?.disconnect()
    contentObserver?.disconnect()
  })
}
