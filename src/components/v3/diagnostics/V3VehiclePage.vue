<template>
  <div class="v3-vehicle-page">
    <V3HealthPanel />
    <div class="v3-vehicle-page__columns">
      <V3PositionCard />
      <V3MotionCard />
    </div>
    <V3DriverTable />
    <V3ModuleDataDrawer v-model="isModuleDataVisible" />
    <V3Button class="v3-vehicle-page__raw" icon="bi-code-square" @click="isModuleDataVisible = true">{{ $t('V3.vehicle.raw_data') }}</V3Button>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import V3Button from '@/components/v3/base/V3Button.vue'
import V3DriverTable from './V3DriverTable.vue'
import V3HealthPanel from './V3HealthPanel.vue'
import V3ModuleDataDrawer from './V3ModuleDataDrawer.vue'
import V3MotionCard from './V3MotionCard.vue'
import V3PositionCard from './V3PositionCard.vue'

const isModuleDataVisible = ref(false)
</script>

<style lang="scss" scoped>
.v3-vehicle-page {
  display: flex;
  flex-direction: column;
  gap: var(--v3-gap);
}

.v3-vehicle-page__columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr));
  gap: var(--v3-gap);
}

.v3-vehicle-page__raw {
  align-self: flex-start;
}
</style>
