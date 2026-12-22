import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { CloseLDULD_No_Entry, SwitchMaintainMode } from '@/api/VMSAPI'
import { AGVStatusStore } from '@/store'
import { useBackendConnection } from './useBackendConnection'
import { useDialog } from './useDialog'
import { useVehicleStatus } from './useVehicleStatus'

/** 需要持續提醒的狀態，解除前一直顯示在頂欄下方 */
export function useNotices() {
  const { t } = useI18n({ useScope: 'global' })
  const { confirm } = useDialog()
  const { isDisconnected } = useBackendConnection()
  const { vehicle } = useVehicleStatus()

  async function closeAfterConfirm(title, closeAction) {
    const answer = await confirm({ title })
    // 送出失敗時 axios 攔截器已顯示錯誤，提示會保留
    if (answer.isConfirmed) await closeAction().catch(() => undefined)
  }

  const notices = computed(() => {
    const list = []
    if (isDisconnected.value) {
      list.push({ id: 'disconnected', tone: 'danger', icon: 'bi-wifi-off', text: t('V3.notice.disconnected') })
    }
    if (AGVStatusStore.state.maintainStatus?.IsMaintainMode) {
      list.push({
        id: 'maintain',
        tone: 'danger',
        icon: 'bi-tools',
        text: t('V3.notice.maintain'),
        actionLabel: t('V3.notice.close_maintain'),
        action: () => closeAfterConfirm(t('V3.notice.close_maintain_confirm'), () => SwitchMaintainMode(false))
      })
    }
    if (vehicle.value.IsLDULD_No_Entry) {
      list.push({
        id: 'no-entry',
        tone: 'warn',
        icon: 'bi-exclamation-triangle',
        text: t('V3.notice.no_entry'),
        actionLabel: t('V3.notice.close_no_entry'),
        action: () => closeAfterConfirm(t('V3.notice.close_no_entry_confirm'), CloseLDULD_No_Entry)
      })
    }
    return list
  })

  return { notices }
}
