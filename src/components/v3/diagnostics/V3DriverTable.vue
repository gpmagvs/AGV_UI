<template>
  <V3Card :title="$t('V3.driver.title')">
    <V3DataTable v-if="drivers.length" :columns="columns" :rows="drivers" row-key="id" :row-tone="(driver) => (driver.hasError ? 'danger' : '')">
      <template #label="{ row }"><strong>{{ row.label }}</strong></template>
      <template #status="{ row }">
        <V3StatusBadge :tone="row.hasError ? 'danger' : 'ok'">
          {{ row.hasError ? $t('V3.driver.error_code', { code: row.errorCode }) : $t('V3.sensor_state.normal') }}
        </V3StatusBadge>
      </template>
    </V3DataTable>
    <V3EmptyState v-else :message="$t('V3.driver.no_data')" />
  </V3Card>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import V3Card from '@/components/v3/base/V3Card.vue'
import V3DataTable from '@/components/v3/base/V3DataTable.vue'
import V3EmptyState from '@/components/v3/base/V3EmptyState.vue'
import V3StatusBadge from '@/components/v3/base/V3StatusBadge.vue'
import { useDrivers } from '@/composables/v3/useDrivers'

const { t } = useI18n({ useScope: 'global' })
const { drivers } = useDrivers()

const columns = computed(() => [
  { id: 'label', label: t('V3.driver.name'), value: (row) => row.label, isNowrap: true },
  { id: 'status', label: t('V3.driver.status'), value: (row) => row.errorCode, isNowrap: true },
  { id: 'state', label: t('V3.driver.state_code'), value: (row) => row.stateCode, isNumber: true },
  { id: 'voltage', label: t('V3.driver.voltage'), value: (row) => row.voltage, isNumber: true },
  { id: 'current', label: t('V3.driver.current'), value: (row) => row.current, isNumber: true },
  { id: 'speed', label: t('V3.driver.speed'), value: (row) => row.speed, isNumber: true },
  { id: 'position', label: t('V3.driver.position'), value: (row) => row.position, isNumber: true }
])
</script>
