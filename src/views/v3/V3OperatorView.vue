<template>
  <div class="v3-operator" :class="{ 'is-stale': !isConnected, 'is-waiting': !hasReceivedStatus }">
    <V3MainStatus class="v3-operator__status" />
    <template v-if="hasReceivedStatus">
      <V3CurrentTask class="v3-operator__card" />
      <V3LocationCard class="v3-operator__card" />
      <V3BatteryCard class="v3-operator__card" />
      <V3CargoCard class="v3-operator__card" />
    </template>
  </div>
</template>

<script setup>
import V3BatteryCard from '@/components/v3/operator/V3BatteryCard.vue'
import V3CargoCard from '@/components/v3/operator/V3CargoCard.vue'
import V3CurrentTask from '@/components/v3/operator/V3CurrentTask.vue'
import V3LocationCard from '@/components/v3/operator/V3LocationCard.vue'
import V3MainStatus from '@/components/v3/operator/V3MainStatus.vue'
import { useBackendConnection } from '@/composables/v3/useBackendConnection'

const { isConnected, hasReceivedStatus } = useBackendConnection()
</script>

<style lang="scss" scoped>
.v3-operator {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: minmax(min-content, 1.2fr) repeat(2, minmax(min-content, 1fr));
  gap: var(--v3-gap);
  min-height: 100%;

  &.is-waiting {
    grid-template-rows: 1fr;
  }

  /* 未連線時保留最後一次的資料，但淡化以表示不是現況 */
  &.is-stale .v3-operator__card {
    opacity: 0.5;
  }
}

.v3-operator__status {
  grid-column: 1 / -1;
}
</style>
