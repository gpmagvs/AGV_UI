<template>
  <div class="v3-root v3-shell">
    <div class="v3-shell__top">
      <V3Header />
      <V3NoticeArea />
    </div>

    <main class="v3-shell__main">
      <V3ActiveAlarm class="v3-shell__alarm" />
      <div class="v3-shell__view">
        <router-view />
      </div>
    </main>

    <V3SideRail class="v3-shell__rail" />

    <HostMessageDisplay class="host-message-display-home-view" />
    <V3CargoIdDialog />
    <Login ref="loginDialog" />
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import HostMessageDisplay from '@/components/HostMessageDisplay.vue'
import Login from '@/components/Login.vue'
import V3ActiveAlarm from '@/components/v3/alarm/V3ActiveAlarm.vue'
import V3Header from '@/components/v3/layout/V3Header.vue'
import V3SideRail from '@/components/v3/layout/V3SideRail.vue'
import V3NoticeArea from '@/components/v3/notice/V3NoticeArea.vue'
import V3CargoIdDialog from '@/components/v3/operator/V3CargoIdDialog.vue'
import { startBatteryCollection } from '@/composables/v3/useBatteries'
import { useEngineerAccess, useEngineerAccessGuard } from '@/composables/v3/useEngineerAccess'
import { useLegacyBridge } from '@/composables/v3/useLegacyBridge'
import '@/styles/v3.scss'

useLegacyBridge()
useEngineerAccessGuard()
startBatteryCollection()

const { loginRequestCount } = useEngineerAccess()
const loginDialog = ref(null)
watch(loginRequestCount, () => loginDialog.value?.Show())
</script>

<style lang="scss" scoped>
@use '@/styles/v3-mixins' as v3;

.v3-shell {
  display: grid;
  grid-template-areas:
    'top top'
    'main rail';
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) var(--v3-rail-width);
  height: 100%;
  overflow: hidden;

  @include v3.narrow {
    grid-template-areas:
      'top'
      'main'
      'rail';
    grid-template-rows: auto minmax(0, 1fr) auto;
    grid-template-columns: minmax(0, 1fr);
  }
}

.v3-shell__top {
  grid-area: top;
  min-width: 0;
}

.v3-shell__main {
  display: flex;
  grid-area: main;
  flex-direction: column;
  gap: var(--v3-gap);
  min-width: 0;
  min-height: 0;
  padding: var(--v3-gap);
}

.v3-shell__alarm {
  flex: 0 0 auto;
}

.v3-shell__view {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}

.v3-shell__rail {
  grid-area: rail;
}
</style>
