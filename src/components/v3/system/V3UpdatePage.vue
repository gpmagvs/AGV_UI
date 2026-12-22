<template>
  <div class="v3-update">
    <V3Card :title="$t('V3.system.update')">
      <template #extra>
        <span class="v3-update__version">{{ $t('V3.update.current') }} <strong>{{ vehicleVersion || '—' }}</strong></span>
      </template>

      <label class="v3-update__drop" :class="{ 'is-over': isDragOver, 'is-disabled': isBusy }" @dragover.prevent="isDragOver = true"
        @dragleave="isDragOver = false" @drop.prevent="handleDrop">
        <input ref="fileInput" type="file" accept=".zip" :disabled="isBusy" @change="handleInput" />
        <i class="bi bi-file-earmark-zip" aria-hidden="true"></i>
        <strong>{{ file ? file.name : $t('V3.update.choose') }}</strong>
        <span>{{ file ? formatMegabytes(file.size / 1024 / 1024) : $t('V3.update.choose_hint') }}</span>
      </label>

      <div v-if="view" class="v3-update__status" :class="`v3-tone-${view.tone}`" role="status">
        <i class="bi" :class="[view.icon, { 'is-spinning': status === 'restarting' }]" aria-hidden="true"></i>
        <div>
          <strong>{{ view.title }}</strong>
          <span v-if="view.detail">{{ view.detail }}</span>
          <V3Meter v-if="status === 'uploading'" :label="view.title" :percent="progress" />
        </div>
      </div>

      <V3Button variant="primary" icon="bi-upload" large :disabled="!file" :loading="isBusy" @click="upload">{{ $t('V3.update.start') }}</V3Button>
    </V3Card>

    <V3Card :title="$t('V3.update.notes')">
      <ul class="v3-update__notes">
        <li v-for="number in NOTE_COUNT" :key="number">{{ $t(`V3.update.note_${number}`) }}</li>
      </ul>
    </V3Card>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import V3Button from '@/components/v3/base/V3Button.vue'
import V3Card from '@/components/v3/base/V3Card.vue'
import V3Meter from '@/components/v3/base/V3Meter.vue'
import { useSystemUpdate } from '@/composables/v3/useSystemUpdate'
import { useVersions } from '@/composables/v3/useVersions'
import { formatMegabytes } from '@/utils/v3Format'

const NOTE_COUNT = 3

const { t } = useI18n({ useScope: 'global' })
const { vehicleVersion } = useVersions()
const { status, progress, message, file, isBusy, selectFile, upload } = useSystemUpdate()

const fileInput = ref(null)
const isDragOver = ref(false)

const view = computed(() => ({
  uploading: { tone: 'info', icon: 'bi-upload', title: t('V3.update.uploading', { percent: progress.value }) },
  restarting: { tone: 'warn', icon: 'bi-arrow-repeat', title: t('V3.update.restarting'), detail: t('V3.update.restarting_hint') },
  done: { tone: 'ok', icon: 'bi-check-circle-fill', title: t('V3.update.done'), detail: message.value },
  failed: { tone: 'danger', icon: 'bi-x-octagon-fill', title: t('V3.update.failed'), detail: message.value }
}[status.value]))

function handleDrop(event) {
  isDragOver.value = false
  selectFile(event.dataTransfer.files[0])
}

/** 清空輸入框，才能再次選擇同一個檔案 */
function handleInput() {
  selectFile(fileInput.value.files[0])
  fileInput.value.value = ''
}
</script>

<style lang="scss" scoped>
.v3-update {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr));
  align-items: start;
  gap: var(--v3-gap);
}

.v3-update__version {
  color: var(--v3-text-muted);
  font-size: var(--v3-font-xs);

  strong {
    color: var(--v3-text);
    font-size: var(--v3-font-sm);
  }
}

.v3-update__drop {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 190px;
  padding: var(--v3-gap-lg);
  border: 2px dashed var(--v3-line);
  border-radius: var(--v3-radius);
  background: var(--v3-surface-sunken);
  text-align: center;
  cursor: pointer;

  input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  .bi {
    color: var(--v3-accent);
    font-size: 40px;
    line-height: 1;
  }

  strong {
    overflow-wrap: anywhere;
    font-size: var(--v3-font-md);
  }

  span {
    color: var(--v3-text-muted);
    font-size: var(--v3-font-xs);
  }

  &.is-over,
  &:focus-within {
    border-color: var(--v3-accent);
    background: var(--v3-accent-soft);
  }

  &.is-disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
}

.v3-update__status {
  display: flex;
  align-items: flex-start;
  gap: var(--v3-gap);
  padding: 12px 14px;
  border-radius: 6px;
  background: var(--tone-soft);

  > .bi {
    color: var(--tone);
    font-size: 24px;
    line-height: 1.1;
  }

  > div {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  strong {
    color: var(--tone);
  }

  span {
    overflow-wrap: anywhere;
    white-space: pre-line;
  }
}

.v3-update__notes {
  margin: 0;
  padding-left: 20px;

  li {
    list-style: disc;
  }

  li + li {
    margin-top: 8px;
  }
}

.is-spinning {
  animation: v3-update-spin 1s linear infinite;
}

@keyframes v3-update-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
