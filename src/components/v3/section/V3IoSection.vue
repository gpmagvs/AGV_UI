<template>
  <IOTable v-if="direction === 'output'" digital_type="output" :readonly="false" :enabled="isGod" :super_user="isGod"
    :table_data="ioStates.Outputs" :is-output="true" />
  <IOTable v-else digital_type="input" :table_data="ioStates.Inputs" />
</template>

<script setup>
import { computed } from 'vue'
import { DIOStore } from '@/store'
import IOTable from '@/components/Operator/IOTable.vue'
import { useEngineerAccess } from '@/composables/v3/useEngineerAccess'

defineProps({
  /** input 或 output */
  direction: { type: String, required: true }
})

const { isGod } = useEngineerAccess()
const ioStates = computed(() => DIOStore.getters.DIOStates)
</script>
