<template>
  <div class="v3-cargo-reader">
    <V3Card>
      <div class="v3-cargo-reader__result" :class="`v3-tone-${view.tone}`" role="status">
        <i class="bi" :class="[view.icon, { 'is-reading': readingType }]" aria-hidden="true"></i>
        <strong>{{ view.text }}</strong>
        <span>{{ view.detail }}</span>
      </div>
      <div class="v3-cargo-reader__actions">
        <V3Button v-for="type in cargoTypes" :key="type.id" variant="primary" icon="bi-upc-scan" large :loading="readingType === type.id"
          :disabled="!!readingType" @click="read(type)">
          {{ $t(`V3.cargo_id.read_${type.id}`) }}
        </V3Button>
        <V3Button icon="bi-stop-circle" large @click="stop">{{ $t('V3.reader.stop') }}</V3Button>
      </div>
      <p v-if="!cargoTypes.length" class="v3-cargo-reader__hint">{{ $t('V3.reader.not_installed') }}</p>
    </V3Card>

    <V3Card align-top :title="$t('V3.reader.records')">
      <V3DataTable v-if="records.length" :columns="columns" :rows="records" row-key="sequence" :row-tone="(row) => (row.isSuccess ? '' : 'danger')" />
      <V3EmptyState v-else :message="$t('V3.reader.no_records')" />
    </V3Card>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import V3Button from '@/components/v3/base/V3Button.vue'
import V3Card from '@/components/v3/base/V3Card.vue'
import V3DataTable from '@/components/v3/base/V3DataTable.vue'
import V3EmptyState from '@/components/v3/base/V3EmptyState.vue'
import { useCargoReader } from '@/composables/v3/useCargoReader'
import { useVehicleStatus } from '@/composables/v3/useVehicleStatus'

const { t } = useI18n({ useScope: 'global' })
const { cargo } = useVehicleStatus()
const { cargoTypes, readingType, result, records, read, stop } = useCargoReader()

const typeLabel = (type) => t(`V3.reader.type_${type}`)

/** 沒有手動讀取結果時，顯示車上目前記錄的貨物 ID */
const view = computed(() => {
  if (readingType.value) return { tone: 'info', icon: 'bi-arrow-repeat', text: t('V3.reader.reading'), detail: typeLabel(readingType.value) }
  if (!result.value) return { tone: 'neutral', icon: 'bi-upc', text: cargo.value.id || t('V3.cargo.no_data'), detail: t('V3.reader.current_cargo') }
  const { isSuccess, barcode, type, time, seconds } = result.value
  return {
    tone: isSuccess ? 'ok' : 'danger',
    icon: isSuccess ? 'bi-check-circle-fill' : 'bi-x-octagon-fill',
    text: isSuccess ? barcode : t('V3.cargo_id.read_failed'),
    detail: `${typeLabel(type)} · ${time} · ${seconds}s`
  }
})

const columns = computed(() => [
  { id: 'time', label: t('V3.reader.time'), value: (row) => row.time, isNowrap: true },
  { id: 'type', label: t('V3.reader.type'), value: (row) => typeLabel(row.type), isNowrap: true },
  { id: 'barcode', label: t('V3.vehicle.cargo_id'), value: (row) => row.barcode || t('V3.cargo_id.read_failed') },
  { id: 'seconds', label: t('V3.reader.seconds'), value: (row) => row.seconds, isNumber: true }
])
</script>

<style lang="scss" scoped>
.v3-cargo-reader {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr));
  gap: var(--v3-gap);
}

.v3-cargo-reader__result {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 200px;
  padding: var(--v3-gap-lg);
  border-radius: 6px;
  background: var(--tone-soft);
  text-align: center;

  .bi {
    color: var(--tone);
    font-size: 40px;
    line-height: 1;
  }

  strong {
    overflow-wrap: anywhere;
    font-size: var(--v3-font-xl);
    line-height: 1.25;
  }

  span {
    color: var(--v3-text-muted);
    font-size: var(--v3-font-xs);
  }
}

.v3-cargo-reader__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--v3-gap-sm);

  > * {
    flex: 1 1 150px;
  }
}

.v3-cargo-reader__hint {
  margin: 0;
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
}

.is-reading {
  animation: v3-reader-spin 1s linear infinite;
}

@keyframes v3-reader-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
