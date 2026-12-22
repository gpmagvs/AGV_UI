<template>
  <V3Tabs :label="$t('V3.header.main_nav')" :items="items" :active-id="activeId" dense @select="select" />
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import V3Tabs from '@/components/v3/base/V3Tabs.vue'
import { useActiveAlarms } from '@/composables/v3/useActiveAlarms'
import { useEngineerAccess } from '@/composables/v3/useEngineerAccess'
import { useSections } from '@/composables/v3/useSections'
import { V3_ROUTE } from '@/constants/v3Pages'

const route = useRoute()
const router = useRouter()
const { t } = useI18n({ useScope: 'global' })
const { activeAlarms } = useActiveAlarms()
const { isGod } = useEngineerAccess()
const { operationGroups, engineerGroups, currentGroup, goToGroup } = useSections()

const toItem = ({ id, labelKey, icon }) => ({ id, label: t(labelKey), icon })
const operatorItems = computed(() => [
  { id: V3_ROUTE.OPERATOR, label: t('V3.header.home'), icon: 'bi-house' },
  ...operationGroups.value.map(toItem),
  { id: V3_ROUTE.ALARM, label: t('abnormal-record'), icon: 'bi-list-ul', count: activeAlarms.value.length }
])
/** 以 GOD 登入後才出現，接在操作頁之後，操作頁的位置不變 */
const engineerItems = computed(() => engineerGroups.value.map((group, index) => ({ ...toItem(group), hasDivider: index === 0 })))
const items = computed(() => (isGod.value ? [...operatorItems.value, ...engineerItems.value] : operatorItems.value))
const activeId = computed(() => currentGroup.value?.id ?? String(route.name ?? ''))

function select(id) {
  if (id === V3_ROUTE.OPERATOR || id === V3_ROUTE.ALARM) router.push({ name: id })
  else goToGroup(id)
}
</script>
