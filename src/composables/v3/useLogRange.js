import { ref } from 'vue'
import { createTimeRange, resolveTimeRange } from '@/utils/v3TimeRange'
import { toApiTime } from '@/utils/v3Format'

/** 各種紀錄共用同一個時間區間，切換頁面時不必重選 */
const range = ref(createTimeRange())

export function useLogRange() {
  /** 查詢 API 使用的起訖時間文字 */
  function resolveApiRange() {
    const { from, to } = resolveTimeRange(range.value)
    return { from: toApiTime(from), to: toApiTime(to) }
  }

  return { range, resolveApiRange }
}
