import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { UserStore } from '@/store'
import { V3_ROUTE } from '@/constants/v3Pages'
import { useDialog } from './useDialog'

/** 遞增一次代表要求開啟登入對話框，由 V3Shell 監聽 */
const loginRequestCount = ref(0)

/** 既有功能以 UserName 是否為 GOD 判斷部分權限，名稱需與 / 相同 */
const GOD_USER = Object.freeze({ UserName: 'GOD', Role: 3 })

/** 工程頁（診斷、系統）只開放給 GOD */
export function canUseEngineerView() {
  return UserStore.getters.IsGodUser
}

/** 登入、登出與目前身分；登入後一律留在原頁 */
export function useEngineerAccess() {
  const { t } = useI18n({ useScope: 'global' })
  const { confirm } = useDialog()

  const isLoggedIn = computed(() => UserStore.getters.IsUserLogin)
  const isGod = computed(() => UserStore.getters.IsGodUser)
  const userName = computed(() => UserStore.getters.CurrentUserName)

  function login() {
    loginRequestCount.value += 1
  }

  /** 維護人員的快速入口：不需密碼，與 / 版本號連點的行為相同 */
  function loginAsGod() {
    UserStore.commit('setUser', GOD_USER)
  }

  async function logout() {
    const answer = await confirm({ title: t('logout'), text: t('logout-confirm') })
    if (answer.isConfirmed) UserStore.dispatch('Logout')
  }

  return { isLoggedIn, isGod, userName, login, loginAsGod, logout, loginRequestCount }
}

/** 只在 V3Shell 呼叫一次：停在工程頁時登出或改用其他帳號，退回主畫面 */
export function useEngineerAccessGuard() {
  const router = useRouter()
  const route = useRoute()

  watch(canUseEngineerView, (isAllowed) => {
    if (!isAllowed && route.name === V3_ROUTE.ENGINEER) router.replace({ name: V3_ROUTE.OPERATOR })
  })
}
