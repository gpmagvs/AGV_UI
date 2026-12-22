<template>
  <aside class="v3-rail" :aria-label="$t('V3.command.panel')">
    <V3RailStatus class="v3-rail__status" />
    <V3DeviceConnections class="v3-rail__devices" />
    <V3ActionPanel class="v3-rail__actions" />
    <V3EmoDock class="v3-rail__emo" />
  </aside>
</template>

<script setup>
import V3ActionPanel from '@/components/v3/operator/V3ActionPanel.vue'
import V3DeviceConnections from './V3DeviceConnections.vue'
import V3EmoDock from './V3EmoDock.vue'
import V3RailStatus from './V3RailStatus.vue'
</script>

<style lang="scss" scoped>
@use '@/styles/v3-mixins' as v3;

.v3-rail {
  display: flex;
  flex-direction: column;
  gap: var(--v3-gap);
  min-height: 0;
  padding: var(--v3-gap);
  border-left: 1px solid var(--v3-line);
  background: var(--v3-surface);

  @include v3.narrow {
    flex-flow: row wrap;
    align-items: center;
    border-top: 1px solid var(--v3-line);
    border-left: 0;
  }

  /* 高度不足時連線狀態移到 EMO 左側，讓操作按鈕全部看得到 */
  @include v3.short-landscape {
    display: grid;
    grid-template-areas:
      'status status'
      'actions actions'
      'devices emo';
    grid-template-rows: auto minmax(0, 1fr) auto;
    grid-template-columns: 80px minmax(0, 1fr);
    align-items: center;
  }
}

.v3-rail__status {
  flex: 0 0 auto;
  grid-area: status;

  /* 窄螢幕與連線狀態合佔一整列，操作按鈕與 EMO 排在下一列 */
  @include v3.narrow {
    flex: 1 1 50%;
  }
}

.v3-rail__devices {
  flex: 0 0 auto;
  grid-area: devices;

  @include v3.narrow {
    flex: 1 1 calc(50% - var(--v3-gap));
    align-self: stretch;
  }
}

.v3-rail__actions {
  flex: 1 1 auto;
  grid-area: actions;
  align-self: stretch;
  min-height: 0;
  overflow-y: auto;

  @include v3.narrow {
    flex-basis: 0;
  }
}

.v3-rail__emo {
  flex: 0 0 auto;
  grid-area: emo;
}
</style>
