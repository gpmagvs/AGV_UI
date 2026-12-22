<template>
  <div class="v3-section-host" :class="{ 'is-plain': entry.isPlain }">
    <div class="v3-section-host__content" :style="{ minHeight: entry.minHeight }">
      <component :is="entry.component" :key="sectionId" v-bind="sectionProps" />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useEngineerAccess } from '@/composables/v3/useEngineerAccess'
import { SECTION_COMPONENTS } from './sectionComponents'

const props = defineProps({
  sectionId: { type: String, required: true }
})

const { isGod } = useEngineerAccess()
const entry = computed(() => SECTION_COMPONENTS[props.sectionId])
const sectionProps = computed(() => entry.value.resolveProps?.({ isGod: isGod.value }) ?? {})
</script>

<style lang="scss" scoped>
.v3-section-host {
  min-width: 0;
  min-height: 0;
  overflow: auto;
  border-radius: var(--v3-radius);
  background: var(--v3-surface);
}

/* 內容自行以卡片分區，不需要外框 */
.is-plain {
  border-radius: 0;
  background: transparent;

  .v3-section-host__content {
    padding: 0;
  }
}

.v3-section-host__content {
  /* 既有元件以 height: 100% 撐滿，需有明確高度 */
  height: 100%;
  padding: var(--v3-gap-sm);
}
</style>
