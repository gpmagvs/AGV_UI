import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import _ from 'lodash'
import { SystemAPI } from '@/api/VMSAPI'
import { SystemSettingsStore } from '@/store'
import { PARAMETER_CHECKS } from '@/constants/v3Diagnostics'
import { useDialog } from './useDialog'

/** 檢查安全相關參數是否與建議值相同，並可直接修改 */
export function useParameterChecks() {
  const { t } = useI18n({ useScope: 'global' })
  const { showError } = useDialog()

  const isLoading = ref(false)
  const hasLoaded = ref(false)
  const savingKey = ref('')

  const items = computed(() =>
    PARAMETER_CHECKS.map(({ key, id, expected }) => {
      const value = _.get(SystemSettingsStore.state.Settings, key)
      return {
        key,
        label: t(`V3.param.${id}`),
        description: t(`V3.param.${id}_hint`),
        expected,
        isSupported: typeof value === 'boolean',
        value: !!value,
        isMatched: value === expected
      }
    })
  )
  const mismatchCount = computed(() => items.value.filter(({ isSupported, isMatched }) => isSupported && !isMatched).length)

  /** 修改前先取得車上最新參數，避免以舊資料覆蓋其他人的設定 */
  async function fetchSettings() {
    const settings = await SystemAPI.GetSettings()
    if (!settings) throw new Error(t('V3.cst.settings_unavailable'))
    SystemSettingsStore.commit('setSettings', settings)
    return settings
  }

  async function reload() {
    isLoading.value = true
    try {
      await fetchSettings()
      hasLoaded.value = true
    } catch {
      hasLoaded.value = false
    } finally {
      isLoading.value = false
    }
  }

  async function setValue(key, value) {
    if (savingKey.value) return
    savingKey.value = key
    try {
      const nextSettings = _.set(_.cloneDeep(await fetchSettings()), key, value)
      const result = await SystemAPI.SaveSettings(nextSettings)
      if (!result?.confirm) throw new Error(result?.errorMsg || result?.message)
      SystemSettingsStore.commit('setSettings', nextSettings)
      ElMessage.success(t('V3.param.saved'))
    } catch (error) {
      showError(t('V3.param.save_failed'), error.message)
    } finally {
      savingKey.value = ''
    }
  }

  onMounted(reload)

  return { items, mismatchCount, isLoading, hasLoaded, savingKey, reload, setValue }
}
