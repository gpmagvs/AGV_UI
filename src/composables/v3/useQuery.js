import { computed, ref, shallowRef } from 'vue'

/** 查詢流程共用：載入中、失敗、無資料三種狀態，且只採用最後一次的結果 */
export function useQuery(fetcher, { isEmpty = (data) => !data?.length } = {}) {
  const data = shallowRef(null)
  const isLoading = ref(false)
  const hasFailed = ref(false)
  let latestToken = 0

  async function run(...args) {
    const token = ++latestToken
    isLoading.value = true
    hasFailed.value = false
    try {
      const result = await fetcher(...args)
      if (token === latestToken) data.value = result
    } catch (error) {
      console.error('[v3] 查詢失敗', error)
      if (token === latestToken) {
        data.value = null
        hasFailed.value = true
      }
    } finally {
      if (token === latestToken) isLoading.value = false
    }
  }

  const hasData = computed(() => data.value !== null && !isEmpty(data.value))
  /** 對應 V3EmptyState 的狀態 */
  const emptyState = computed(() => {
    if (hasFailed.value) return 'failed'
    return data.value === null ? 'initial' : 'empty'
  })

  return { data, isLoading, hasData, emptyState, run }
}
