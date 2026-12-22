const V3_PATH = '/v3'

/** 從 /v3 進入全頁編輯器時，回到原本的 /v3 頁面；其餘情況回傳 null，由呼叫端維持原行為 */
export function getV3ReturnPath() {
  const previousPath = window.history.state?.back
  if (typeof previousPath !== 'string') return null
  return previousPath === V3_PATH || previousPath.startsWith(`${V3_PATH}/`) ? previousPath : null
}
