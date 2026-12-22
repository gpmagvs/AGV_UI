<template>
  <V3Card :title="$t('V3.battery.lock_title')">
    <V3ActionRow v-for="slot in slots" :key="slot.number" icon="bi-battery-half" :title="$t('V3.battery.name', { id: slot.number })"
      :description="slot.hasBattery ? `${slot.level}% · ${slot.lockLabel}` : slot.lockLabel">
      <div class="v3-lock__controls">
        <V3StatusBadge :tone="slot.tone">{{ slot.positionLabel }}</V3StatusBadge>
        <V3Button icon="bi-lock" :disabled="!slot.canLock || !!busyNumber" @click="setLocked(slot.number, true)">{{ $t('V3.battery.lock') }}</V3Button>
        <V3Button icon="bi-unlock" :disabled="!slot.canUnlock || !!busyNumber" @click="setLocked(slot.number, false)">{{ $t('V3.battery.unlock') }}</V3Button>
      </div>
    </V3ActionRow>
  </V3Card>
</template>

<script setup>
import V3ActionRow from '@/components/v3/base/V3ActionRow.vue'
import V3Button from '@/components/v3/base/V3Button.vue'
import V3Card from '@/components/v3/base/V3Card.vue'
import V3StatusBadge from '@/components/v3/base/V3StatusBadge.vue'
import { useBatteryLocks } from '@/composables/v3/useBatteryLocks'

const { slots, busyNumber, setLocked } = useBatteryLocks()
</script>

<style lang="scss" scoped>
.v3-lock__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--v3-gap-sm);
}
</style>
