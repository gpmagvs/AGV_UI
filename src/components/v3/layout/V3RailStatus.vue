<template>
  <button type="button" class="v3-rail-status" :class="[`v3-tone-${statusView.tone}`, { 'is-compact': isDisconnected }]" @click="openMainPage">
    <span class="v3-rail-status__text" role="status">
      <strong class="v3-rail-status__label">{{ statusView.label }}</strong>
      <span v-if="statusView.detail" class="v3-rail-status__detail">{{ statusView.detail }}</span>
    </span>
  </button>
</template>

<script setup>
import { useRouter } from 'vue-router'
import { V3_ROUTE } from '@/constants/v3Pages'
import { useBackendConnection } from '@/composables/v3/useBackendConnection'
import { useStatusView } from '@/composables/v3/useStatusView'

/** 任何頁面都看得到的車輛狀態；點選回主畫面看完整資訊 */
const { statusView } = useStatusView()
const { isDisconnected } = useBackendConnection()
const router = useRouter()
const openMainPage = () => router.push({ name: V3_ROUTE.OPERATOR })
</script>

<style lang="scss" scoped>
@use '@/styles/v3-mixins' as v3;

.v3-rail-status {
  display: flex;
  align-items: center;
  min-width: 0;
  /* 固定高度，第二行有無都不會推動下方按鈕 */
  height: 68px;
  padding: 0 12px;
  border: 0;
  border-left: 6px solid var(--tone);
  border-radius: var(--v3-radius);
  background: var(--tone-soft);
  color: var(--tone);
  text-align: left;
  touch-action: manipulation;

  &:focus-visible {
    outline: 3px solid var(--v3-accent);
    outline-offset: 2px;
  }

  @include v3.short-landscape {
    height: 48px;
    padding: 0 10px;
  }

  @include v3.narrow {
    height: 48px;
  }

  /* 斷線時上方多一條提示、EMO 下方多一行說明，這裡縮矮讓出空間 */
  &.is-compact {
    height: 40px;

    @include v3.short-landscape {
      height: 32px;
    }
  }
}

.v3-rail-status__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;

  @include v3.narrow {
    flex-direction: row;
    align-items: baseline;
    gap: 8px;
  }
}

.v3-rail-status__label {
  @include v3.ellipsis;

  font-size: 22px;
  font-weight: 700;
  line-height: 1.25;

  @include v3.short-landscape {
    font-size: var(--v3-font-md);
  }

  @include v3.narrow {
    flex: 0 0 auto;
    max-width: 100%;
    font-size: var(--v3-font-md);
  }
}

.v3-rail-status__detail {
  @include v3.ellipsis;

  color: var(--v3-text);
  font-size: var(--v3-font-sm);
  font-weight: 600;
  line-height: 1.3;

  @include v3.short-landscape {
    font-size: var(--v3-font-xs);
  }
}
</style>
