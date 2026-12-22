<template>
  <div class="v3-emo">
    <EMOButton :disabled="isDisconnected" />
    <p v-if="isDisconnected" class="v3-emo__hint">{{ $t('V3.emo.use_physical_button') }}</p>
  </div>
</template>

<script setup>
import EMOButton from '@/components/EMOButton.vue'
import { useBackendConnection } from '@/composables/v3/useBackendConnection'

/** 只有確定斷線時才停用；重新連線期間仍可按 */
const { isDisconnected } = useBackendConnection()
</script>

<style lang="scss" scoped>
.v3-emo {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;

  /* EMOButton 以 inline style 設定尺寸，這裡改由版面 token 控制 */
  :deep(.emo-button) {
    --emo-size: var(--v3-emo-size) !important;
  }
}

.v3-emo__hint {
  margin: 0;
  color: var(--v3-danger);
  font-size: var(--v3-font-xs);
  font-weight: 700;
  text-align: center;
}
</style>
