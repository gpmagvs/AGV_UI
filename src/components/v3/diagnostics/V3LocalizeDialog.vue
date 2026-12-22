<template>
  <el-dialog :model-value="modelValue" :title="$t('V3.vehicle.localize')" width="min(480px, 94vw)" @open="resetForm"
    @update:model-value="$emit('update:modelValue', $event)">
    <div class="v3-localize">
      <label v-for="field in FIELDS" :key="field.key" class="v3-localize__field">
        <span>{{ $t(field.labelKey) }}</span>
        <el-input-number v-model="form[field.key]" size="large" :step="field.step" />
      </label>
      <V3Button variant="primary" large :loading="isSubmitting" @click="submit">{{ $t('V3.vehicle.localize_submit') }}</V3Button>
    </div>
  </el-dialog>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { InspectionAGVAPI } from '@/api/VMSAPI'
import V3Button from '@/components/v3/base/V3Button.vue'
import { useDialog } from '@/composables/v3/useDialog'
import { useVehicleStatus } from '@/composables/v3/useVehicleStatus'

/** key 需與後端 clsLocalization 相同（theata 為既有拼法） */
const FIELDS = Object.freeze([
  { key: 'currentID', labelKey: 'V3.vehicle.localize_tag', step: 1 },
  { key: 'x', labelKey: 'V3.vehicle.localize_x', step: 0.1 },
  { key: 'y', labelKey: 'V3.vehicle.localize_y', step: 0.1 },
  { key: 'theata', labelKey: 'V3.vehicle.localize_theta', step: 1 }
])

defineProps({
  modelValue: { type: Boolean, required: true }
})
const emit = defineEmits(['update:modelValue'])

const { t } = useI18n({ useScope: 'global' })
const { showSuccess, showError } = useDialog()
const { vehicle } = useVehicleStatus()
const form = reactive({ currentID: 0, x: 0, y: 0, theata: 0 })
const isSubmitting = ref(false)

function resetForm() {
  Object.assign(form, { currentID: Number(vehicle.value.Last_Visited_Tag) || 0, x: 0, y: 0, theata: 0 })
}

async function submit() {
  isSubmitting.value = true
  const result = await InspectionAGVAPI.Localization({ ...form })
  isSubmitting.value = false
  if (!result.Success) {
    showError(t('V3.system.localize_failed'), result.Message)
    return
  }
  emit('update:modelValue', false)
  showSuccess(t('V3.system.localize_done'))
}
</script>

<style lang="scss" scoped>
.v3-localize {
  display: flex;
  flex-direction: column;
  gap: var(--v3-gap);
}

.v3-localize__field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--v3-gap);
}
</style>
