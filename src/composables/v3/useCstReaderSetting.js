import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { SystemAPI } from '@/api/VMSAPI'
import { SystemSettingsStore } from '@/store'
import { useDialog } from './useDialog'

/** 貨物 ID 讀取開關；儲存前先取得最新系統參數，避免覆蓋他處的修改 */
export function useCstReaderSetting() {
  const { t } = useI18n({ useScope: 'global' })
  const { showError } = useDialog()
  const isSaving = ref(false)

  const isReaderEnabled = computed(() => !!SystemSettingsStore.state.Settings.CST_READER_TRIGGER)
  const isVisibleForOperator = computed(() => !!SystemSettingsStore.state.Settings.UI?.CstReaderSwitchDisplayWhenNotLogin)

  async function setReaderEnabled(isEnabled) {
    if (isSaving.value) return
    isSaving.value = true
    try {
      await SystemSettingsStore.dispatch('downloadSettings')
      if (!SystemSettingsStore.state.IsSettingsLoaded) throw new Error(t('V3.cst.settings_unavailable'))

      const nextSettings = { ...SystemSettingsStore.state.Settings, CST_READER_TRIGGER: isEnabled }
      const result = await SystemAPI.SaveSettings(nextSettings)
      if (!result.confirm) throw new Error(result.errorMsg || result.message)

      SystemSettingsStore.commit('setSettings', nextSettings)
      ElMessage.success(isEnabled ? t('V3.cst.reader_on') : t('V3.cst.reader_off'))
    } catch (error) {
      showError(t('V3.cst.save_failed'), error.message)
    } finally {
      isSaving.value = false
    }
  }

  return { isReaderEnabled, isVisibleForOperator, isSaving, setReaderEnabled }
}
