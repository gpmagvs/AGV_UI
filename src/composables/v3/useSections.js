import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { RobotAPI } from '@/api/RobotAPI'
import { SystemSettingsStore, UserStore } from '@/store'
import { V3_GROUPS, V3_ROUTE, V3_SECTIONS, isSectionRoute, toSectionRoute } from '@/constants/v3Pages'
import { canUseEngineerView } from './useEngineerAccess'
import { useVehicleStatus } from './useVehicleStatus'

/** 操作頁與工程頁各自記住上次使用的頁面 */
const lastSectionStorageKey = (routeName) => `${routeName}_section`

/** 導航列與頁面共用同一份查詢結果 */
const hasRobotArm = ref(false)

/** 功能頁的分組、可見頁面與目前頁面；網址是唯一的狀態來源 */
export function useSections() {
  const route = useRoute()
  const router = useRouter()
  const { isForkAgv, isInspectionAgv, isUniversalAgv } = useVehicleStatus()

  const visibilityContext = computed(() => ({
    isGod: UserStore.getters.IsGodUser,
    isForkAgv: isForkAgv.value,
    isInspectionAgv: isInspectionAgv.value,
    isUniversalAgv: isUniversalAgv.value,
    isCstReadable: !!SystemSettingsStore.getters.IsCstIDReadable,
    isSafetyPlcShown: !!SystemSettingsStore.state.Settings.UI?.IsSaftyPPLCStatusDisplay,
    hasRobotArm: hasRobotArm.value
  }))

  const visibleSections = computed(() => V3_SECTIONS.filter((section) => section.isVisible(visibilityContext.value)))
  const visibleGroups = computed(() => V3_GROUPS.filter(({ id }) => visibleSections.value.some(({ group }) => group === id)))
  const operationGroups = computed(() => visibleGroups.value.filter(({ routeName }) => routeName === V3_ROUTE.OPERATION))
  const engineerGroups = computed(() => visibleGroups.value.filter(({ routeName }) => routeName === V3_ROUTE.ENGINEER))

  /** 目前路由可使用的頁面，避免以操作畫面的網址開啟工程頁 */
  const routeSections = computed(() => {
    const groupIds = visibleGroups.value.filter(({ routeName }) => routeName === route.name).map(({ id }) => id)
    return visibleSections.value.filter(({ group }) => groupIds.includes(group))
  })
  const currentSection = computed(() => routeSections.value.find(({ id }) => id === route.params.section))
  const currentGroup = computed(() => visibleGroups.value.find(({ id }) => id === currentSection.value?.group))
  const groupSections = computed(() => routeSections.value.filter(({ group }) => group === currentSection.value?.group))

  function goToSection(sectionId) {
    const section = visibleSections.value.find(({ id }) => id === sectionId)
    if (section) router.push(toSectionRoute(section))
  }

  function goToGroup(groupId) {
    const section = visibleSections.value.find(({ group }) => group === groupId)
    if (section) router.push(toSectionRoute(section))
  }

  return { operationGroups, engineerGroups, routeSections, groupSections, currentGroup, currentSection, goToSection, goToGroup }
}

/** 只在 V3SectionView 呼叫一次：網址未指定頁面，或該頁不可見時，導向可用的頁面 */
export function useSectionGuard() {
  const route = useRoute()
  const router = useRouter()
  const { routeSections, currentSection } = useSections()

  /** 先找同組第一頁，再退到上次使用的頁面 */
  function resolveFallbackSection() {
    const inGroup = routeSections.value.find(({ group }) => group === route.params.group)
    if (inGroup) return inGroup
    const lastSectionId = localStorage.getItem(lastSectionStorageKey(route.name))
    return routeSections.value.find(({ id }) => id === lastSectionId) ?? routeSections.value[0]
  }

  watch(
    [() => route.name, currentSection],
    ([routeName, section]) => {
      if (!isSectionRoute(routeName)) return
      // 登出時由 useEngineerAccessGuard 退回操作畫面，這裡不可再導向，否則會取消該次導向
      if (routeName === V3_ROUTE.ENGINEER && !canUseEngineerView()) return
      if (section) localStorage.setItem(lastSectionStorageKey(routeName), section.id)
      else router.replace(toSectionRoute(resolveFallbackSection()))
    },
    { immediate: true }
  )

  onMounted(async () => {
    try {
      const info = await RobotAPI.HasRobot()
      hasRobotArm.value = !!(info?.hasRobot ?? info?.HasRobot)
    } catch {
      hasRobotArm.value = false
    }
  })
}
