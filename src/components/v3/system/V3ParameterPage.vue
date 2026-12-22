<template>
  <V3Card :title="$t('V3.param.title')">
    <template #extra>
      <V3Button icon="bi-arrow-clockwise" :loading="isLoading" @click="reload">{{ $t('V3.common.reload') }}</V3Button>
    </template>
    <template v-if="hasLoaded">
      <p class="v3-parameter__summary" :class="mismatchCount ? 'v3-tone-warn' : 'v3-tone-ok'" role="status">
        <i class="bi" :class="mismatchCount ? 'bi-exclamation-triangle-fill' : 'bi-check-circle-fill'" aria-hidden="true"></i>
        {{ mismatchCount ? $t('V3.param.mismatch', { count: mismatchCount }) : $t('V3.param.all_matched') }}
      </p>
      <div v-for="item in items" :key="item.key" class="v3-parameter__item" :class="{ 'is-mismatch': item.isSupported && !item.isMatched }">
        <div class="v3-parameter__text">
          <strong>{{ item.label }}</strong>
          <span>{{ item.description }}</span>
        </div>
        <span class="v3-parameter__expected">
          <V3StatusBadge v-if="item.isSupported && !item.isMatched" tone="warn">{{ $t(item.expected ? 'V3.param.expect_on' : 'V3.param.expect_off') }}</V3StatusBadge>
        </span>
        <V3ModeSwitch v-if="item.isSupported" class="v3-parameter__switch" :label="item.label" :model-value="item.value" :options="SWITCH_OPTIONS"
          :loading="savingKey === item.key" :disabled="!!savingKey" @request-change="setValue(item.key, $event)" />
        <span v-else class="v3-parameter__unsupported">{{ $t('V3.param.unsupported') }}</span>
      </div>
    </template>
    <V3EmptyState v-else state="failed" :loading="isLoading" :message="isLoading ? '' : $t('V3.cst.settings_unavailable')" />
  </V3Card>
</template>

<script setup>
import V3Button from '@/components/v3/base/V3Button.vue'
import V3Card from '@/components/v3/base/V3Card.vue'
import V3EmptyState from '@/components/v3/base/V3EmptyState.vue'
import V3ModeSwitch from '@/components/v3/base/V3ModeSwitch.vue'
import V3StatusBadge from '@/components/v3/base/V3StatusBadge.vue'
import { useParameterChecks } from '@/composables/v3/useParameterChecks'

const SWITCH_OPTIONS = [
  { value: false, label: 'OFF' },
  { value: true, label: 'ON' }
]

const { items, mismatchCount, isLoading, hasLoaded, savingKey, reload, setValue } = useParameterChecks()
</script>

<style lang="scss" scoped>
.v3-parameter__summary {
  margin: 0;
  padding: 12px 14px;
  border-radius: 6px;
  background: var(--tone-soft);
  color: var(--tone);
  font-size: var(--v3-font-md);
  font-weight: 600;

  .bi {
    margin-right: 6px;
  }
}

.v3-parameter__item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--v3-gap-sm) var(--v3-gap);
  padding: 10px 12px;
  border-bottom: 1px solid var(--v3-line);

  &:last-child {
    border-bottom: 0;
  }

  &.is-mismatch {
    background: var(--v3-warn-soft);
  }
}

.v3-parameter__text {
  display: flex;
  flex: 1 1 260px;
  flex-direction: column;
  min-width: 0;

  span {
    color: var(--v3-text-muted);
    font-size: var(--v3-font-xs);
  }
}

.v3-parameter__switch {
  width: 140px;
  margin-left: auto;
}

.v3-parameter__unsupported {
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
}
</style>
