<template>
  <div class="v3-meter" :class="`v3-tone-${tone}`" role="meter" :aria-label="label" aria-valuemin="0" aria-valuemax="100"
    :aria-valuenow="Math.round(percent)">
    <span class="v3-meter__fill" :style="{ transform: `scaleX(${Math.min(100, Math.max(0, percent)) / 100})` }"></span>
  </div>
</template>

<script setup>
defineProps({
  label: { type: String, required: true },
  percent: { type: Number, required: true },
  tone: { type: String, default: 'info' }
})
</script>

<style lang="scss" scoped>
.v3-meter {
  height: 10px;
  overflow: hidden;
  border-radius: 5px;
  background: var(--v3-bg);
}

.v3-meter__fill {
  display: block;
  height: 100%;
  background: var(--tone);
  transform-origin: left;
  transition: transform 0.3s ease;
}
</style>
