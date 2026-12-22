<template>
  <section class="v3-main-status" :class="`v3-tone-${statusView.tone}`" role="status">
    <p class="v3-main-status__label">{{ statusView.label }}</p>
    <p v-if="statusView.code" class="v3-main-status__code">{{ statusView.code }}</p>
  </section>
</template>

<script setup>
import { useStatusView } from '@/composables/v3/useStatusView'

const { statusView } = useStatusView()
</script>

<style lang="scss" scoped>
.v3-main-status {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 0;
  padding: var(--v3-gap-lg);
  border-radius: var(--v3-radius);
  background: var(--tone-soft);
  color: var(--tone);
  text-align: center;
}

.v3-main-status__label {
  margin: 0;
  font-size: var(--v3-font-hero);
  font-weight: 700;
  line-height: 1.1;
}

.v3-main-status__code {
  margin: 0;
  font-size: var(--v3-font-md);
  font-weight: 600;
}
</style>
