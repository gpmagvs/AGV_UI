<template>
  <div class="v3-system-page">
    <V3ResourceCard class="v3-system-page__wide" />

    <V3Card :title="$t('V3.system.settings_group')">
      <V3ActionRow icon="bi-sliders" :title="$t('V3.system.settings')" :description="$t('V3.sys.settings_hint')">
        <V3Button @click="openSettings">{{ $t('V3.sys.open') }}</V3Button>
      </V3ActionRow>
      <V3ActionRow v-if="isCstReadable" icon="bi-upc-scan" :title="$t('cargo_id_read')" :description="$t('V3.sys.cargo_read_hint')">
        <V3ModeSwitch :label="$t('cargo_id_read')" :model-value="isReaderEnabled" :options="SWITCH_OPTIONS" :loading="isSaving"
          @request-change="setReaderEnabled" />
      </V3ActionRow>
      <V3ActionRow icon="bi-geo-alt" :title="$t('V3.system.localize')" :description="$t(isRunning ? 'V3.sys.localize_running' : 'V3.sys.localize_hint')">
        <V3Button :disabled="isRunning" @click="localizeWithCurrentTag">{{ $t('V3.sys.localize_action') }}</V3Button>
      </V3ActionRow>
      <V3ActionRow icon="bi-broadcast" :title="$t('V3.system.lidar')" :description="$t('V3.sys.lidar_hint')">
        <V3Button icon="bi-box-arrow-up-right" @click="openLidarWebsite">{{ $t('V3.sys.open') }}</V3Button>
      </V3ActionRow>
      <V3ActionRow icon="bi-fullscreen" :title="$t('V3.system.fullscreen')">
        <V3Button @click="toggleFullscreen">{{ $t('V3.sys.toggle') }}</V3Button>
      </V3ActionRow>
    </V3Card>

    <div class="v3-system-page__stack">
      <V3SafetyPlcCard v-if="isSafetyPlcShown" />
      <V3Card :title="$t('V3.sys.versions')">
        <V3MetricGrid min-width="150px">
          <V3MetricTile :label="$t('V3.system.version')" :value="vehicleVersion || '—'" />
          <V3MetricTile :label="$t('V3.system.ui_version')" :value="uiVersion || '—'" />
        </V3MetricGrid>
      </V3Card>
      <V3Card :title="$t('V3.system.power_group')">
        <V3ActionRow icon="bi-arrow-repeat" :title="$t('V3.system.restart')" :description="$t('V3.sys.restart_hint')">
          <V3Button @click="restartVehicleSystem">{{ $t('V3.sys.restart_action') }}</V3Button>
        </V3ActionRow>
        <V3ActionRow icon="bi-power" :title="$t('V3.system.shutdown')" :description="$t('V3.sys.shutdown_hint')">
          <V3Button variant="danger" @click="shutdownComputer">{{ $t('V3.sys.shutdown_action') }}</V3Button>
        </V3ActionRow>
      </V3Card>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { SystemSettingsStore } from '@/store'
import V3ActionRow from '@/components/v3/base/V3ActionRow.vue'
import V3Button from '@/components/v3/base/V3Button.vue'
import V3Card from '@/components/v3/base/V3Card.vue'
import V3MetricGrid from '@/components/v3/base/V3MetricGrid.vue'
import V3MetricTile from '@/components/v3/base/V3MetricTile.vue'
import V3ModeSwitch from '@/components/v3/base/V3ModeSwitch.vue'
import V3ResourceCard from './V3ResourceCard.vue'
import V3SafetyPlcCard from './V3SafetyPlcCard.vue'
import { useCstReaderSetting } from '@/composables/v3/useCstReaderSetting'
import { useSystemCommands } from '@/composables/v3/useSystemCommands'
import { useVehicleStatus } from '@/composables/v3/useVehicleStatus'
import { useVersions } from '@/composables/v3/useVersions'

const SWITCH_OPTIONS = [
  { value: false, label: 'OFF' },
  { value: true, label: 'ON' }
]

const { isRunning, isCstReadable } = useVehicleStatus()
const { vehicleVersion, uiVersion } = useVersions()
const { isReaderEnabled, isSaving, setReaderEnabled } = useCstReaderSetting()
const {
  openSettings, toggleFullscreen, openLidarWebsite, localizeWithCurrentTag, restartVehicleSystem, shutdownComputer
} = useSystemCommands()
const isSafetyPlcShown = computed(() => !!SystemSettingsStore.state.Settings.UI?.IsSaftyPPLCStatusDisplay)
</script>

<style lang="scss" scoped>
.v3-system-page {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr));
  align-items: start;
  gap: var(--v3-gap);
}

.v3-system-page__wide {
  grid-column: 1 / -1;
}

.v3-system-page__stack {
  display: flex;
  flex-direction: column;
  gap: var(--v3-gap);
}
</style>
