import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { LaserMode } from '@/api/VMSAPI'
import { INSPECTION_LASER_MODES, STANDARD_LASER_MODES } from '@/constants/v3Diagnostics'
import { formatText } from '@/utils/v3Format'
import { useDialog } from './useDialog'
import { useVehicleStatus } from './useVehicleStatus'

/** 車載回報格式為「名稱(編號)」，例如 Normal(1) */
function parseModeNumber(text) {
  const matched = /\((\d+)\)/.exec(text) ?? /^(\d+)$/.exec(text)
  return matched ? Number(matched[1]) : null
}

/** 雷射防護模式的檢視與切換；是否切換成功以車輛回報為準 */
export function useLaserMode() {
  const { t } = useI18n({ useScope: 'global' })
  const { confirm } = useDialog()
  const { vehicle, isInspectionAgv } = useVehicleStatus()

  const isSwitching = ref(false)
  const modes = computed(() => (isInspectionAgv.value ? INSPECTION_LASER_MODES : STANDARD_LASER_MODES))
  const modeText = computed(() => formatText(vehicle.value.Current_LASER_MODE))
  const currentMode = computed(() => parseModeNumber(modeText.value.trim()))

  async function switchMode({ mode, name }) {
    if (isSwitching.value || mode === currentMode.value) return
    const answer = await confirm({
      title: t('laser_switch.confirm_title'),
      text: t('laser_switch.confirm_text', { label: `${mode} ${name}`.trim() }),
      cancelButtonText: t('laser_switch.cancel')
    })
    if (!answer.isConfirmed) return
    isSwitching.value = true
    try {
      await LaserMode(mode)
    } catch {
      // axios 攔截器已顯示錯誤
    } finally {
      isSwitching.value = false
    }
  }

  return { modes, modeText, currentMode, isSwitching, switchMode }
}
