<template>
  <div v-if="notices.length" class="v3-notices">
    <div v-for="notice in notices" :key="notice.id" class="v3-notice" :class="`v3-tone-${notice.tone}`" role="status">
      <i class="bi" :class="notice.icon" aria-hidden="true"></i>
      <span class="v3-notice__text">{{ notice.text }}</span>
      <V3Button v-if="notice.action" @click="notice.action">{{ notice.actionLabel }}</V3Button>
    </div>
  </div>
</template>

<script setup>
import V3Button from '@/components/v3/base/V3Button.vue'
import { useNotices } from '@/composables/v3/useNotices'

const { notices } = useNotices()
</script>

<style lang="scss" scoped>
.v3-notice {
  display: flex;
  align-items: center;
  gap: var(--v3-gap);
  min-height: 44px;
  padding: 4px var(--v3-gap-lg);
  border-bottom: 1px solid var(--v3-line);
  background: var(--tone-soft);
  color: var(--tone);
  font-size: var(--v3-font-sm);
  font-weight: 600;
}

.v3-notice__text {
  flex: 1 1 auto;
}
</style>
