import EQHandshakeView from '@/components/E84/EQHandshakeView.vue'
import AgvcControl from '@/components/Operator/AgvcControl.vue'
import ForkSideViewVisualization from '@/components/Operator/ForkSideViewVisualization.vue'
import ManualSettings from '@/components/Operator/ManualSettings.vue'
import RobotControl from '@/components/Operator/RobotControl.vue'
import SensorAndEquipmentControl from '@/components/Operator/SensorAndEquipmentControl.vue'
import WheelsAngleAdjust from '@/components/Operator/WheelsAngleAdjust.vue'
import SaftyPLCIOView from '@/components/SaftyPLC/SaftyPLCIOView.vue'
import TaskDelivery from '@/components/VMSTask/TaskDelivery.vue'
import V3BatteryPage from '@/components/v3/diagnostics/V3BatteryPage.vue'
import V3CargoReaderPage from '@/components/v3/diagnostics/V3CargoReaderPage.vue'
import V3SensorPage from '@/components/v3/diagnostics/V3SensorPage.vue'
import V3VehiclePage from '@/components/v3/diagnostics/V3VehiclePage.vue'
import V3LogPage from '@/components/v3/log/V3LogPage.vue'
import V3ParameterPage from '@/components/v3/system/V3ParameterPage.vue'
import V3SystemPage from '@/components/v3/system/V3SystemPage.vue'
import V3UpdatePage from '@/components/v3/system/V3UpdatePage.vue'
import V3IoSection from './V3IoSection.vue'

/**
 * 功能頁 id 對應的內容元件，id 需與 constants/v3Pages.js 一致。
 * resolveProps：依權限決定的 props，條件與既有首頁相同。
 * minHeight：內容需要的最小高度，畫面較矮時改為捲動。
 * isPlain：內容自行以卡片分區，外層不加白底與內距。
 */
export const SECTION_COMPONENTS = Object.freeze({
  move: { component: AgvcControl, minHeight: '760px' },
  fork: { component: ForkSideViewVisualization, resolveProps: ({ isGod }) => ({ enabled: isGod }), minHeight: '520px' },
  'manual-action': { component: ManualSettings, resolveProps: ({ isGod }) => ({ enabled: isGod }) },
  robot: { component: RobotControl, resolveProps: ({ isGod }) => ({ enabled: isGod, active: true }), minHeight: '560px' },
  instrument: { component: SensorAndEquipmentControl },
  wheels: { component: WheelsAngleAdjust, minHeight: '560px' },

  input: { component: V3IoSection, resolveProps: () => ({ direction: 'input' }) },
  output: { component: V3IoSection, resolveProps: () => ({ direction: 'output' }) },
  'safety-plc': { component: SaftyPLCIOView },
  e84: { component: EQHandshakeView },

  'map-view': { component: TaskDelivery, minHeight: '360px' },

  vehicle: { component: V3VehiclePage, isPlain: true },
  sensors: { component: V3SensorPage, isPlain: true },
  battery: { component: V3BatteryPage, isPlain: true },
  'cst-reader': { component: V3CargoReaderPage, isPlain: true },
  log: { component: V3LogPage, isPlain: true },

  system: { component: V3SystemPage, isPlain: true },
  parameters: { component: V3ParameterPage, isPlain: true },
  update: { component: V3UpdatePage, isPlain: true }
})
