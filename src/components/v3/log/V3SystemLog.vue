<template>
  <V3LogToolbar :loading="isLoading" @query="query(1)" />
  <template v-if="hasData">
    <V3DataTable class="v3-system-log__table" :columns="columns" :rows="data.rows" :row-tone="resolveRowTone" :loading="isLoading">
      <template #level="{ row }">
        <V3StatusBadge :tone="LEVEL_TONE[row.Level] ?? 'neutral'">{{ row.Level }}</V3StatusBadge>
      </template>
      <template #message="{ row }">
        <small v-if="row.Class" class="v3-system-log__source">{{ row.Class }}</small>
        <span class="v3-system-log__message">{{ row.Message }}</span>
      </template>
      <template #copy="{ row }">
        <V3Button class="v3-system-log__copy" variant="quiet" icon="bi-clipboard" :aria-label="$t('V3.common.copy')" @click="copyRow(row)" />
      </template>
    </V3DataTable>
    <V3Pagination :page="data.page" :page-size="PAGE_SIZE" :total="data.total" :disabled="isLoading" @update:page="query" />
  </template>
  <V3EmptyState v-else :state="emptyState" :loading="isLoading" />
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import moment from 'moment'
import { ElMessage } from 'element-plus'
import { CopyText } from '@/Tools.js'
import { LogAPI } from '@/api/VMSAPI'
import V3Button from '@/components/v3/base/V3Button.vue'
import V3DataTable from '@/components/v3/base/V3DataTable.vue'
import V3EmptyState from '@/components/v3/base/V3EmptyState.vue'
import V3Pagination from '@/components/v3/base/V3Pagination.vue'
import V3StatusBadge from '@/components/v3/base/V3StatusBadge.vue'
import V3LogToolbar from './V3LogToolbar.vue'
import { useLogRange } from '@/composables/v3/useLogRange'
import { useQuery } from '@/composables/v3/useQuery'
import { toApiTime } from '@/utils/v3Format'
import { resolveTimeRange } from '@/utils/v3TimeRange'

const PAGE_SIZE = 50
const LEVEL_TONE = Object.freeze({ Information: 'info', Warning: 'warn', Error: 'danger', Critical: 'danger' })

const { t } = useI18n({ useScope: 'global' })
const { range } = useLogRange()

/** 翻頁時沿用同一個區間，否則快選區間會隨時間移動，造成頁次錯位 */
let queriedRange = null

/** 後端以每小時一個檔案儲存，整點需落在區間內才查得到，因此起始時間對齊整點 */
function resolveLogRange() {
  const { from, to } = resolveTimeRange(range.value)
  return { FromTimeStr: toApiTime(moment(from).startOf('hour')), ToTimeStr: toApiTime(to) }
}

async function fetchLog(page) {
  if (page === 1) queriedRange = resolveLogRange()
  const response = await LogAPI.Query({ ...queriedRange, Page: page, NumberPerPage: PAGE_SIZE, SpeficStrings: [] })
  return { page, total: response.TotalCount, rows: response.LogMessageList ?? [] }
}

const { data, isLoading, hasData, emptyState, run: query } = useQuery(fetchLog, { isEmpty: ({ rows }) => !rows.length })

/** 後端格式為 yyyy/MM/dd HH:mm:ss.ffff；省略年份與過細的位數，複製時仍為完整時間 */
const toShortTime = (text) => text.slice(5, 23)

const columns = computed(() => [
  { id: 'time', label: t('V3.log.time'), value: (row) => toShortTime(row.Time), isNowrap: true },
  { id: 'level', label: t('V3.log.level'), value: (row) => row.Level, isNowrap: true },
  { id: 'message', label: t('V3.log.message'), value: (row) => row.Message, width: '100%' },
  { id: 'copy', label: '', value: () => '' }
])

function resolveRowTone({ Level: level }) {
  const tone = LEVEL_TONE[level]
  return tone === 'danger' || tone === 'warn' ? tone : ''
}

function copyRow({ Time: time, Level: level, Class: source, Message: message }) {
  CopyText(`${time} [${level}] ${source ?? ''} ${message}`)
  ElMessage.success(t('V3.common.copied'))
}

onMounted(() => query(1))
</script>

<style lang="scss" scoped>
.v3-system-log__table {
  flex: 1 1 auto;
}

.v3-system-log__source {
  display: block;
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
}

.v3-system-log__message {
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.v3-system-log__copy {
  min-height: 32px;
  padding: 0;
}
</style>
