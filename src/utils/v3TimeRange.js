import moment from 'moment'

/** 快選區間在查詢當下才換算，停留在畫面上再次查詢仍是最新時間 */
const PRESET_START = Object.freeze({
  hour: () => moment().subtract(1, 'hour'),
  today: () => moment().startOf('day'),
  day: () => moment().subtract(1, 'day'),
  week: () => moment().subtract(7, 'days')
})

export const TIME_PRESETS = Object.freeze([...Object.keys(PRESET_START), 'custom'])

export function createTimeRange(preset = 'today') {
  return { preset, from: PRESET_START[preset]().toDate(), to: new Date() }
}

export function resolveTimeRange({ preset, from, to }) {
  return preset === 'custom' ? { from, to } : { from: PRESET_START[preset]().toDate(), to: new Date() }
}
