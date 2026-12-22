import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import moment from 'moment'
import bus from '@/event-bus.js'
import { StopCSTReader, TriggerCSTReaderWithCargoType } from '@/api/VMSAPI'
import { SystemSettingsStore } from '@/store'

/** 貨物類型代碼，與車載系統一致 */
const CARGO_TYPES = Object.freeze([
  { id: 'tray', code: 200, settingKey: 'HasTrayCstReader' },
  { id: 'rack', code: 201, settingKey: 'HasRackCstReader' }
])
/** API 失敗時以文字回傳，不會拋出例外 */
const READ_FAILURES = ['NETWORK ERROR', 'ERROR']
const REMOVED_EVENT = 'remove_cst'
const MAX_RECORDS = 20

/** 手動觸發貨物 ID 讀取，並保留本次開啟期間的讀取紀錄 */
export function useCargoReader() {
  const readingType = ref('')
  const result = ref(null)
  const records = ref([])
  /** 停止後，先前送出的讀取結果不再採用 */
  let latestToken = 0

  const cargoTypes = computed(() => CARGO_TYPES.filter(({ settingKey }) => SystemSettingsStore.getters.Settings[settingKey]))

  async function read({ id, code }) {
    const token = ++latestToken
    readingType.value = id
    const startedAt = Date.now()
    const barcode = await TriggerCSTReaderWithCargoType(code)
    if (token !== latestToken) return
    const isSuccess = !!barcode && !READ_FAILURES.includes(String(barcode).toUpperCase())
    result.value = {
      sequence: token,
      type: id,
      time: moment().format('HH:mm:ss'),
      seconds: ((Date.now() - startedAt) / 1000).toFixed(1),
      barcode: isSuccess ? barcode : '',
      isSuccess
    }
    records.value = [result.value, ...records.value].slice(0, MAX_RECORDS)
    readingType.value = ''
  }

  async function stop() {
    latestToken += 1
    readingType.value = ''
    await StopCSTReader()
  }

  function clearResult() {
    result.value = null
  }

  onMounted(() => bus.on(REMOVED_EVENT, clearResult))
  onBeforeUnmount(() => bus.off(REMOVED_EVENT, clearResult))

  return { cargoTypes, readingType, result, records, read, stop }
}
