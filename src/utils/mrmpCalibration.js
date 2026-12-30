/**
 * MRMP 圖資 PNG 像素（左下原點、Y 向上）與 SLAM 座標（公尺）的換算，公式同後端 MrmpSlamPngCoordinates。
 * calibration：{ resolution（m/px）, originX, originY（m）, originTheta（弧度） }
 */

const roundPixel = (value) => Math.round(value * 1e6) / 1e6

export function pixelToSlam(calibration, pixelX, pixelY) {
  const cos = Math.cos(calibration.originTheta)
  const sin = Math.sin(calibration.originTheta)
  const localX = pixelX * calibration.resolution
  const localY = pixelY * calibration.resolution
  return {
    x: calibration.originX + localX * cos - localY * sin,
    y: calibration.originY + localX * sin + localY * cos
  }
}

export function slamToPixel(calibration, slamX, slamY) {
  const cos = Math.cos(calibration.originTheta)
  const sin = Math.sin(calibration.originTheta)
  const dx = slamX - calibration.originX
  const dy = slamY - calibration.originY
  return {
    x: (dx * cos + dy * sin) / calibration.resolution,
    y: (-dx * sin + dy * cos) / calibration.resolution
  }
}

/** SLAM 位置不變，把舊校正下的像素換成新校正下的像素。 */
export function convertPixel(previous, next, pixelX, pixelY) {
  const slam = pixelToSlam(previous, Number(pixelX), Number(pixelY))
  const pixel = slamToPixel(next, slam.x, slam.y)
  return { x: roundPixel(pixel.x), y: roundPixel(pixel.y) }
}

/** SLAM 朝向不變，把舊校正下的 PNG 朝向（度）換成新校正下的朝向，範圍 [0, 360)。 */
export function convertHeadingDeg(previous, next, headingDeg) {
  if (previous.originTheta === next.originTheta) return headingDeg
  const converted = Number(headingDeg) + ((previous.originTheta - next.originTheta) * 180) / Math.PI
  return ((roundPixel(converted) % 360) + 360) % 360
}

export function isSameCalibration(a, b) {
  return (
    a.resolution === b.resolution &&
    a.originX === b.originX &&
    a.originY === b.originY &&
    a.originTheta === b.originTheta
  )
}
