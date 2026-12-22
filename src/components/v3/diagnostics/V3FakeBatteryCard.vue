<template>
  <V3Card :title="$t('V3.battery.view_fake')">
    <p class="v3-fake__warning"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>{{ $t('V3.battery.fake_warning') }}</p>
    <V3ActionRow icon="bi-toggle-on" :title="$t('V3.battery.fake_enable')" :description="$t('V3.battery.fake_enable_hint')">
      <V3ModeSwitch :label="$t('V3.battery.fake_enable')" :model-value="form.enable" :options="ENABLE_OPTIONS" @request-change="form.enable = $event" />
    </V3ActionRow>
    <div class="v3-fake__fields">
      <label>
        <span>{{ $t('V3.battery.item_Level') }} (%)</span>
        <el-input-number v-model="form.level" size="large" :min="0" :max="100" :precision="0" />
      </label>
      <label>
        <span>{{ $t('V3.battery.voltage') }} (mV)</span>
        <el-input-number v-model="form.voltage" size="large" :min="0" :max="65535" :step="100" :precision="0" />
      </label>
    </div>
    <fieldset class="v3-fake__errors">
      <legend>{{ $t('V3.battery.fake_errors', { code: errorCode }) }}</legend>
      <label v-for="flag in BATTERY_ERROR_FLAGS" :key="flag">
        <input v-model="selectedFlags" type="checkbox" :value="flag" />
        <span>{{ $t(`V3.battery.error_${flag}`) }}</span>
      </label>
    </fieldset>
    <V3Button class="v3-fake__submit" variant="primary" large :loading="isSubmitting" @click="submit">{{ $t('V3.battery.fake_apply') }}</V3Button>
  </V3Card>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { BatteryAPI } from '@/api/VMSAPI'
import V3ActionRow from '@/components/v3/base/V3ActionRow.vue'
import V3Button from '@/components/v3/base/V3Button.vue'
import V3Card from '@/components/v3/base/V3Card.vue'
import V3ModeSwitch from '@/components/v3/base/V3ModeSwitch.vue'
import { BATTERY_ERROR_FLAGS } from '@/constants/v3Diagnostics'

const ENABLE_OPTIONS = [
  { value: false, label: 'OFF' },
  { value: true, label: 'ON' }
]

const { t } = useI18n({ useScope: 'global' })
const form = reactive({ enable: false, level: 50, voltage: 25000 })
const selectedFlags = ref([])
const errorCode = computed(() => selectedFlags.value.reduce((sum, flag) => sum + flag, 0))
const isSubmitting = ref(false)

/** 失敗時 axios 攔截器已顯示錯誤 */
async function submit() {
  isSubmitting.value = true
  try {
    await BatteryAPI.SetupFakeBattery({ enable: form.enable, level: form.level ?? 0, voltage: form.voltage ?? 0, errorCode: errorCode.value })
    ElMessage.success(t(form.enable ? 'V3.battery.fake_on' : 'V3.battery.fake_off'))
  } catch (error) {
    console.error('[v3] 假電池設定失敗', error)
  } finally {
    isSubmitting.value = false
  }
}
</script>

<style lang="scss" scoped>
.v3-fake__warning {
  margin: 0;
  padding: 10px 12px;
  border-radius: 6px;
  background: var(--v3-warn-soft);
  color: var(--v3-warn);
  font-weight: 600;

  .bi {
    margin-right: 8px;
  }
}

.v3-fake__fields {
  display: flex;
  flex-wrap: wrap;
  gap: var(--v3-gap) var(--v3-gap-lg);

  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
}

.v3-fake__errors {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 0 var(--v3-gap);
  margin: 0;
  padding: 0;
  border: 0;

  /* 全域樣式讓 legend 浮動，會佔用第一格 */
  legend {
    float: none;
    grid-column: 1 / -1;
    margin: 0;
    color: var(--v3-text-muted);
    font-size: var(--v3-font-sm);
  }

  label {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: var(--v3-touch);
  }

  input {
    width: 22px;
    height: 22px;
    accent-color: var(--v3-accent);
  }
}

.v3-fake__submit {
  align-self: flex-start;
}
</style>
