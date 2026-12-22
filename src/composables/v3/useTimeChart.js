import { onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import moment from 'moment'
import uPlot from 'uplot'
import 'uplot/dist/uPlot.min.css'

const AXIS_STYLE = Object.freeze({
  stroke: '#556270',
  font: '13px "Segoe UI", "Microsoft JhengHei", sans-serif',
  grid: { stroke: '#e4e8ec', width: 1 },
  ticks: { stroke: '#d3d9e0', width: 1 }
})
const MIN_SPAN_MS = 1000
const ZOOM_IN_RATIO = 0.5
const BAND_HEIGHT = 8
const MINUTE_MS = 60000
const DAY_MS = 86400000

/** 24 小時制；第一個刻度與換日處加註日期 */
function formatTimeTicks(_plot, ticks, _axisIndex, _space, increment) {
  if (increment >= DAY_MS) return ticks.map((tick) => moment(tick).format('MM/DD'))
  const format = increment >= MINUTE_MS ? 'HH:mm' : 'HH:mm:ss'
  let previousDay = ''
  return ticks.map((tick) => {
    const time = moment(tick)
    const day = time.format('MM/DD')
    const isNewDay = day !== previousDay
    previousDay = day
    return isNewDay ? `${time.format(format)}\n${day}` : time.format(format)
  })
}

/** 繪圖區底部的狀態色帶，每段顏色延續到下一筆 */
function drawStateBand(chart, times, colors) {
  const { ctx, bbox } = chart
  const height = BAND_HEIGHT * devicePixelRatio
  const top = bbox.top + bbox.height - height
  const toX = (time) => Math.min(bbox.left + bbox.width, Math.max(bbox.left, chart.valToPos(time, 'x', true)))
  let start = 0
  for (let index = 1; index <= times.length; index += 1) {
    if (index < times.length && colors[index] === colors[start]) continue
    const left = toX(times[start])
    const right = toX(times[Math.min(index, times.length - 1)])
    if (right > left) {
      ctx.fillStyle = colors[start]
      ctx.fillRect(left, top, right - left, height)
    }
    start = index
  }
}

/**
 * uPlot 折線圖：觸控以按鈕縮放、拖曳平移，滑鼠可用滾輪。
 * getChart 回傳 { times(ms), series: [{ label, color, values }], stateColors?, range?, formatValue? }
 */
export function useTimeChart(hostRef, getChart) {
  /** 游標所在的資料索引；null 代表沒有指到資料 */
  const cursorIndex = shallowRef(null)
  let plot = null
  let resizeObserver = null

  const getBounds = () => {
    const { times } = getChart()
    return [times[0], times[times.length - 1]]
  }

  /** 維持指定的寬度並限制在資料範圍內 */
  function showSpan(min, span) {
    const [first, last] = getBounds()
    const width = Math.min(last - first, Math.max(MIN_SPAN_MS, span))
    const start = Math.min(last - width, Math.max(first, min))
    plot.setScale('x', { min: start, max: start + width })
  }

  function zoom(ratio, center) {
    if (!plot) return
    const { min, max } = plot.scales.x
    const middle = center ?? (min + max) / 2
    showSpan(middle - (middle - min) * ratio, (max - min) * ratio)
  }

  function handleWheel(event) {
    event.preventDefault()
    const center = plot.posToVal(event.clientX - plot.over.getBoundingClientRect().left, 'x')
    zoom(event.deltaY < 0 ? ZOOM_IN_RATIO : 1 / ZOOM_IN_RATIO, center)
  }

  function handlePointerDown(event) {
    const { min, max } = plot.scales.x
    const { over } = plot
    const startX = event.clientX
    over.setPointerCapture(event.pointerId)
    const move = ({ clientX }) => showSpan(min - ((clientX - startX) / over.clientWidth) * (max - min), max - min)
    const stop = () => over.removeEventListener('pointermove', move)
    over.addEventListener('pointermove', move)
    over.addEventListener('pointerup', stop, { once: true })
    over.addEventListener('pointercancel', stop, { once: true })
  }

  function destroy() {
    plot?.destroy()
    plot = null
    cursorIndex.value = null
  }

  function render() {
    destroy()
    const host = hostRef.value
    const { times, series, stateColors, range, formatValue } = getChart()
    if (!host?.clientWidth || times.length < 2) return
    plot = new uPlot({
      width: host.clientWidth,
      height: host.clientHeight,
      ms: 1,
      padding: [12, 12, 0, 0],
      legend: { show: false },
      cursor: { drag: { x: false, y: false }, points: { size: 8 } },
      scales: { x: { time: true }, y: range ? { range: (_plot, min, max) => range(min, max) } : {} },
      axes: [
        { ...AXIS_STYLE, values: formatTimeTicks },
        { ...AXIS_STYLE, size: 62, values: (_plot, ticks) => ticks.map((tick) => (formatValue ? formatValue(tick) : tick)) }
      ],
      series: [{}, ...series.map(({ label, color }) => ({ label, stroke: color, width: 2, points: { show: false } }))],
      hooks: {
        draw: stateColors ? [(chart) => drawStateBand(chart, times, stateColors)] : [],
        setCursor: [(chart) => { cursorIndex.value = chart.cursor.idx ?? null }]
      }
    }, [times, ...series.map(({ values }) => values)], host)
    plot.over.addEventListener('wheel', handleWheel, { passive: false })
    plot.over.addEventListener('pointerdown', handlePointerDown)
  }

  onMounted(() => {
    resizeObserver = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = hostRef.value ?? {}
      if (!width || !height) return
      if (!plot) render()
      else if (plot.width !== width || plot.height !== height) plot.setSize({ width, height })
    })
    resizeObserver.observe(hostRef.value)
  })
  watch(getChart, render, { flush: 'post' })
  onBeforeUnmount(() => {
    resizeObserver?.disconnect()
    destroy()
  })

  return {
    cursorIndex,
    zoomIn: () => zoom(ZOOM_IN_RATIO),
    zoomOut: () => zoom(1 / ZOOM_IN_RATIO),
    resetZoom: () => {
      if (!plot) return
      const [first, last] = getBounds()
      plot.setScale('x', { min: first, max: last })
    }
  }
}
