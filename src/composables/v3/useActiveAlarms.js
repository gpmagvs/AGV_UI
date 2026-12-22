import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import moment from 'moment'
import { AGVStatusStore } from '@/store'

const WARNING_LEVEL = 0

/** 目前發生中的異常，嚴重者排前面 */
export function useActiveAlarms() {
  const { locale } = useI18n({ useScope: 'global' })

  const activeAlarms = computed(() =>
    Object.entries(AGVStatusStore.getters.AlarmGroup ?? {})
      .filter(([code]) => Number(code) !== 0)
      .map(([code, { Alarm: alarm }]) => ({
        code,
        isWarning: alarm.ELevel === WARNING_LEVEL,
        text: locale.value === 'zh-TW' ? alarm.CN || alarm.Description : alarm.Description || alarm.CN,
        time: moment(alarm.Time).format('HH:mm:ss')
      }))
      .sort((a, b) => Number(a.isWarning) - Number(b.isWarning))
  )

  return { activeAlarms }
}
