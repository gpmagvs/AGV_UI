<template>
  <AlarmWarningTable />
</template>

<script setup>
import { onMounted } from 'vue'
import AlarmWarningTable from '@/components/AlarmWarningTable.vue'
import { useLanguage } from '@/composables/v3/useLanguage'

const { publishLanguage } = useLanguage()

/** 異常表以事件取得語系，掛載後補發一次目前語系 */
onMounted(publishLanguage)
</script>
