<template>
  <div v-if="currentSection" class="v3-section">
    <V3Tabs v-if="groupSections.length > 1" appearance="secondary" :label="$t(currentGroup.labelKey)" :items="sectionTabs"
      :active-id="currentSection.id" @select="goToSection" />
    <V3SectionHost class="v3-section__content" :section-id="currentSection.id" />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import V3Tabs from '@/components/v3/base/V3Tabs.vue'
import V3SectionHost from '@/components/v3/section/V3SectionHost.vue'
import { useSectionGuard, useSections } from '@/composables/v3/useSections'

const { t } = useI18n({ useScope: 'global' })
const { groupSections, currentGroup, currentSection, goToSection } = useSections()
useSectionGuard()

const sectionTabs = computed(() => groupSections.value.map(({ id, labelKey }) => ({ id, label: t(labelKey) })))
</script>

<style lang="scss" scoped>
.v3-section {
  display: flex;
  flex-direction: column;
  gap: var(--v3-gap-sm);
  height: 100%;
  min-height: 0;
}

.v3-section__content {
  flex: 1 1 auto;
}
</style>
