<template>
  <div class="v3-empty" :class="{ 'is-failed': state === 'failed' }" role="status">
    <i class="bi" :class="[STATE_ICON[resolvedState], { 'is-spinning': resolvedState === 'loading' }]" aria-hidden="true"></i>
    <p>{{ message || $t(`V3.common.${resolvedState}`) }}</p>
    <slot />
  </div>
</template>

<script setup>
import { computed } from 'vue'

const STATE_ICON = {
  initial: 'bi-search',
  loading: 'bi-arrow-repeat',
  empty: 'bi-inbox',
  failed: 'bi-exclamation-triangle'
}

const props = defineProps({
  /** initial：尚未查詢；empty：沒有資料；failed：讀取失敗 */
  state: { type: String, default: 'empty' },
  loading: { type: Boolean, default: false },
  message: { type: String, default: '' }
})

const resolvedState = computed(() => (props.loading ? 'loading' : props.state))
</script>

<style lang="scss" scoped>
.v3-empty {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--v3-gap-sm);
  min-height: 160px;
  color: var(--v3-text-muted);
  text-align: center;

  .bi {
    font-size: 30px;
    line-height: 1;
  }

  p {
    max-width: 42ch;
    margin: 0;
  }
}

.is-failed .bi {
  color: var(--v3-danger);
}

.is-spinning {
  animation: v3-empty-spin 1s linear infinite;
}

@keyframes v3-empty-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
