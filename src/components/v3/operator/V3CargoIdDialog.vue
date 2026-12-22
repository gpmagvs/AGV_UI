<template>
  <el-dialog v-model="isCargoIdDialogVisible" :title="$t('V3.cargo_id.title')" width="min(860px, 96vw)"
    top="4vh" destroy-on-close @closed="cargoId = ''">
    <div v-loading="isReading" class="v3-cargo-dialog__form">
      <el-input v-model="cargoId" size="large" clearable :placeholder="$t('V3.cargo_id.placeholder')" />
      <div class="v3-cargo-dialog__actions">
        <V3Button v-if="hasTrayReader" icon="bi-upc-scan" @click="readFromReader(READER_TYPE.TRAY)">{{ $t('V3.cargo_id.read_tray') }}</V3Button>
        <V3Button v-if="hasRackReader" icon="bi-upc-scan" @click="readFromReader(READER_TYPE.RACK)">{{ $t('V3.cargo_id.read_rack') }}</V3Button>
        <V3Button class="v3-cargo-dialog__submit" variant="primary" :disabled="!cargoId.trim()" :loading="isSaving" @click="submit">
          {{ $t('V3.cargo_id.submit') }}
        </V3Button>
      </div>
    </div>
    <SimpleKeyboard keyboard-class="v3-cargo-keyboard" :input="cargoId" @on-change="cargoId = $event" />
  </el-dialog>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { BuildCargoID, TriggerCSTReaderWithCargoType } from '@/api/VMSAPI'
import { SystemSettingsStore } from '@/store'
import SimpleKeyboard from '@/components/Tools/SimpleKeyboard.vue'
import V3Button from '@/components/v3/base/V3Button.vue'
import { useDialog } from '@/composables/v3/useDialog'
import { useVehicleCommands } from '@/composables/v3/useVehicleCommands'

const READER_TYPE = { TRAY: 200, RACK: 201 }
const READ_FAILURES = ['NETWORK ERROR', 'ERROR']

const { t } = useI18n({ useScope: 'global' })
const { showSuccess, showError } = useDialog()
const { isCargoIdDialogVisible } = useVehicleCommands()

const cargoId = ref('')
const isReading = ref(false)
const isSaving = ref(false)
const hasTrayReader = computed(() => !!SystemSettingsStore.getters.Settings.HasTrayCstReader)
const hasRackReader = computed(() => !!SystemSettingsStore.getters.Settings.HasRackCstReader)

async function readFromReader(readerType) {
  isReading.value = true
  const barcode = await TriggerCSTReaderWithCargoType(readerType)
  isReading.value = false
  if (!barcode || READ_FAILURES.includes(barcode.toUpperCase())) showError(t('V3.cargo_id.read_failed'))
  else cargoId.value = barcode
}

async function submit() {
  isSaving.value = true
  const result = await BuildCargoID(cargoId.value.trim())
  isSaving.value = false
  if (!result.confirm) {
    showError(t('V3.cargo_id.failed'), result.message)
    return
  }
  isCargoIdDialogVisible.value = false
  showSuccess(t('V3.cargo_id.done'))
}
</script>

<style lang="scss" scoped>
.v3-cargo-dialog__form {
  display: flex;
  flex-direction: column;
  gap: var(--v3-gap);
  margin-bottom: var(--v3-gap);
}

.v3-cargo-dialog__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--v3-gap-sm);
}

.v3-cargo-dialog__submit {
  margin-left: auto;
}
</style>
