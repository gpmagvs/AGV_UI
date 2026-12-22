<template>
  <section class="v3-health" :class="`v3-tone-${summary.tone}`">
    <div class="v3-health__summary" role="status">
      <i class="bi" :class="summary.icon" aria-hidden="true"></i>
      <div>
        <h2>{{ summary.title }}</h2>
        <p>{{ summary.detail }}</p>
      </div>
    </div>
    <div class="v3-health__checks" :class="{ 'is-stale': isDisconnected }">
      <component :is="isLinked(check) ? 'button' : 'div'" v-for="check in checks" :key="check.id" :type="isLinked(check) ? 'button' : undefined"
        class="v3-health__check" :class="`v3-tone-${check.tone}`" @click="isLinked(check) && goToSection(check.sectionId)">
        <i class="bi v3-health__icon" :class="check.icon" aria-hidden="true"></i>
        <span class="v3-health__text">
          <span class="v3-health__label">{{ check.label }}</span>
          <strong>{{ check.detail }}</strong>
        </span>
        <i v-if="isLinked(check)" class="bi bi-chevron-right v3-health__link" aria-hidden="true"></i>
      </component>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBackendConnection } from '@/composables/v3/useBackendConnection'
import { useSections } from '@/composables/v3/useSections'
import { useVehicleHealth } from '@/composables/v3/useVehicleHealth'

const { t } = useI18n({ useScope: 'global' })
const { isDisconnected, hasReceivedStatus } = useBackendConnection()
const { checks, issueCount, unknownCount, overallTone } = useVehicleHealth()
const { goToSection } = useSections()

const isLinked = ({ sectionId }) => !!sectionId

/** 斷線、尚無資料或部分項目沒有資料時，不可顯示「全部正常」 */
const summary = computed(() => {
  if (isDisconnected.value) return { tone: 'danger', icon: 'bi-cloud-slash', title: t('V3.health.stale'), detail: t('V3.health.stale_hint') }
  if (!hasReceivedStatus.value) return { tone: 'neutral', icon: 'bi-hourglass-split', title: t('V3.health.waiting'), detail: t('V3.health.waiting_hint') }
  if (issueCount.value) {
    return {
      tone: overallTone.value,
      icon: 'bi-exclamation-triangle-fill',
      title: t('V3.health.issues', { count: issueCount.value }),
      detail: t('V3.health.issues_hint')
    }
  }
  if (unknownCount.value) {
    return { tone: 'neutral', icon: 'bi-question-circle-fill', title: t('V3.health.no_issue'), detail: t('V3.health.unknown_hint', { count: unknownCount.value }) }
  }
  return { tone: 'ok', icon: 'bi-check-circle-fill', title: t('V3.health.all_normal'), detail: t('V3.health.all_normal_hint') }
})
</script>

<style lang="scss" scoped>
@use '@/styles/v3-mixins' as v3;

.v3-health {
  display: flex;
  flex-wrap: wrap;
  gap: var(--v3-gap-lg);
  padding: var(--v3-gap-lg);
  border-radius: var(--v3-radius);
  background: var(--v3-surface);
}

.v3-health__summary {
  display: flex;
  flex: 1 1 220px;
  align-items: center;
  gap: var(--v3-gap);

  > .bi {
    color: var(--tone);
    font-size: 48px;
    line-height: 1;
  }

  h2 {
    margin: 0;
    font-size: var(--v3-font-lg);
    font-weight: 700;
    line-height: 1.3;
  }

  p {
    margin: 0;
    color: var(--v3-text-muted);
    font-size: var(--v3-font-xs);
  }
}

.v3-health__checks {
  display: grid;
  flex: 4 1 480px;
  /* 一列最多四格，八項檢查剛好兩列 */
  grid-template-columns: repeat(auto-fill, minmax(min(100%, max(150px, 22%)), 1fr));
  gap: var(--v3-gap-sm);

  @include v3.narrow {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  &.is-stale {
    opacity: 0.55;
  }
}

.v3-health__check {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  min-height: 60px;
  padding: 8px 10px;
  border: 0;
  border-radius: 6px;
  background: var(--tone-soft);
  color: var(--v3-text);
  text-align: left;
}

button.v3-health__check {
  touch-action: manipulation;

  &:focus-visible {
    outline: 3px solid var(--v3-accent);
    outline-offset: 2px;
  }
}

.v3-health__icon {
  color: var(--tone);
  font-size: 22px;
  line-height: 1;
}

.v3-health__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  line-height: 1.35;

  strong {
    overflow-wrap: anywhere;
    color: var(--tone);
    font-size: var(--v3-font-sm);
  }
}

.v3-health__label {
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);
}

.v3-health__link {
  color: var(--v3-text-muted);
  font-size: 14px;
}
</style>
