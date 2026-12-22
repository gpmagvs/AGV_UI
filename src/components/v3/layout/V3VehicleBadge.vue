<template>
  <div v-click-outside="close" class="v3-vehicle" @keydown.esc="close">
    <button type="button" class="v3-vehicle__button" :aria-expanded="isExpanded" @click="isExpanded = !isExpanded">
      <span class="v3-vehicle__name">{{ vehicleName }}</span>
      <span class="v3-vehicle__detail">
        <span class="v3-vehicle__connection" :class="`v3-tone-${connection.tone}`">
          <span class="v3-vehicle__dot" aria-hidden="true"></span>
          {{ $t(connection.labelKey) }}
        </span>
        <span class="v3-vehicle__version">{{ vehicleVersion || '—' }}</span>
      </span>
    </button>
    <V3VersionList v-if="isExpanded" class="v3-vehicle__versions" :versions="versions" />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ClickOutside as vClickOutside } from 'element-plus'
import V3VersionList from './V3VersionList.vue'
import { CONNECTION, useBackendConnection } from '@/composables/v3/useBackendConnection'
import { useVehicleStatus } from '@/composables/v3/useVehicleStatus'
import { useVersions } from '@/composables/v3/useVersions'

const CONNECTION_VIEW = {
  [CONNECTION.CONNECTING]: { tone: 'warn', labelKey: 'V3.connection.connecting' },
  [CONNECTION.CONNECTED]: { tone: 'ok', labelKey: 'V3.connection.connected' },
  [CONNECTION.DISCONNECTED]: { tone: 'danger', labelKey: 'V3.connection.disconnected' }
}

const { t } = useI18n({ useScope: 'global' })
const { vehicleName } = useVehicleStatus()
const { connectionState } = useBackendConnection()
const { vehicleVersion, uiVersion } = useVersions()
const connection = computed(() => CONNECTION_VIEW[connectionState.value])
const versions = computed(() => [
  { id: 'vehicle', label: t('V3.system.version'), version: vehicleVersion.value },
  { id: 'ui', label: t('V3.system.ui_version'), version: uiVersion.value }
])

const isExpanded = ref(false)
function close() {
  isExpanded.value = false
}
</script>

<style lang="scss" scoped>
@use '@/styles/v3-mixins' as v3;

.v3-vehicle {
  position: relative;
  min-width: 0;
}

.v3-vehicle__button {
  display: flex;
  flex-direction: column;
  justify-content: center;
  max-width: 100%;
  min-height: var(--v3-touch);
  padding: 0;
  border: 0;
  border-radius: var(--v3-radius);
  background: transparent;
  color: inherit;
  line-height: 1.25;
  text-align: left;
  touch-action: manipulation;

  &:focus-visible {
    outline: 3px solid var(--v3-accent);
    outline-offset: 2px;
  }
}

.v3-vehicle__name {
  @include v3.ellipsis;
  max-width: 100%;
  font-size: var(--v3-font-md);
  font-weight: 700;
}

.v3-vehicle__detail {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  font-size: var(--v3-font-xs);
  white-space: nowrap;
}

.v3-vehicle__connection {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
  color: var(--tone);
}

.v3-vehicle__version {
  @include v3.ellipsis;
  color: var(--v3-text-muted);
  font-variant-numeric: tabular-nums;
}

.v3-vehicle__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--tone);
}

.v3-vehicle__versions {
  position: absolute;
  /* 需高於內容區的異常列 */
  z-index: 30;
  top: calc(100% + 4px);
  left: 0;
}
</style>
