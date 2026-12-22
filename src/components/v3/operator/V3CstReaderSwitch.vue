<template>
  <div class="v3-reader">
    <span class="v3-reader__label">{{ $t('cargo_id_read') }}</span>
    <V3ModeSwitch class="v3-reader__switch" :label="$t('cargo_id_read')" :model-value="isReaderEnabled"
      :options="options" :loading="isSaving" @request-change="setReaderEnabled" />
  </div>
</template>

<script setup>
import V3ModeSwitch from '@/components/v3/base/V3ModeSwitch.vue'
import { useCstReaderSetting } from '@/composables/v3/useCstReaderSetting'

const { isReaderEnabled, isSaving, setReaderEnabled } = useCstReaderSetting()
const options = [
  { value: false, label: 'OFF' },
  { value: true, label: 'ON' }
]
</script>

<style lang="scss" scoped>
.v3-reader {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--v3-gap);
}

.v3-reader__label {
  color: var(--v3-text-muted);
  font-size: var(--v3-font-sm);
}

.v3-reader__switch {
  width: 140px;
}
</style>
