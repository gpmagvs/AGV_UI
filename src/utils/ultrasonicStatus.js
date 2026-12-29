/** 安裝位置與車載 UltrasonicStatus.Sensors 的 Position 對應；排列順序即畫面順序 */
const POSITIONS = Object.freeze([
  { position: 'FrontLeft', id: 'front_left' },
  { position: 'FrontRight', id: 'front_right' },
  { position: 'RearLeft', id: 'rear_left' },
  { position: 'RearRight', id: 'rear_right' }
])

/** 車載判斷結果對應的畫面狀態 */
const STATE_TO_STATUS = Object.freeze({ Normal: 'normal', SpeedDecrease: 'slow', Stop: 'stop' })

function resolveStatus(ultrasonicStatus, sensor) {
  if (!ultrasonicStatus.IsDataValid || !Number.isFinite(sensor.Distance)) return 'no_data'
  if (ultrasonicStatus.IsBypass) return 'bypass'
  // 距離已在防護範圍內，但感測器 DI 沒有觸發，因此車輛不會減速或停車
  if (!sensor.IsSignalActive && sensor.Distance <= ultrasonicStatus.SpeedDecreaseDistance) return 'signal_missing'
  return STATE_TO_STATUS[sensor.State] ?? 'no_data'
}

/**
 * 將車載推播的 UltrasonicStatus 轉為畫面資料，新舊介面共用。
 * 沒有收過資料（沒有安裝，或車載版本尚未支援）時回傳空陣列。
 * @returns {{ id: string, status: 'normal'|'slow'|'stop'|'signal_missing'|'bypass'|'no_data', distanceText: string }[]}
 */
export function toUltrasonicReadings(ultrasonicStatus) {
  if (!ultrasonicStatus?.HasReceivedData) return []
  const sensors = new Map((ultrasonicStatus.Sensors ?? []).map((sensor) => [sensor.Position, sensor]))

  return POSITIONS.filter(({ position }) => sensors.has(position)).map(({ position, id }) => {
    const sensor = sensors.get(position)
    const status = resolveStatus(ultrasonicStatus, sensor)
    return {
      id,
      status,
      // 逾時的距離是最後一筆舊資料，不顯示以免誤認為即時數值
      distanceText: status === 'no_data' ? '—' : `${Math.round(sensor.Distance)} mm`
    }
  })
}
