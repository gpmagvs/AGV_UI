<template>
  <V3Button class="v3-notification" variant="quiet" :icon="unreadCount ? 'bi-bell-fill' : 'bi-bell'"
    :aria-label="$t('V3.header.notifications', { count: unreadCount })" @click="openHistory">
    <span v-if="unreadCount" class="v3-notification__count">{{ unreadCount > 99 ? '99+' : unreadCount }}</span>
  </V3Button>
</template>

<script setup>
import { computed } from 'vue'
import { NotificationStore } from '@/store'
import V3Button from '@/components/v3/base/V3Button.vue'

const unreadCount = computed(() => NotificationStore.getters.UnreadCount)

function openHistory() {
  NotificationStore.commit('setHistoryVisible', true)
}
</script>

<style lang="scss" scoped>
.v3-notification {
  padding: 0 10px;
}

.v3-notification__count {
  color: var(--v3-danger);
  font-weight: 700;
}
</style>
