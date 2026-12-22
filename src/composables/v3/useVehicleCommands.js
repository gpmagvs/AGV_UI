import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { BuzzerOff, Initialize, MODESwitcher, RemoveCassette, ResetAlarm } from '@/api/VMSAPI'
import { AGVStatusStore, DIOStore, SystemSettingsStore, UserStore } from '@/store'
import { useDialog } from './useDialog'
import { useVehicleStatus } from './useVehicleStatus'

const CARGO_STILL_ON_VEHICLE = 419

/** 兩層畫面共用同一份執行中狀態，避免重複送出指令 */
const isSwitchingOnline = ref(false)
const isSwitchingAuto = ref(false)
const isSendingInitialize = ref(false)
const isCargoIdDialogVisible = ref(false)

/** 車輛操作指令：確認、送出、回報結果。條件與既有首頁一致 */
export function useVehicleCommands() {
  const { t } = useI18n({ useScope: 'global' })
  const { confirm, showSuccess, showError } = useDialog()
  const { vehicle, isOnline, isAuto, isForkAgv } = useVehicleStatus()

  const mainState = computed(() => String(vehicle.value.MainState || '').toUpperCase())
  const isBuzzerPlaying = computed(() => !!vehicle.value.BuzzerState?.isPlaying)
  const isBuzzerMuted = computed(() => !SystemSettingsStore.getters.Settings?.BuzzerOn)

  function resolveInitializeText() {
    if (!isForkAgv.value) return t('start_init_action_notify_submarin_agv')
    return vehicle.value.ForkHasLoading
      ? t('start_init_action_notify_fork_has_loading')
      : t('start_init_action_notify')
  }

  async function initialize() {
    if (isSendingInitialize.value) return

    // 既有工程用途：GOD 登入並按住車上復歸鈕時，可選擇牙叉不初始化
    const canBypassFork = isForkAgv.value && UserStore.getters.CurrentUserName === 'GOD' && DIOStore.getters.IsResetButtonPressing
    const answer = await confirm({
      title: t('V3.command.initialize_title'),
      text: resolveInitializeText(),
      ...(canBypassFork && {
        showDenyButton: true,
        denyButtonText: t('V3.command.bypass_fork_init'),
        customClass: 'my-sweetalert fork-agv-initialize-dialog'
      })
    })
    const isForkBypassed = canBypassFork && answer.isDenied
    if (!answer.isConfirmed && !isForkBypassed) return

    isSendingInitialize.value = true
    try {
      const result = await Initialize(isForkBypassed)
      if (!result.confirm) await handleInitializeFailure(result)
    } catch (error) {
      showError(t('V3.command.initialize_failed'), error.message)
    } finally {
      isSendingInitialize.value = false
    }
  }

  async function handleInitializeFailure(result) {
    const needsCargoId = !!result.has_cargo_but_no_data
    const answer = await showError(t('V3.command.initialize_failed'), result.message, needsCargoId
      ? { showCancelButton: true, cancelButtonText: 'OK', confirmButtonText: t('V3.cargo_id.title') }
      : {})
    if (needsCargoId && answer.isConfirmed) isCargoIdDialogVisible.value = true
  }

  /** 送出失敗時 axios 攔截器已顯示錯誤訊息，這裡只避免未處理的例外 */
  async function resetAlarm() {
    await ResetAlarm().catch(() => undefined)
  }

  async function turnOffBuzzer() {
    await BuzzerOff().catch(() => undefined)
  }

  async function removeCargoData() {
    const answer = await confirm({ title: t('cst-remove'), text: t('cst-remove-confirm-text') })
    if (!answer.isConfirmed) return
    try {
      const returnCode = await RemoveCassette()
      if (returnCode === 0) showSuccess(t('V3.command.remove_cargo_done'))
      else showError(t('V3.command.remove_cargo_failed'), returnCode === CARGO_STILL_ON_VEHICLE ? t('V3.command.remove_cargo_first') : '')
    } catch (error) {
      showError(t('V3.command.remove_cargo_failed'), error.message)
    }
  }

  async function setAutoMode(nextAuto) {
    if (nextAuto === isAuto.value || isSwitchingAuto.value) return
    if (nextAuto && mainState.value !== 'IDLE') {
      showError(t('V3.command.auto_not_allowed'))
      return
    }
    const answer = await confirm({
      title: t('agv-auto-mode'),
      text: nextAuto ? t('agv-auto-mode-alert') : t('agv-manual-mode-alert')
    })
    if (!answer.isConfirmed) return

    isSwitchingAuto.value = true
    try {
      const result = await MODESwitcher.AutoModeSwitch(nextAuto ? 1 : 0)
      if (!result.Success) showError(t('V3.command.auto_failed'), result.Message)
    } catch (error) {
      showError(t('V3.command.auto_failed'), error.message)
    } finally {
      isSwitchingAuto.value = false
    }
  }

  async function setOnlineMode(nextOnline) {
    if (nextOnline === isOnline.value || isSwitchingOnline.value) return
    if (nextOnline && !['IDLE', 'CHARGING'].includes(mainState.value)) {
      showError(t('V3.command.online_not_allowed'))
      return
    }
    const answer = await confirm({
      title: t('agv-online'),
      text: nextOnline ? t('agv-online-alert') : t('agv-offline-alert')
    })
    if (!answer.isConfirmed) return

    isSwitchingOnline.value = true
    try {
      const result = await MODESwitcher.OnlineModeSwitch(nextOnline ? 1 : 0)
      if (result.Success) ElMessage.success(nextOnline ? t('V3.command.online_done') : t('V3.command.offline_done'))
      else showError(nextOnline ? t('V3.command.online_failed') : t('V3.command.offline_failed'), result.Message)
    } catch (error) {
      showError(nextOnline ? t('V3.command.online_failed') : t('V3.command.offline_failed'), error.message)
    } finally {
      isSwitchingOnline.value = false
    }
  }

  return {
    isSwitchingOnline,
    isSwitchingAuto,
    isSendingInitialize,
    isCargoIdDialogVisible,
    isBuzzerPlaying,
    isBuzzerMuted,
    initialize,
    resetAlarm,
    turnOffBuzzer,
    removeCargoData,
    setAutoMode,
    setOnlineMode
  }
}

/** 是否有未排除的異常，供按鈕強調使用 */
export function useHasActiveAlarm() {
  return computed(() => AGVStatusStore.getters.AlarmCodes.length > 0)
}
