<template>
  <div class="v3-flow" :class="`v3-tone-${battery.tone}`">
    <div class="v3-flow__end" :class="{ 'is-active': battery.isCharging }">
      <i class="bi bi-plug-fill" aria-hidden="true"></i>
      <span>{{ $t('V3.battery.charger') }}</span>
      <strong>{{ battery.chargeAmp }} A</strong>
    </div>
    <span class="v3-flow__wire" :class="{ 'is-active': battery.isCharging }" aria-hidden="true"></span>

    <div class="v3-flow__battery">
      <span class="v3-flow__fill" :style="{ transform: `scaleY(${battery.level / 100})` }"></span>
      <span class="v3-flow__level">{{ battery.level }}<small>%</small></span>
    </div>

    <span class="v3-flow__wire" :class="{ 'is-active': battery.isDischarging }" aria-hidden="true"></span>
    <div class="v3-flow__end" :class="{ 'is-active': battery.isDischarging }">
      <i class="bi bi-truck-front-fill" aria-hidden="true"></i>
      <span>{{ $t('V3.battery.load') }}</span>
      <strong>{{ battery.dischargeAmp }} A</strong>
      <small>{{ battery.loadWatt }} W</small>
    </div>
  </div>
</template>

<script setup>
/** 充電器 → 電池 → 車輛負載；有電流的一段才會流動 */
defineProps({
  battery: { type: Object, required: true }
})
</script>

<style lang="scss" scoped>
.v3-flow {
  display: grid;
  grid-template-columns: minmax(72px, auto) 1fr 112px 1fr minmax(72px, auto);
  align-items: center;
  gap: var(--v3-gap-sm);
  padding: var(--v3-gap-sm) 0 var(--v3-gap);
}

.v3-flow__end {
  display: flex;
  flex-direction: column;
  align-items: center;
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
  line-height: 1.4;

  .bi {
    font-size: 28px;
    line-height: 1.2;
  }

  strong {
    font-size: var(--v3-font-md);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  &.is-active .bi,
  &.is-active strong {
    color: var(--v3-accent);
  }
}

.v3-flow__wire {
  height: 4px;
  background: var(--v3-line);

  &.is-active {
    background: repeating-linear-gradient(90deg, var(--v3-accent) 0 10px, var(--v3-accent-soft) 10px 20px);
    background-size: 20px 100%;
    animation: v3-flow-move 0.8s linear infinite;
  }
}

.v3-flow__battery {
  position: relative;
  display: grid;
  height: 148px;
  margin-top: 8px;
  border: 3px solid var(--v3-text);
  border-radius: 12px;
  background: var(--v3-surface);
  place-items: center;

  &::before {
    position: absolute;
    top: -11px;
    left: calc(50% - 18px);
    width: 36px;
    height: 8px;
    border-radius: 3px 3px 0 0;
    background: var(--v3-text);
    content: '';
  }
}

.v3-flow__fill {
  position: absolute;
  inset: 4px;
  border-radius: 6px;
  background: var(--tone);
  opacity: 0.28;
  transform-origin: bottom;
  transition: transform 0.4s ease;
}

.v3-flow__level {
  position: relative;
  font-size: 36px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1;

  small {
    font-size: 0.5em;
  }
}

@keyframes v3-flow-move {
  to {
    background-position: 20px 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .v3-flow__wire.is-active {
    animation: none;
  }
}
</style>
