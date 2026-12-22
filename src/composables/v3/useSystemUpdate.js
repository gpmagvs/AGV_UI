import { computed, effectScope, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import vcsAxios from '@/axios'
import { CONNECTION, useBackendConnection } from './useBackendConnection'
import { useDialog } from './useDialog'

const UPLOAD_API = 'api/Upload/UploadSystemUpdateZipFile'
/** 與車載系統的上限相同 */
const MAX_SIZE_MB = 100

/** 更新進度全域共用一份，切換頁面後仍可看到結果 */
const status = ref('idle')
const progress = ref(0)
const message = ref('')
const file = ref(null)

/** 重啟會先斷線，之後第一次恢復連線即為完成；離開頁面後仍需繼續等待 */
function waitForReconnection(connectionState) {
  const scope = effectScope(true)
  scope.run(() => {
    watch(connectionState, (state) => {
      if (state !== CONNECTION.CONNECTED) return
      status.value = 'done'
      scope.stop()
    })
  })
}

/** 上傳更新檔；需要重啟時，以重新連上車載系統視為完成 */
export function useSystemUpdate() {
  const { t } = useI18n({ useScope: 'global' })
  const { confirm } = useDialog()
  const { connectionState } = useBackendConnection()
  const isBusy = computed(() => status.value === 'uploading' || status.value === 'restarting')

  function reject(text) {
    file.value = null
    status.value = 'failed'
    message.value = text
  }

  function selectFile(selected) {
    if (!selected || isBusy.value) return
    message.value = ''
    if (!/\.zip$/i.test(selected.name)) return reject(t('V3.update.zip_only'))
    if (selected.size > MAX_SIZE_MB * 1024 * 1024) return reject(t('V3.update.too_large', { size: MAX_SIZE_MB }))
    file.value = selected
    status.value = 'ready'
  }

  async function upload() {
    if (!file.value || isBusy.value) return
    const answer = await confirm({ title: t('V3.system.update'), text: t('V3.update.confirm') })
    if (!answer.isConfirmed) return

    status.value = 'uploading'
    progress.value = 0
    message.value = ''
    const formData = new FormData()
    formData.append('file', file.value)
    try {
      const { data } = await vcsAxios.post(UPLOAD_API, formData, {
        onUploadProgress: ({ loaded, total }) => { progress.value = total ? Math.round((loaded / total) * 100) : 0 }
      })
      if (data?.confirm === false) return reject(data.message)
      file.value = null
      message.value = data?.message ?? ''
      if (data?.requiresRestart === false) {
        status.value = 'done'
        return
      }
      status.value = 'restarting'
      waitForReconnection(connectionState)
    } catch (error) {
      reject(typeof error.response?.data === 'string' ? error.response.data : error.message)
    }
  }

  return { status, progress, message, file, isBusy, selectFile, upload }
}
