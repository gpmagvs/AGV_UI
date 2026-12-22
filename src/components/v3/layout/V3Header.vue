<template>
  <header ref="header" class="v3-header">
    <V3VehicleBadge class="v3-header__vehicle" />
    <V3MainNav ref="mainNav" class="v3-header__nav" />
    <div class="v3-header__tools">
      <V3NotificationButton />
      <V3Button class="v3-header__language" variant="quiet" @click="toggleLanguage">{{ nextLanguageLabel }}</V3Button>
      <V3AccountButton />
    </div>
  </header>
</template>

<script setup>
import { ref } from 'vue'
import V3Button from '@/components/v3/base/V3Button.vue'
import V3AccountButton from './V3AccountButton.vue'
import V3MainNav from './V3MainNav.vue'
import V3NotificationButton from './V3NotificationButton.vue'
import V3VehicleBadge from './V3VehicleBadge.vue'
import { useFittingLayout } from '@/composables/v3/useFittingLayout'
import { useLanguage } from '@/composables/v3/useLanguage'

const { nextLanguageLabel, toggleLanguage } = useLanguage()

const header = ref(null)
const mainNav = ref(null)

/** 先縮小導航間距，再收起圖示，仍放不下才讓導航獨立一列 */
useFittingLayout(header, {
  layouts: ['regular', 'compact', 'text-only', 'stacked'],
  isFitting: () => {
    const nav = mainNav.value.$el
    return nav.scrollWidth <= nav.clientWidth
  }
})
</script>

<style lang="scss" scoped>
.v3-header {
  display: flex;
  align-items: center;
  gap: var(--v3-gap);
  min-height: var(--v3-header-height);
  padding: 4px var(--v3-gap);
  border-bottom: 1px solid var(--v3-line);
  background: var(--v3-surface);
}

.v3-header__vehicle {
  flex: 0 0 auto;
  max-width: 240px;
}

.v3-header__nav {
  flex: 1 1 0;
}

.v3-header__tools {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}

.v3-header__language {
  padding: 0 10px;
}

.v3-header[data-layout='compact'],
.v3-header[data-layout='text-only'] {
  --v3-tab-padding: 8px;
}

.v3-header[data-layout='text-only'] {
  --v3-tab-icon-display: none;
}

.v3-header[data-layout='stacked'] {
  --v3-tab-padding: 12px;

  flex-wrap: wrap;

  /* 縮短車號區塊，不讓右側按鈕被擠到下一列 */
  .v3-header__vehicle {
    flex: 1 1 0;
  }

  .v3-header__nav {
    flex-basis: 100%;
    order: 3;
  }
}
</style>
