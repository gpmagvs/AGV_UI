import { computed, ref, watch } from 'vue'

/** 一次取回全部資料的查詢，於前端分頁；資料更新後回到第一頁 */
export function useClientPaging(getRows, pageSize = 50) {
  const page = ref(1)
  const total = computed(() => getRows()?.length ?? 0)
  const pageRows = computed(() => (getRows() ?? []).slice((page.value - 1) * pageSize, page.value * pageSize))
  watch(getRows, () => { page.value = 1 })
  return { page, pageSize, total, pageRows }
}
