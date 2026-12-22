<template>
  <V3Card v-if="hasCircuit">
    <V3ActionRow icon="bi-lightning-charge" :title="$t('V3.battery.circuit')" :description="$t(isOpened === null ? 'V3.battery.circuit_unknown' : 'V3.battery.circuit_hint')">
      <V3ModeSwitch :label="$t('V3.battery.circuit')" :model-value="isOpened ?? ''" :options="OPTIONS" :loading="isSwitching" @request-change="setOpened" />
    </V3ActionRow>
  </V3Card>
</template>

<script setup>
import V3ActionRow from '@/components/v3/base/V3ActionRow.vue'
import V3Card from '@/components/v3/base/V3Card.vue'
import V3ModeSwitch from '@/components/v3/base/V3ModeSwitch.vue'
import { useChargeCircuit } from '@/composables/v3/useChargeCircuit'

const OPTIONS = [
  { value: false, label: 'OFF' },
  { value: true, label: 'ON' }
]

const { hasCircuit, isOpened, isSwitching, setOpened } = useChargeCircuit()
</script>
