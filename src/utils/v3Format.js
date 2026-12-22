import moment from 'moment'

export const EMPTY_TEXT = '—'
const API_TIME_FORMAT = 'YYYY/MM/DD HH:mm:ss'

export function formatNumber(value, digits = 2) {
  if (value === null || value === undefined || value === '') return EMPTY_TEXT
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(digits) : EMPTY_TEXT
}

export function formatText(value) {
  return value === null || value === undefined || value === '' ? EMPTY_TEXT : String(value)
}

/** 後端查詢 API 使用的時間格式 */
export function toApiTime(date) {
  return moment(date).format(API_TIME_FORMAT)
}

export function formatDateTime(value) {
  const time = moment(value)
  return time.isValid() ? time.format('MM/DD HH:mm:ss') : EMPTY_TEXT
}

/** 秒數轉為「1h 05m」等簡短表示 */
export function formatDuration(seconds) {
  const total = Math.round(Number(seconds))
  if (!Number.isFinite(total)) return EMPTY_TEXT
  if (total < 60) return `${total}s`
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  if (hours) return `${hours}h ${String(minutes).padStart(2, '0')}m`
  return `${minutes}m ${String(total % 60).padStart(2, '0')}s`
}

/** 輸入單位為 MB */
export function formatMegabytes(megabytes) {
  const value = Number(megabytes)
  if (!Number.isFinite(value)) return EMPTY_TEXT
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(2)} TB`
  if (value >= 1024) return `${(value / 1024).toFixed(1)} GB`
  return `${Math.round(value)} MB`
}

const escapeCsv = (value) => {
  const text = value === null || value === undefined ? '' : String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** columns: [{ label, value: (row) => any }]；加上 BOM，Excel 才能正確顯示中文 */
export function downloadCsv(fileName, columns, rows) {
  const lines = [columns.map(({ label }) => label), ...rows.map((row) => columns.map(({ value }) => value(row)))]
  const content = `\ufeff${lines.map((line) => line.map(escapeCsv).join(',')).join('\r\n')}`
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${fileName}_${moment().format('YYYYMMDDHHmmss')}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
