import axios_entity from '@/axios'
import param from '@/gpm_param'

const MrmpMapAPI = {
  /** 取得本地 MRMP 圖資狀態（不含巨大 Base64） */
  GetState() {
    return axios_entity
      .get('api/MrmpMap')
      .then((ret) => ret.data)
      .catch(() => undefined)
  },

  /** §4.6.1 Get Map 完整 payload */
  GetMapPayload() {
    return axios_entity
      .get('api/MrmpMap/get-map')
      .then((ret) => ret.data)
      .catch(() => undefined)
  },

  /** PNG 影像 URL（加 timestamp 避免快取） */
  ImageUrl() {
    const base = String(param.backend_host || '').replace(/\/$/, '')
    return `${base}/api/MrmpMap/image?t=${Date.now()}`
  },

  /** 下載 active-map.json（含 image Base64） */
  DownloadUrl() {
    const base = String(param.backend_host || '').replace(/\/$/, '')
    return `${base}/api/MrmpMap/active-map.json?t=${Date.now()}`
  },

  Save(map, imageBase64) {
    return axios_entity
      .post('api/MrmpMap/save', { map, image: imageBase64 || null })
      .then((ret) => ret.data)
      .catch((err) => err?.response?.data || { ok: false, description: '儲存失敗' })
  },

  UploadImage(file) {
    const form = new FormData()
    form.append('file', file)
    return axios_entity
      .post('api/MrmpMap/image', form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      .then((ret) => ret.data)
      .catch((err) => err?.response?.data || { ok: false, description: '上傳失敗' })
  },

  Reload() {
    return axios_entity
      .post('api/MrmpMap/reload')
      .then((ret) => ret.data)
      .catch(() => undefined)
  },

  Clear() {
    return axios_entity
      .delete('api/MrmpMap')
      .then((ret) => ret.data)
      .catch((err) => err?.response?.data || { ok: false, description: '清除失敗' })
  }
}

export default MrmpMapAPI
