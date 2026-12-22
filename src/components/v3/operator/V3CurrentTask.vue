<template>
  <V3Card :title="$t('V3.card.task')">
    <template v-if="order">
      <p class="v3-task__action">{{ order.actionLabel }}</p>
      <p v-if="order.description" class="v3-task__description">{{ order.description }}</p>
    </template>
    <p v-else class="v3-task__empty">{{ $t('V3.order.none') }}</p>
  </V3Card>
</template>

<script setup>
import V3Card from '@/components/v3/base/V3Card.vue'
import { useVehicleStatus } from '@/composables/v3/useVehicleStatus'

const { order } = useVehicleStatus()
</script>

<style lang="scss" scoped>
.v3-task__action,
.v3-task__empty,
.v3-task__description {
  margin: 0;
}

.v3-task__action {
  font-size: var(--v3-font-xl);
  font-weight: 700;
  line-height: 1.2;
}

.v3-task__description {
  overflow-wrap: anywhere;
  font-size: var(--v3-font-md);
}

.v3-task__empty {
  color: var(--v3-text-muted);
  font-size: var(--v3-font-lg);
}
</style>
