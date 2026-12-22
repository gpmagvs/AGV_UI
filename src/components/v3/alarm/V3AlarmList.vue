<template>
  <ul class="v3-alarm-list" :aria-label="label">
    <li v-for="alarm in alarms" :key="alarm.code" class="v3-alarm-list__item"
      :class="alarm.isWarning ? 'v3-tone-warn' : 'v3-tone-danger'">
      <i class="bi" :class="alarm.isWarning ? 'bi-exclamation-triangle-fill' : 'bi-x-octagon-fill'" aria-hidden="true"></i>
      <span class="v3-alarm-list__code">{{ alarm.code }}</span>
      <span class="v3-alarm-list__text">{{ alarm.text }}</span>
      <time class="v3-alarm-list__time">{{ alarm.time }}</time>
    </li>
  </ul>
</template>

<script setup>
defineProps({
  label: { type: String, required: true },
  /** [{ code, isWarning, text, time }] */
  alarms: { type: Array, required: true }
})
</script>

<style lang="scss" scoped>
.v3-alarm-list {
  margin: 0;
  padding: 0;
  overflow-y: auto;
  border: 1px solid var(--v3-line);
  border-radius: var(--v3-radius);
  background: var(--v3-surface);
  box-shadow: 0 8px 24px rgb(22 32 43 / 24%);
  list-style: none;
}

.v3-alarm-list__item {
  display: flex;
  align-items: center;
  gap: var(--v3-gap);
  min-height: 52px;
  padding: 8px 16px;
  color: var(--v3-text);
  font-size: var(--v3-font-md);

  & + & {
    border-top: 1px solid var(--v3-line);
  }

  .bi,
  .v3-alarm-list__code {
    color: var(--tone);
  }
}

.v3-alarm-list__code {
  min-width: 3em;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}

.v3-alarm-list__text {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
  line-height: 1.3;
}

.v3-alarm-list__time {
  flex-shrink: 0;
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
  font-variant-numeric: tabular-nums;
}
</style>
