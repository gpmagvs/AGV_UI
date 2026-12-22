import { useI18n } from 'vue-i18n'
import bus from '@/event-bus.js'
import param from '@/gpm_param'
import { Localization, SystemAPI } from '@/api/VMSAPI'
import { useDialog } from './useDialog'

/** 車載電腦與系統層級操作，僅供工程頁使用 */
export function useSystemCommands() {
  const { t } = useI18n({ useScope: 'global' })
  const { confirm, showSuccess, showError } = useDialog()

  function openSettings() {
    bus.emit('show-settings')
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen()
  }

  function openLidarWebsite() {
    window.open(param.backend_host.replace(/:\d+/, ''))
  }

  async function localizeWithCurrentTag() {
    const result = await Localization()
    if (result.Success) showSuccess(t('V3.system.localize_done'))
    else showError(t('V3.system.localize_failed'), result.Message)
  }

  async function restartVehicleSystem() {
    const answer = await confirm({ title: t('V3.system.restart'), text: t('V3.system.restart_confirm') })
    if (!answer.isConfirmed) return
    try {
      const result = await SystemAPI.RestartSystem()
      if (result.confirm) showSuccess(t('V3.system.restarting'))
      else showError(t('V3.system.restart_failed'), result.message)
    } catch (error) {
      showError(t('V3.system.restart_failed'), error.message)
    }
  }

  async function shutdownComputer() {
    const answer = await confirm({ title: t('V3.system.shutdown'), text: t('V3.system.shutdown_confirm') })
    if (!answer.isConfirmed) return
    try {
      await SystemAPI.ShutdownPC()
      showSuccess(t('V3.system.shutting_down'))
    } catch (error) {
      showError(t('V3.system.shutdown_failed'), error.message)
    }
  }

  return { openSettings, toggleFullscreen, openLidarWebsite, localizeWithCurrentTag, restartVehicleSystem, shutdownComputer }
}
