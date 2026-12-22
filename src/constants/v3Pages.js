import { MAIN_TAB, OPERATOR_TAB } from './tabPages'

/** /v3 路由名稱 */
export const V3_ROUTE = Object.freeze({
  ROOT: 'v3',
  OPERATOR: 'v3-operator',
  ALARM: 'v3-alarm',
  OPERATION: 'v3-operation',
  ENGINEER: 'v3-engineer'
})

/** 功能頁分組。routeName：OPERATION 免登入即可使用，ENGINEER 以 GOD 登入後才顯示 */
export const V3_GROUPS = Object.freeze([
  { id: 'manual', routeName: V3_ROUTE.OPERATION, labelKey: 'V3.group.manual', icon: 'bi-joystick' },
  { id: 'signals', routeName: V3_ROUTE.OPERATION, labelKey: 'V3.group.signals', icon: 'bi-toggles' },
  { id: 'map', routeName: V3_ROUTE.OPERATION, labelKey: 'V3.group.map', icon: 'bi-map' },
  { id: 'diagnostics', routeName: V3_ROUTE.ENGINEER, labelKey: 'V3.group.diagnostics', icon: 'bi-activity' },
  { id: 'system', routeName: V3_ROUTE.ENGINEER, labelKey: 'V3.group.system', icon: 'bi-gear' }
])

/** 沒有對應舊分頁的頁面一律視為「狀態」頁，確保鍵盤控車關閉 */
const LEGACY_STATUS = Object.freeze({ main: MAIN_TAB.STATUS })
const legacyOperation = (operator) => Object.freeze({ main: MAIN_TAB.OPERATION, operator })
const always = () => true

/**
 * 功能頁定義。
 * legacyTab：既有元件（地圖、異常表、鍵盤控車等）會讀 UIStore 的舊分頁 id，需同步對應值。
 * isVisible：角色與車種條件，與既有首頁一致，不放寬。
 */
export const V3_SECTIONS = Object.freeze([
  { id: 'move', group: 'manual', labelKey: 'agv_control', legacyTab: legacyOperation(OPERATOR_TAB.MOVE_CONTROL), isVisible: always },
  { id: 'fork', group: 'manual', labelKey: 'zaxis_up_down', legacyTab: legacyOperation(OPERATOR_TAB.FORK), isVisible: (ctx) => ctx.isForkAgv },
  { id: 'manual-action', group: 'manual', labelKey: 'manual-operation', legacyTab: legacyOperation(OPERATOR_TAB.MANUAL), isVisible: (ctx) => ctx.isGod },
  { id: 'robot', group: 'manual', labelKey: 'V3.section.robot', legacyTab: legacyOperation(OPERATOR_TAB.ROBOT), isVisible: (ctx) => ctx.isGod && ctx.hasRobotArm },
  { id: 'instrument', group: 'manual', labelKey: 'V3.section.instrument', legacyTab: legacyOperation(OPERATOR_TAB.SENSOR), isVisible: (ctx) => ctx.isGod && ctx.isInspectionAgv },
  { id: 'wheels', group: 'manual', labelKey: 'V3.section.wheels', legacyTab: legacyOperation(OPERATOR_TAB.WHEELS), isVisible: (ctx) => ctx.isGod && ctx.isUniversalAgv },

  { id: 'input', group: 'signals', labelKey: 'V3.section.input', legacyTab: legacyOperation(OPERATOR_TAB.INPUT), isVisible: always },
  { id: 'output', group: 'signals', labelKey: 'V3.section.output', legacyTab: legacyOperation(OPERATOR_TAB.OUTPUT), isVisible: always },
  { id: 'safety-plc', group: 'signals', labelKey: 'V3.section.safety_plc', legacyTab: legacyOperation(OPERATOR_TAB.SAFETY_PLC), isVisible: (ctx) => ctx.isSafetyPlcShown },
  { id: 'e84', group: 'signals', labelKey: 'eq-handshake-e84', legacyTab: Object.freeze({ main: MAIN_TAB.E84 }), isVisible: always },

  { id: 'map-view', group: 'map', labelKey: 'V3.section.map_view', legacyTab: Object.freeze({ main: MAIN_TAB.MAP }), isVisible: always },

  { id: 'vehicle', group: 'diagnostics', labelKey: 'V3.section.vehicle', legacyTab: LEGACY_STATUS, isVisible: always },
  { id: 'sensors', group: 'diagnostics', labelKey: 'V3.section.sensors', legacyTab: Object.freeze({ main: MAIN_TAB.OVERVIEW }), isVisible: always },
  { id: 'battery', group: 'diagnostics', labelKey: 'V3.section.battery', legacyTab: LEGACY_STATUS, isVisible: always },
  { id: 'cst-reader', group: 'diagnostics', labelKey: 'V3.section.cst_reader', legacyTab: Object.freeze({ main: MAIN_TAB.CST_READER }), isVisible: (ctx) => ctx.isCstReadable },
  { id: 'log', group: 'diagnostics', labelKey: 'V3.section.log', legacyTab: Object.freeze({ main: MAIN_TAB.LOG }), isVisible: (ctx) => ctx.isGod },

  { id: 'system', group: 'system', labelKey: 'V3.section.system', legacyTab: LEGACY_STATUS, isVisible: always },
  { id: 'parameters', group: 'system', labelKey: 'V3.section.parameters', legacyTab: LEGACY_STATUS, isVisible: (ctx) => ctx.isGod },
  { id: 'update', group: 'system', labelKey: 'V3.section.update', legacyTab: LEGACY_STATUS, isVisible: (ctx) => ctx.isGod }
])

export function isSectionRoute(routeName) {
  return routeName === V3_ROUTE.OPERATION || routeName === V3_ROUTE.ENGINEER
}

function findRouteNameOf(section) {
  return V3_GROUPS.find(({ id }) => id === section.group).routeName
}

export function isEngineerSection(section) {
  return findRouteNameOf(section) === V3_ROUTE.ENGINEER
}

export function findSectionById(sectionId) {
  return V3_SECTIONS.find((section) => section.id === sectionId)
}

/** 由舊分頁 id 找出對應的功能頁；「狀態」不對應任何功能頁 */
export function findSectionByLegacyTab(main, operator) {
  if (main === MAIN_TAB.STATUS) return undefined
  return V3_SECTIONS.find(({ legacyTab }) => {
    if (legacyTab.main !== main) return false
    return !legacyTab.operator || legacyTab.operator === operator
  })
}

/** 目前路由應對應的舊分頁 id */
export function resolveLegacyTab(route) {
  if (route.name === V3_ROUTE.ALARM) return { main: MAIN_TAB.ALARM }
  if (isSectionRoute(route.name)) {
    return findSectionById(route.params.section)?.legacyTab ?? LEGACY_STATUS
  }
  return LEGACY_STATUS
}

export function toSectionRoute(section) {
  return { name: findRouteNameOf(section), params: { group: section.group, section: section.id } }
}
