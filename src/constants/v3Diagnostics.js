/** 診斷與系統頁使用的定義；名稱需與車載系統一致 */

/** 雷射保護區：依訊號名稱判斷，各車種的 IO 位址不同，不可用位址 */
export const LASER_ZONES = Object.freeze([
  { id: 'laser-front', side: 'front', signalPrefix: 'FrontProtection_Area_Sensor_', bypassSignal: 'Front_LsrBypass' },
  { id: 'laser-back', side: 'back', signalPrefix: 'BackProtection_Area_Sensor_', bypassSignal: 'Back_LsrBypass' },
  { id: 'laser-left', side: 'left', signalPrefix: 'LeftProtection_Area_Sensor_', bypassSignal: 'Left_LsrBypass' },
  { id: 'laser-right', side: 'right', signalPrefix: 'RightProtection_Area_Sensor_', bypassSignal: 'Right_LsrBypass' }
])
/** 第 1～3 段由外而內，有定義的最內段觸發視為停止，其餘為減速 */
export const LASER_ZONE_LEVELS = Object.freeze([1, 2, 3])

/** 單點檢知；接點型式可由參數 InputContactTypeDefines 設定，預設為 B 接點 */
export const CONTACT_SENSORS = Object.freeze([
  { id: 'bumper', signal: 'Bumper_Sensor' },
  { id: 'fork-obstacle', signal: 'Fork_Frontend_Abstacle_Sensor', isForkOnly: true }
])
export const DEFAULT_CONTACT_TYPE = 'B'

const laserMode = (mode, name, isBypass = false) => Object.freeze({ mode, name, isBypass })

/** 與車載的雷射模式編號對應；名稱空白代表該編號沒有定義用途 */
export const STANDARD_LASER_MODES = Object.freeze([
  laserMode(0, 'Bypass', true), laserMode(1, 'Normal'), laserMode(2, '二次定位'), laserMode(3, 'Normal (Short)'),
  laserMode(4, ''), laserMode(5, 'Turning'), laserMode(6, ''), laserMode(7, 'Loading'),
  laserMode(8, ''), laserMode(9, ''), laserMode(10, 'Special'), laserMode(11, ''),
  laserMode(12, 'Narrow'), laserMode(13, 'Narrow (Long)'), laserMode(14, ''), laserMode(15, '')
])
export const INSPECTION_LASER_MODES = Object.freeze([
  laserMode(0, 'Bypass', true), laserMode(1, 'Normal'), laserMode(2, 'Normal'), laserMode(3, 'Unknown'),
  laserMode(4, 'Bay'), laserMode(5, 'Turning'), laserMode(6, 'Turning'), laserMode(7, 'Unknown'),
  laserMode(8, 'Unknown'), laserMode(9, 'Bay'), laserMode(10, 'Unknown'), laserMode(11, 'Charge'),
  laserMode(12, 'Left Move'), laserMode(13, 'Right Move'), laserMode(14, 'Obstacle Go Back'), laserMode(15, 'Bypass', true)
])

/** 電池異常碼為位元旗標，可同時成立 */
export const BATTERY_ERROR_FLAGS = Object.freeze([1, 2, 4, 8, 16, 32, 64, 128])
/** 與車載 clsBattery.IsCharging 相同 */
export const CHARGING_THRESHOLD_MA = 650
export const DISCHARGING_THRESHOLD_MA = 100

/** 車載電腦資源門檻；memory 為車載系統使用的 MB */
export const RESOURCE_THRESHOLDS = Object.freeze({
  cpu: { warn: 70, critical: 90 },
  memory: { warn: 1024, critical: 2048 },
  disk: { warn: 70, critical: 90 }
})

/** 車輛狀態代碼（SUB_STATUS）與圖表顏色 */
export const RUN_STATES = Object.freeze({
  1: { id: 'idle', color: '#b9c3ce' },
  2: { id: 'run', color: '#1b7f4b' },
  3: { id: 'down', color: '#b3201c' },
  4: { id: 'charging', color: '#2f7fc4' },
  5: { id: 'initializing', color: '#8d7cc3' },
  6: { id: 'alarm', color: '#d9534f' },
  7: { id: 'warning', color: '#d99a1c' }
})
export const UNKNOWN_RUN_STATE = Object.freeze({ id: 'unknown', color: '#dfe4e9' })

/** 參數檢查項目：expected 為沒有特殊需求時的建議值 */
export const PARAMETER_CHECKS = Object.freeze([
  { key: 'CST_READER_TRIGGER', id: 'cst_reader', expected: true },
  { key: 'CargoBiasDetectionWhenNormalMoving', id: 'cargo_bias', expected: true },
  { key: 'LDULDParams.LeaveWorkStationNeedSendRequestToAGVS', id: 'leave_request', expected: true },
  { key: 'CST_EXIST_DETECTION.After_EQ_Busy_Off', id: 'exist_after', expected: true },
  { key: 'CST_EXIST_DETECTION.Before_In', id: 'exist_before', expected: true },
  { key: 'LDULDParams.LsrObstacleDetectionEnable', id: 'laser_obstacle', expected: true },
  { key: 'LOAD_OBS_DETECTION.Enable_Load', id: 'double_check_load', expected: true },
  { key: 'LOAD_OBS_DETECTION.Enable_UnLoad', id: 'double_check_unload', expected: true },
  { key: 'LDULD_Task_No_Entry', id: 'no_entry', expected: false }
])
