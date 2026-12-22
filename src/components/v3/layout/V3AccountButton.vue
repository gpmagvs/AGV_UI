<template>
  <V3Button class="v3-account" variant="quiet" :icon="isLoggedIn ? 'bi-box-arrow-right' : 'bi-person'"
    :aria-label="actionLabel" :title="actionLabel" v-on="pressListeners">
    {{ isLoggedIn ? userName : actionLabel }}
  </V3Button>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import V3Button from '@/components/v3/base/V3Button.vue'
import { useEngineerAccess } from '@/composables/v3/useEngineerAccess'
import { useLongPress } from '@/composables/v3/useLongPress'

const GOD_LOGIN_PRESS_MS = 2000

const { t } = useI18n({ useScope: 'global' })
const { isLoggedIn, userName, login, loginAsGod, logout } = useEngineerAccess()
const actionLabel = computed(() => t(isLoggedIn.value ? 'logout' : 'login'))

/** 短按登入或登出；長按直接以 GOD 登入 */
const pressListeners = useLongPress({
  onPress: () => (isLoggedIn.value ? logout() : login()),
  onLongPress: loginAsGod,
  durationMs: GOD_LOGIN_PRESS_MS
})
</script>

<style lang="scss" scoped>
@use '@/styles/v3-mixins' as v3;

.v3-account {
  max-width: 150px;
  padding: 0 10px;

  :deep(.v3-button__label) {
    @include v3.ellipsis;
  }
}
</style>
