import axios_entity from '@/axios'
import param from '@/gpm_param'

const MrmpPathAPI = {
  /** 規劃預設值、目前車體尺寸與車輛位姿（PNG 像素） */
  GetSettings() {
    return axios_entity
      .get('api/MrmpPath/settings')
      .then((ret) => ret.data)
      .catch(() => undefined)
  },

  /**
   * 路徑規劃；座標為 PNG 像素（左下原點），角度為度。
   * @param {object} request startFromVehicle / startStationId / startX,startY / goalStationId / goalX,goalY / 車體參數
   */
  Plan(request) {
    return axios_entity
      .post('api/MrmpPath/plan', request, { timeout: 60000 })
      .then((ret) => ret.data)
      .catch((err) => err?.response?.data || { ok: false, code: 'REQUEST_FAILED', message: '規劃請求失敗，請確認車載系統連線。' })
  },

  /** 目前生效的規劃參數、程式預設值與參數檔位置；options／defaults 欄位為 PascalCase（同參數檔）。 */
  GetOptions() {
    return axios_entity
      .get('api/MrmpPath/options')
      .then((ret) => ret.data)
      .catch((err) => err?.response?.data || { ok: false, message: '讀取規劃參數失敗，請確認車載系統連線。' })
  },

  /**
   * 儲存規劃參數到車上參數目錄並立即生效；需送完整參數。
   * @param {object} options MrmpPathPlanningOptions（PascalCase）
   */
  SaveOptions(options) {
    return axios_entity
      .put('api/MrmpPath/options', options)
      .then((ret) => ret.data)
      .catch((err) => err?.response?.data || { ok: false, message: '儲存規劃參數失敗，請確認車載系統連線。' })
  },

  /** 刪除參數檔，回到程式預設值。 */
  ResetOptions() {
    return axios_entity
      .delete('api/MrmpPath/options')
      .then((ret) => ret.data)
      .catch((err) => err?.response?.data || { ok: false, message: '還原規劃參數失敗，請確認車載系統連線。' })
  },

  /**
   * 將車長／車寬（叉車含牙叉伸出車長）寫回系統參數，與系統設定頁共用同一份參數。
   * @param {{ vehicleLengthCm?: number, vehicleWidthCm?: number, forkExtendedLengthCm?: number }} dimensions
   */
  UpdateVehicleDimensions(dimensions) {
    return axios_entity
      .put('api/MrmpPath/vehicle-dimensions', dimensions)
      .then((ret) => ret.data)
      .catch((err) => err?.response?.data || { ok: false, message: '寫入系統參數失敗，請確認車載系統連線。' })
  },

  /**
   * 開始導航：後端把整趟規劃結果組成一筆本地走行任務送到車上執行。
   * @param {{ mapRevision: number, vehicleLengthCm: number, vehicleWidthCm: number, forkExtended: boolean, legs: Array }} request
   */
  Navigate(request) {
    return axios_entity
      .post('api/MrmpPath/navigate', request, { timeout: 30000 })
      .then((ret) => ret.data)
      .catch((err) => err?.response?.data || { ok: false, message: '開始導航請求失敗，請確認車載系統連線。' })
  },

  /** 停止導航（執行中的走行任務 Cycle Stop） */
  StopNavigation() {
    return axios_entity
      .post('api/MrmpPath/navigate/stop', null, { timeout: 30000 })
      .then((ret) => ret.data)
      .catch((err) => err?.response?.data || { ok: false, message: '停止導航請求失敗，請確認車載系統連線。' })
  },

  /** 導航進度 */
  NavigationStatus() {
    return axios_entity
      .get('api/MrmpPath/navigate/status')
      .then((ret) => ret.data)
      .catch(() => undefined)
  },

  /** 膨脹預覽圖 URL（與底圖同尺寸的透明 PNG） */
  CostmapUrl({ vehicleLengthCm, vehicleWidthCm, safetyMarginCm, forkExtended, unknownAsObstacle } = {}) {
    const base = String(param.backend_host || '').replace(/\/$/, '')
    const query = new URLSearchParams({ t: String(Date.now()) })
    if (vehicleLengthCm > 0) query.set('vehicleLengthCm', String(vehicleLengthCm))
    if (vehicleWidthCm > 0) query.set('vehicleWidthCm', String(vehicleWidthCm))
    if (safetyMarginCm >= 0) query.set('safetyMarginCm', String(safetyMarginCm))
    if (forkExtended) query.set('forkExtended', 'true')
    if (typeof unknownAsObstacle === 'boolean') query.set('unknownAsObstacle', String(unknownAsObstacle))
    return `${base}/api/MrmpPath/costmap?${query.toString()}`
  }
}

export default MrmpPathAPI
