import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import bus from '@/event-bus.js'

const LOCALE_ZH = 'zh-TW'
const LOCALE_EN = 'en-US'

export function useLanguage() {
  const { locale } = useI18n({ useScope: 'global' })

  /** 按鈕顯示切換後的語言 */
  const nextLanguageLabel = computed(() => (locale.value === LOCALE_ZH ? 'EN' : '中文'))

  /** 既有元件以事件取得語系，需另外通知 */
  function publishLanguage() {
    bus.emit('/lang_changed', locale.value)
  }

  function toggleLanguage() {
    locale.value = locale.value === LOCALE_ZH ? LOCALE_EN : LOCALE_ZH
    publishLanguage()
  }

  return { nextLanguageLabel, toggleLanguage, publishLanguage }
}
