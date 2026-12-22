<template>
  <V3Card :title="$t('V3.card.cargo')">
    <template #extra>
      <V3StatusBadge :tone="cargo.tone" :icon="cargo.tone === 'neutral' ? 'bi-box' : ''">{{ cargo.label }}</V3StatusBadge>
    </template>
    <p class="v3-cargo__id" :class="{ 'is-empty': !cargo.id }">{{ cargo.id || $t('V3.cargo.no_data') }}</p>
    <V3CstReaderSwitch v-if="isCstReadable && isVisibleForOperator" />
  </V3Card>
</template>

<script setup>
import V3Card from '@/components/v3/base/V3Card.vue'
import V3StatusBadge from '@/components/v3/base/V3StatusBadge.vue'
import V3CstReaderSwitch from './V3CstReaderSwitch.vue'
import { useCstReaderSetting } from '@/composables/v3/useCstReaderSetting'
import { useVehicleStatus } from '@/composables/v3/useVehicleStatus'

const { cargo, isCstReadable } = useVehicleStatus()
const { isVisibleForOperator } = useCstReaderSetting()
</script>

<style lang="scss" scoped>
.v3-cargo__id {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: var(--v3-font-lg);
  font-weight: 700;
  line-height: 1.25;

  &.is-empty {
    color: var(--v3-text-muted);
    font-weight: 400;
  }
}
</style>
