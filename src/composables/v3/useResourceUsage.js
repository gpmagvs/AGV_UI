import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { AGVStatusStore, SystemMsgStore } from '@/store'
import { RESOURCE_THRESHOLDS } from '@/constants/v3Diagnostics'
import { EMPTY_TEXT, formatMegabytes } from '@/utils/v3Format'
import { useBackendConnection } from './useBackendConnection'

const SAMPLE_INTERVAL_MS = 2000
const MAX_SAMPLES = 90

function resolveTone(value, { warn, critical }) {
  if (value >= critical) return 'danger'
  return value >= warn ? 'warn' : 'ok'
}

const readLoading = (field) => Number(AGVStatusStore.state.AGVStatus.SysLoading?.[field]) || 0

/** 第一次使用後持續取樣，之後開啟頁面即可看到最近幾分鐘的趨勢 */
const history = ref({ cpu: [], memory: [] })
let sampleTimer = null

function startSampling(isDataLive) {
  if (sampleTimer) return
  const append = (samples, value) => [...samples, value].slice(-MAX_SAMPLES)
  const sample = () => {
    if (!isDataLive()) return
    history.value = { cpu: append(history.value.cpu, readLoading('CPU')), memory: append(history.value.memory, readLoading('Memory')) }
  }
  sample()
  sampleTimer = setInterval(sample, SAMPLE_INTERVAL_MS)
}

/** 車載電腦的 CPU、記憶體、磁碟使用狀況 */
export function useResourceUsage() {
  const { t } = useI18n({ useScope: 'global' })
  const { hasReceivedStatus, isDisconnected } = useBackendConnection()
  startSampling(() => hasReceivedStatus.value && !isDisconnected.value)

  const cpu = computed(() => readLoading('CPU'))
  const memory = computed(() => readLoading('Memory'))
  /** 收到車輛資料前，0 只是預設值 */
  const resolveLoadingTone = (value, thresholds) => (hasReceivedStatus.value ? resolveTone(value, thresholds) : 'neutral')
  const disk = computed(() => {
    const { Name: name, TotalSizeOfDriver: total, Used: used, TotalAvailableSpace: available } = SystemMsgStore.state.DiskStatus ?? {}
    if (!name || !Number(total)) return null
    return { name, total, used, available, percent: Math.min(100, Math.round((used / total) * 100)) }
  })

  const resources = computed(() => [
    {
      id: 'cpu',
      label: 'CPU',
      value: hasReceivedStatus.value ? `${Math.round(cpu.value)}%` : EMPTY_TEXT,
      percent: Math.min(100, cpu.value),
      tone: resolveLoadingTone(cpu.value, RESOURCE_THRESHOLDS.cpu),
      detail: t('sys_cpu_hint')
    },
    {
      id: 'memory',
      label: t('V3.sys.memory'),
      value: hasReceivedStatus.value ? formatMegabytes(memory.value) : EMPTY_TEXT,
      percent: Math.min(100, (memory.value / RESOURCE_THRESHOLDS.memory.critical) * 100),
      tone: resolveLoadingTone(memory.value, RESOURCE_THRESHOLDS.memory),
      detail: t('V3.sys.memory_hint', { limit: formatMegabytes(RESOURCE_THRESHOLDS.memory.critical) })
    },
    {
      id: 'disk',
      label: t('sys_disk_label'),
      value: disk.value ? `${disk.value.percent}%` : EMPTY_TEXT,
      percent: disk.value?.percent ?? 0,
      tone: disk.value ? resolveTone(disk.value.percent, RESOURCE_THRESHOLDS.disk) : 'neutral',
      detail: disk.value
        ? t('V3.sys.disk_hint', { available: formatMegabytes(disk.value.available), total: formatMegabytes(disk.value.total) })
        : t('sys_disk_unknown')
    }
  ])

  return { resources, history }
}
