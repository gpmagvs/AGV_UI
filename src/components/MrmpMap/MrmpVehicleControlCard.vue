<template>
  <section class="vehicle-card" :class="stateTone">
    <header class="vehicle-head">
      <i class="state-dot"></i>
      <strong class="state-text">{{ subStateText }}</strong>
      <span class="chips">
        <span class="chip" :class="localizationOk ? 'ok' : 'bad'">{{ localizationOk ? '定位正常' : '定位異常' }}</span>
        <span class="chip" :class="isOnline ? 'warn' : ''">{{ isOnline ? 'ONLINE' : 'OFFLINE' }}</span>
        <span v-if="batteryLevel != null" class="chip" :class="batteryLevel <= 20 ? 'bad' : ''">
          <i class="bi bi-battery-half"></i>{{ batteryLevel }}%
        </span>
      </span>
    </header>

    <div class="vehicle-controls">
      <label class="auto-switch" :title="navigationActive ? '導航中無法切換' : ''">
        <span>自動模式</span>
        <el-switch
          :model-value="isAutoMode"
          :loading="switchingAuto"
          :disabled="navigationActive || isInitializing"
          inline-prompt
          active-text="Auto"
          inactive-text="Manual"
          @update:model-value="confirmAutoModeSwitch"
        />
      </label>
      <span class="control-buttons">
        <el-button v-if="isInitializing" size="small" type="warning" @click="cancelInitialize">取消初始化</el-button>
        <el-button v-else-if="needsInitialize" size="small" type="primary" :disabled="navigationActive" @click="initialize">
          初始化
        </el-button>
        <el-button v-if="hasAlarm" size="small" type="danger" plain :disabled="navigationActive" @click="resetAlarm">
          重置警報
        </el-button>
        <el-button v-if="isOnline" size="small" :disabled="navigationActive" :loading="switchingOnline" @click="confirmGoOffline">
          下線
        </el-button>
      </span>
    </div>

    <p v-if="isInitializing" class="vehicle-note">{{ initializingText || '初始化中…' }}</p>
    <ul v-if="!navigationActive && failedItems.length" class="readiness">
      <li v-for="item in failedItems" :key="item.key">
        <i class="bi bi-x-circle-fill"></i>
        <span>{{ item.message || item.label }}</span>
      </li>
    </ul>
    <p v-else-if="!navigationActive && readiness.length" class="vehicle-note ok">
      <i class="bi bi-check-circle-fill"></i>車輛可開始導航（硬體狀態於開始時檢查）
    </p>
  </section>
</template>

<script>
import { Initialize, CancelInitProcess, ResetAlarm, MODESwitcher } from '@/api/VMSAPI'
import { ElMessage } from 'element-plus'
import { AGVStatusStore, UserStore, DIOStore } from '@/store'

/** SICK loc_status 定位正常值（同後端 IsLocatingError 判斷）。 */
const SICK_LOCALIZATION_OK = 10

const SUB_STATE_TONES = {
  IDLE: 'tone-idle',
  RUN: 'tone-run',
  DOWN: 'tone-down',
  CHARGING: 'tone-run',
  INITIALIZING: 'tone-warn'
}

/** 路徑導航頁的車輛狀態與必要控制；初始化／模式切換沿用首頁同一組 API 與確認流程。 */
export default {
  name: 'MrmpVehicleControlCard',
  props: {
    /** 後端 navigation/status 的 readiness（不含硬體檢查）。 */
    readiness: { type: Array, default: () => [] },
    navigationActive: { type: Boolean, default: false }
  },
  emits: ['changed'],
  data() {
    return {
      switchingAuto: false,
      switchingOnline: false
    }
  },
  computed: {
    status() {
      return AGVStatusStore.getters.AGVStatus || {}
    },
    subState() {
      return String(this.status.SubState || '')
    },
    isInitializing() {
      return this.subState === 'Initializing'
    },
    needsInitialize() {
      return !this.isInitializing && (this.subState === '' || this.subState.toUpperCase() === 'DOWN' || !this.status.IsInitialized)
    },
    subStateText() {
      if (!this.subState) return '未連線'
      if (!this.status.IsInitialized && !this.isInitializing) return `${this.subState}・未初始化`
      return this.subState
    },
    stateTone() {
      if (!this.subState || (!this.status.IsInitialized && !this.isInitializing)) return 'tone-down'
      return SUB_STATE_TONES[this.subState.toUpperCase()] || 'tone-warn'
    },
    initializingText() {
      return this.status.InitializingStatusText || ''
    },
    isAutoMode() {
      return this.status.AutoMode == 1
    },
    isOnline() {
      return this.status.OnlineMode == 1
    },
    hasAlarm() {
      return (this.status.AlarmCodes || []).some((alarm) => alarm.Code != 0)
    },
    localizationOk() {
      return this.status.LocStatus === SICK_LOCALIZATION_OK
    },
    batteryLevel() {
      const level = this.status.BatteryStatus?.[0]?.BatteryLevel
      return Number.isFinite(Number(level)) ? Number(level) : null
    },
    failedItems() {
      return this.readiness.filter((item) => !item.ok)
    },
    isForkVehicle() {
      return AGVStatusStore.getters.IsForkAGV
    }
  },
  methods: {
    showError(title, message) {
      this.$swal.fire({
        title,
        html: String(message || '').replaceAll('\n', '<br>'),
        icon: 'error',
        confirmButtonText: 'OK',
        customClass: 'my-sweetalert'
      })
    },
    initialize() {
      const isGodUseForkAGV = this.isForkVehicle && UserStore.getters.CurrentUserName == 'GOD' && DIOStore.getters.IsResetButtonPressing
      const notifyKey = this.isForkVehicle
        ? this.status.ForkHasLoading
          ? 'start_init_action_notify_fork_has_loading'
          : 'start_init_action_notify'
        : 'start_init_action_notify_submarin_agv'
      this.$swal
        .fire({
          title: 'AGV Initialize',
          text: this.$t(notifyKey),
          icon: 'question',
          showCancelButton: true,
          confirmButtonText: 'OK',
          showDenyButton: isGodUseForkAGV,
          denyButtonText: 'GOD 牙叉不初始化',
          customClass: 'my-sweetalert' + (isGodUseForkAGV ? ' fork-agv-initialize-dialog' : '')
        })
        .then(async (result) => {
          if (!result.isConfirmed && !(isGodUseForkAGV && result.isDenied)) return
          const initResult = await Initialize(result.isDenied)
          if (!initResult?.confirm) this.showError('AGV Initialize Fail', initResult?.message || '初始化失敗')
          this.$emit('changed')
        })
    },
    async cancelInitialize() {
      await CancelInitProcess()
      this.$emit('changed')
    },
    async resetAlarm() {
      await ResetAlarm()
      this.$emit('changed')
    },
    confirmAutoModeSwitch(toAuto) {
      if (toAuto && String(this.status.MainState || '').toUpperCase() !== 'IDLE') {
        this.showError('當前狀態無法切換為自動模式', `目前狀態：${this.status.MainState || '—'}`)
        return
      }
      this.$swal
        .fire({
          title: this.$t('agv-auto-mode'),
          text: toAuto ? this.$t('agv-auto-mode-alert') : this.$t('agv-manual-mode-alert'),
          icon: 'question',
          showCancelButton: true,
          confirmButtonText: 'OK',
          customClass: 'my-sweetalert'
        })
        .then(async (result) => {
          if (!result.isConfirmed) return
          this.switchingAuto = true
          try {
            const ret = await MODESwitcher.AutoModeSwitch(toAuto ? 1 : 0)
            if (!ret?.Success) this.showError('自動模式切換失敗', ret?.Message)
          } finally {
            this.switchingAuto = false
            this.$emit('changed')
          }
        })
    },
    confirmGoOffline() {
      this.$swal
        .fire({
          title: this.$t('agv-online'),
          text: `${this.$t('agv-offline-alert')}（本地導航需為 OFFLINE；下線後派車系統不會再派任務給這台車）`,
          icon: 'question',
          showCancelButton: true,
          confirmButtonText: 'OK',
          customClass: 'my-sweetalert'
        })
        .then(async (result) => {
          if (!result.isConfirmed) return
          this.switchingOnline = true
          try {
            const ret = await MODESwitcher.OnlineModeSwitch(0)
            if (!ret?.Success) this.showError('下線請求失敗', ret?.Message)
            else ElMessage.success({ message: 'AGV 已下線', duration: 1500, grouping: true })
          } finally {
            this.switchingOnline = false
            this.$emit('changed')
          }
        })
    }
  }
}
</script>

<style lang="scss" scoped>
.vehicle-card {
  --tone: #64748b;
  margin-bottom: 12px;
  padding: 10px 12px;
  border: 1px solid #d5dde5;
  border-left: 4px solid var(--tone);
  border-radius: 8px;
  background: #fff;
  text-align: left;
  &.tone-idle {
    --tone: #16a34a;
  }
  &.tone-run {
    --tone: #0e7490;
  }
  &.tone-warn {
    --tone: #d97706;
  }
  &.tone-down {
    --tone: #dc2626;
  }
}

.vehicle-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.state-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--tone);
  flex: none;
}

.state-text {
  font-size: 14px;
  color: var(--tone);
}

.chips {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-left: auto;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 7px;
  border-radius: 9px;
  background: #f1f5f9;
  color: #5d6b7a;
  font-size: 11px;
  white-space: nowrap;
  &.ok {
    background: #ecfdf3;
    color: #15803d;
  }
  &.warn {
    background: #fff7e6;
    color: #b45309;
  }
  &.bad {
    background: #fef2f2;
    color: #dc2626;
  }
}

.vehicle-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 8px;
}

.auto-switch {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #5d6b7a;
}

.control-buttons {
  display: inline-flex;
  gap: 6px;
  .el-button + .el-button {
    margin-left: 0;
  }
}

.vehicle-note {
  margin: 8px 0 0;
  font-size: 12px;
  color: #5d6b7a;
  &.ok {
    color: #15803d;
    i {
      margin-right: 4px;
    }
  }
}

.readiness {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 4px;
  li {
    display: flex;
    gap: 6px;
    align-items: flex-start;
    font-size: 12px;
    line-height: 1.5;
    color: #991b1b;
    i {
      margin-top: 2px;
      color: #dc2626;
    }
  }
}
</style>
