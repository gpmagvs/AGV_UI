<template>
  <div class="robot-control" v-loading="busy && !cabinetPowerWaiting" :element-loading-text="busyText">
    <div v-if="cabinetPowerWaiting" class="wait-bar">
      <span>{{ cabinetPowerWaitText }}</span>
      <el-button size="small" :disabled="!enabled" @click="CancelCabinetPowerWait">{{ $t('robot.cabinet_power_cancel') }}</el-button>
    </div>
    <div v-if="!hasRobot" class="robot-empty">
      <div class="empty-icon"><i class="bi bi-robot"></i></div>
      <div class="empty-title">{{ $t('robot.no_robot') }}</div>
      <div v-if="controlType" class="empty-sub">{{ $t('robot.control_type') }}: {{ controlType }}</div>
      <el-button type="primary" :loading="statusRefreshing" @click="RefreshStatus()">{{ $t('robot.refresh') }}</el-button>
    </div>

    <template v-else>
      <header class="robot-bar">
        <div class="bar-identity">
          <div class="identity-mark" :class="identityTone">
            <i class="bi bi-robot"></i>
          </div>
          <div class="identity-copy">
            <div class="bar-title">{{ status.robotModel || controlType || 'Robot' }}</div>
            <div class="bar-meta">
              <span v-if="status.serialNumber">SN {{ status.serialNumber }}</span>
              <span>{{ formatMode(status.robotMode) }}</span>
              <span v-if="status.isInRemoteControl === true">{{ $t('robot.remote_on') }}</span>
              <span v-else-if="status.isInRemoteControl === false" class="is-warn">{{ $t('robot.remote_off') }}</span>
            </div>
          </div>
        </div>
        <div class="bar-actions">
          <el-button :loading="statusRefreshing" :disabled="busy" @click="RefreshStatus()">
            <i class="bi bi-arrow-clockwise"></i>
            <span class="bar-action-text">{{ $t('robot.refresh') }}</span>
          </el-button>
          <el-button @click="OpenAdvanced">
            <i class="bi bi-sliders"></i>
            <span class="bar-action-text">{{ $t('robot.section_ur') }}</span>
          </el-button>
        </div>
      </header>

      <section class="status-board">
        <article v-if="hasCabinetPowerControl" class="status-card" :class="cabinetPowerTone">
          <span class="status-k">{{ $t('robot.cabinet_power_label') }}</span>
          <strong class="status-v">{{ cabinetPowerText }}</strong>
        </article>
        <article v-if="robotSafeStopOutput" class="status-card" :class="cabinetSafeTone">
          <span class="status-k">{{ $t('robot.cabinet_safe_label') }}</span>
          <strong class="status-v">{{ cabinetSafeText }}</strong>
        </article>
        <article class="status-card" :class="modeTone">
          <span class="status-k">{{ $t('robot.robot_mode') }}</span>
          <strong class="status-v">{{ formatMode(status.robotMode) }}</strong>
        </article>
        <article class="status-card">
          <span class="status-k">{{ $t('robot.safety_mode') }}</span>
          <strong class="status-v">{{ displayOrDash(status.safetyMode) }}</strong>
        </article>
        <article class="status-card" :class="{ 'is-run': status.isProgramRunning }">
          <span class="status-k">{{ $t('robot.program_state') }}</span>
          <strong class="status-v">{{ programStateShort }}</strong>
        </article>
        <article class="status-card status-program">
          <span class="status-k">{{ $t('robot.loaded_program') }}</span>
          <strong class="status-v" :title="displayOrDash(status.loadedProgram)">{{ displayOrDash(status.loadedProgram) }}</strong>
        </article>
      </section>

      <div v-if="status.isInRemoteControl === false" class="notice notice-warn" role="status">
        {{ $t('robot.not_remote') }}
      </div>
      <div v-else-if="showCabinetNeedPower" class="notice notice-info" role="status">
        {{ $t('robot.cabinet_need_power') }}
      </div>

      <main class="control-board" :class="{ 'no-cabinet': !hasCabinetControl }">
        <section v-if="hasCabinetControl" class="panel panel-cabinet">
          <div class="panel-head">
            <div>
              <div class="panel-title">{{ $t('robot.section_vehicle') }}</div>
            </div>
          </div>

          <div v-if="hasCabinetPowerControl" class="action-block">
            <div class="action-head">
              <span>{{ $t('robot.cabinet_power_label') }}</span>
              <em :class="cabinetPowerTone">{{ cabinetPowerText }}</em>
            </div>
            <div class="pair-actions">
              <button type="button" class="action-btn primary" :disabled="!canStartCabinetPower"
                @click="ConfirmCabinet('CabinetPowerOn', $t('robot.cabinet_power_on_confirm'))">
                <i class="bi bi-lightning-charge-fill"></i>
                {{ $t('robot.cabinet_power_on') }}
              </button>
              <button type="button" class="action-btn danger" :disabled="!canStopCabinetPower"
                @click="ConfirmCabinet('CabinetPowerOff', $t('robot.cabinet_power_off_confirm'))">
                <i class="bi bi-power"></i>
                {{ $t('robot.cabinet_power_off') }}
              </button>
            </div>
          </div>

          <div v-if="robotSafeStopOutput" class="action-block">
            <div class="action-head">
              <span>{{ $t('robot.cabinet_safe_label') }}</span>
              <em :class="cabinetSafeTone">{{ cabinetSafeText }}</em>
            </div>
            <div class="pair-actions">
              <button type="button" class="action-btn warn" :disabled="!canUseCabinet || isRobotSafeStopped"
                @click="SetSafeStop(false)">
                <i class="bi bi-shield-lock-fill"></i>
                {{ $t('robot.safe_stop') }}
              </button>
              <button type="button" class="action-btn secondary" :disabled="!canUseCabinet || isRobotSafeAllowed"
                @click="ConfirmSafeAllow">
                <i class="bi bi-unlock-fill"></i>
                {{ $t('robot.safe_allow') }}
              </button>
            </div>
          </div>
        </section>

        <section class="panel panel-program">
          <div class="panel-head">
            <div>
              <div class="panel-title">{{ $t('robot.section_program') }}</div>
              <div class="panel-sub">{{ displayOrDash(status.loadedProgram) }}</div>
            </div>
            <span class="program-chip" :class="{ running: status.isProgramRunning }">{{ programStateShort }}</span>
          </div>
          <div class="program-load">
            <el-select
              v-model="programFilename"
              filterable
              allow-create
              default-first-option
              clearable
              :placeholder="$t('robot.program_filename_ph')"
              :disabled="!canOperate"
              :loading="programListLoading"
            >
              <el-option v-for="name in programList" :key="name" :label="name" :value="name" />
            </el-select>
            <el-button :disabled="!canOperate" @click="FetchPrograms()">{{ $t('robot.fetch_programs') }}</el-button>
            <el-button type="primary" :disabled="!canOperate || !programFilename" @click="LoadProgram">
              {{ $t('robot.load_program') }}
            </el-button>
          </div>
          <div class="transport">
            <button type="button" class="transport-btn play" :disabled="!canOperate" @click="RunCommand('Play')">
              <i class="bi bi-play-fill"></i><span>{{ $t('robot.play') }}</span>
            </button>
            <button type="button" class="transport-btn pause" :disabled="!canOperate" @click="RunCommand('Pause')">
              <i class="bi bi-pause-fill"></i><span>{{ $t('robot.pause') }}</span>
            </button>
            <button type="button" class="transport-btn resume" :disabled="!canOperate" @click="RunCommand('Resume')">
              <i class="bi bi-skip-forward-fill"></i><span>{{ $t('robot.resume') }}</span>
            </button>
            <button type="button" class="transport-btn stop" :disabled="!canOperate" @click="RunCommand('Stop')">
              <i class="bi bi-stop-fill"></i><span>{{ $t('robot.stop') }}</span>
            </button>
          </div>
        </section>

        <section class="panel panel-ur">
          <div class="panel-head">
            <div>
              <div class="panel-title">{{ $t('robot.section_ur_ctrl') }}</div>
            </div>
          </div>
          <div class="pair-actions">
            <button type="button" class="action-btn secondary" :disabled="!canOperate || isDashboardPowered"
              @click="RunCommand('PowerOn')">
              {{ $t('robot.power_on') }}
            </button>
            <button type="button" class="action-btn secondary" :disabled="!canOperate || isDashboardPowerOff"
              @click="RunCommand('PowerOff')">
              {{ $t('robot.power_off') }}
            </button>
          </div>
          <div class="pair-actions">
            <button type="button" class="action-btn secondary" :disabled="!canOperate" @click="RunCommand('BrakeRelease')">
              {{ $t('robot.brake_release') }}
            </button>
            <button type="button" class="action-btn danger-outline" :disabled="!canOperate"
              @click="ConfirmThen('Shutdown', $t('robot.shutdown_confirm'))">
              {{ $t('robot.shutdown') }}
            </button>
          </div>
          <div class="mode-seg">
            <button type="button" class="mode-btn" :class="{ active: isMode(ROBOT_MODE.POWER_OFF) }"
              :disabled="!canOperate" @click="SetMode(ROBOT_MODE.POWER_OFF)">{{ $t('robot.mode_off') }}</button>
            <button type="button" class="mode-btn" :class="{ active: isMode(ROBOT_MODE.IDLE) }"
              :disabled="!canOperate" @click="SetMode(ROBOT_MODE.IDLE)">{{ $t('robot.mode_idle') }}</button>
            <button type="button" class="mode-btn" :class="{ active: isMode(ROBOT_MODE.RUNNING) }"
              :disabled="!canOperate" @click="SetMode(ROBOT_MODE.RUNNING, true, false)">{{ $t('robot.mode_run') }}</button>
            <button type="button" class="mode-btn accent" :disabled="!canOperate"
              @click="SetMode(ROBOT_MODE.RUNNING, true, true)">{{ $t('robot.mode_run_play') }}</button>
          </div>
        </section>

        <section class="panel panel-safety">
          <div class="panel-head">
            <div>
              <div class="panel-title">{{ $t('robot.section_safety') }}</div>
              <div class="panel-sub">{{ displayOrDash(status.safetyMode) }}</div>
            </div>
          </div>
          <div class="pair-actions">
            <button type="button" class="action-btn warn" :disabled="!canOperate" @click="RunCommand('UnlockProtectiveStop')">
              {{ $t('robot.unlock_protective_stop') }}
            </button>
            <button type="button" class="action-btn danger" :disabled="!canOperate"
              @click="ConfirmThen('RestartSafety', $t('robot.restart_safety_confirm'))">
              {{ $t('robot.restart_safety') }}
            </button>
          </div>
          <div class="pair-actions">
            <button type="button" class="action-btn ghost" :disabled="!canOperate" @click="RunCommand('CloseSafetyPopup')">
              {{ $t('robot.close_safety_popup') }}
            </button>
            <button type="button" class="action-btn ghost" :disabled="!canOperate" @click="RunCommand('ClosePopup')">
              {{ $t('robot.close_popup') }}
            </button>
          </div>
        </section>
      </main>

      <footer class="robot-foot" :class="lastMessage ? (lastSuccess ? 'ok' : 'fail') : ''">
        <span class="foot-msg">{{ lastMessage || $t('robot.ready') }}</span>
      </footer>
    </template>

    <el-drawer v-model="advancedOpen" :title="$t('robot.section_ur')" direction="rtl" :size="drawerSize"
      append-to-body destroy-on-close class="robot-advanced-drawer" @opened="OnAdvancedOpened">
      <div class="adv-body">
        <div class="adv-block">
          <div class="adv-label">Dashboard</div>
          <div class="adv-btns">
            <el-button :disabled="!canOperate" @click="RunCommand('ConnectDashboard')">{{ $t('robot.connect_dashboard') }}</el-button>
            <el-button :disabled="!canOperate" @click="RunCommand('QuitDashboard')">{{ $t('robot.quit_dashboard') }}</el-button>
            <el-button :disabled="!canOperate" @click="RefreshUrExtra">{{ $t('robot.refresh_ur') }}</el-button>
          </div>
        </div>

        <div class="adv-metrics">
          <div><em>{{ $t('robot.operational_mode') }}</em>{{ displayOrDash(urStatus.operationalMode) }}</div>
          <div><em>{{ $t('robot.user_role') }}</em>{{ displayOrDash(urStatus.userRole) }}</div>
          <div><em>{{ $t('robot.safety_status') }}</em>{{ displayOrDash(urStatus.safetyStatus) }}</div>
          <div><em>{{ $t('robot.polyscope') }}</em>{{ displayOrDash(urStatus.polyScopeVersion) }}</div>
          <div><em>{{ $t('robot.program_saved') }}</em>{{ onOff(urStatus.isProgramSaved) }}</div>
        </div>

        <div class="adv-block">
          <div class="adv-label">{{ $t('robot.section_popup') }}</div>
          <div class="adv-row">
            <el-input v-model="popupMessage" clearable :placeholder="$t('robot.popup_message_ph')"
              :disabled="!canOperate" @keyup.enter="ShowPopup" />
            <el-button type="primary" :disabled="!canOperate || !popupMessage" @click="ShowPopup">
              {{ $t('robot.show_popup') }}
            </el-button>
          </div>
          <div class="adv-row">
            <el-input v-model="logMessage" clearable :placeholder="$t('robot.log_message_ph')"
              :disabled="!canOperate" @keyup.enter="AddToLog" />
            <el-button :disabled="!canOperate || !logMessage" @click="AddToLog">
              {{ $t('robot.add_to_log') }}
            </el-button>
          </div>
        </div>

        <div class="adv-block">
          <div class="adv-label">{{ $t('robot.load_installation') }}</div>
          <div class="adv-row">
            <el-input v-model="installationFilename" clearable :placeholder="$t('robot.installation_ph')" :disabled="!canOperate" />
            <el-button :disabled="!canOperate || !installationFilename" @click="LoadInstallation">OK</el-button>
          </div>
        </div>

        <div class="adv-block">
          <div class="adv-label">{{ $t('robot.operational_mode') }}</div>
          <div class="adv-row">
            <el-select v-model="operationalModeInput" clearable :disabled="!canOperate" style="flex:1">
              <el-option label="MANUAL" value="MANUAL" />
              <el-option label="AUTOMATIC" value="AUTOMATIC" />
            </el-select>
            <el-button :disabled="!canOperate || !operationalModeInput" @click="SetOperationalMode">Set</el-button>
            <el-button :disabled="!canOperate" @click="RunCommand('ClearOperationalMode')">Clear</el-button>
          </div>
        </div>

        <div class="adv-block">
          <div class="adv-label">{{ $t('robot.user_role') }}</div>
          <div class="adv-row">
            <el-input v-model="userRoleInput" clearable :placeholder="$t('robot.user_role_ph')" :disabled="!canOperate" />
            <el-button :disabled="!canOperate || !userRoleInput" @click="SetUserRole">Set</el-button>
          </div>
        </div>

        <div class="adv-block">
          <div class="adv-label">{{ $t('robot.raw_request') }}</div>
          <div class="adv-row">
            <el-input v-model="rawQuery" clearable :placeholder="$t('robot.raw_query_ph')" :disabled="!canOperate" />
            <el-button :disabled="!canOperate || !rawQuery" @click="SendRawRequest">Send</el-button>
          </div>
          <pre v-if="rawResponse" class="raw-box">{{ rawResponse }}</pre>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script>
import { ElMessageBox } from 'element-plus'
import { RobotAPI, ROBOT_MODE } from '@/api/RobotAPI'
import { DIOStore, RobotStore } from '@/store'

export default {
  name: 'RobotControl',
  props: {
    enabled: {
      type: Boolean,
      default: true,
    },
    /** 僅在 Robot 分頁可見時為 true；離開頁面時即使自動刷新開啟也不輪詢 */
    active: {
      type: Boolean,
      default: true,
    },
  },
  data() {
    return {
      ROBOT_MODE,
      busy: false,
      busyText: '',
      statusRefreshing: false,
      cabinetPowerOperation: 'None',
      commandBusy: false,
      lastCabinetPowerCompletedId: 0,
      cabinetPowerCompletedSeen: false,
      statusFallbackTimer: null,
      advancedOpen: false,
      hasRobot: false,
      controlType: '',
      cabinetPowerKnown: false,
      cabinetPowered: false,
      programFilename: '',
      programListLoading: false,
      popupMessage: '',
      logMessage: '',
      installationFilename: '',
      operationalModeInput: '',
      userRoleInput: '',
      rawQuery: '',
      rawResponse: '',
      programList: [],
      lastMessage: '',
      lastSuccess: true,
      viewportWidth: window.innerWidth,
      status: {
        robotMode: null,
        safetyMode: null,
        programState: null,
        loadedProgram: null,
        isProgramRunning: null,
        isInRemoteControl: null,
        robotModel: null,
        serialNumber: null,
      },
      urStatus: {
        operationalMode: null,
        userRole: null,
        safetyStatus: null,
        polyScopeVersion: null,
        isProgramSaved: null,
      },
    }
  },
  computed: {
    sharedRobotStatus() {
      return RobotStore.getters.Status
    },
    cabinetPowerWaiting() {
      return this.cabinetPowerOperation === 'Starting' || this.cabinetPowerOperation === 'Stopping'
    },
    cabinetPowerWaitText() {
      return this.cabinetPowerOperation === 'Stopping'
        ? this.$t('robot.cabinet_power_off_waiting')
        : this.$t('robot.cabinet_power_on_waiting')
    },
    dashboardAvailable() {
      if (!this.hasCabinetPowerControl) return true
      return this.cabinetPowerKnown && this.cabinetPowered
    },
    canOperate() {
      return this.enabled && this.hasRobot && !this.busy && !this.commandBusy && !this.cabinetPowerWaiting && this.dashboardAvailable
    },
    canUseCabinet() {
      return this.enabled && !this.busy && !this.commandBusy && !this.cabinetPowerWaiting
    },
    canStartCabinetPower() {
      return this.canUseCabinet && this.cabinetPowerKnown && !this.cabinetPowered
    },
    canStopCabinetPower() {
      return this.canUseCabinet && this.cabinetPowerKnown && this.cabinetPowered
    },
    dioOutputs() {
      return DIOStore.getters.DIOStates?.Outputs || []
    },
    robotPowerOnOutput() {
      return this.dioOutputs.find((output) => output.Name === 'Robot_Power_On') || null
    },
    robotPowerOffOutput() {
      return this.dioOutputs.find((output) => output.Name === 'Robot_Power_Off') || null
    },
    robotSafeStopOutput() {
      return this.dioOutputs.find((output) => output.Name === 'Robot_Safe_Stop') || null
    },
    hasCabinetPowerControl() {
      return !!(this.robotPowerOnOutput || this.robotPowerOffOutput)
    },
    hasCabinetControl() {
      return !!(this.hasCabinetPowerControl || this.robotSafeStopOutput)
    },
    isDashboardPowerOff() {
      return this.status.robotMode !== null && this.status.robotMode !== '' && Number(this.status.robotMode) === ROBOT_MODE.POWER_OFF
    },
    isDashboardPowered() {
      const mode = Number(this.status.robotMode)
      return Number.isFinite(mode) && this.status.robotMode !== null && this.status.robotMode !== '' && mode !== ROBOT_MODE.POWER_OFF
    },
    cabinetPowerText() {
      if (!this.cabinetPowerKnown) return this.$t('robot.cabinet_power_unknown')
      return this.cabinetPowered ? this.$t('robot.cabinet_power_on_state') : this.$t('robot.cabinet_power_off_state')
    },
    cabinetPowerTone() {
      if (!this.cabinetPowerKnown) return 'is-unknown'
      return this.cabinetPowered ? 'is-on' : 'is-off'
    },
    cabinetSafeText() {
      if (!this.robotSafeStopOutput) return this.$t('robot.signal_undefined')
      return this.isRobotSafeAllowed ? this.$t('robot.cabinet_safe_allowed') : this.$t('robot.cabinet_safe_stopped')
    },
    cabinetSafeTone() {
      return this.isRobotSafeAllowed ? 'is-on' : 'is-off'
    },
    showCabinetNeedPower() {
      return this.hasCabinetPowerControl && this.cabinetPowerKnown && !this.cabinetPowered
    },
    identityTone() {
      if (this.hasCabinetPowerControl && this.cabinetPowerKnown) {
        return this.cabinetPowered ? 'is-on' : 'is-off'
      }
      return this.isDashboardPowered ? 'is-on' : ''
    },
    isRobotSafeAllowed() {
      return this.robotSafeStopOutput?.State === true
    },
    isRobotSafeStopped() {
      return this.robotSafeStopOutput != null && this.robotSafeStopOutput.State !== true
    },
    programStateShort() {
      const state = this.status.programState
      if (!state) return '—'
      if (typeof state === 'object') {
        return state.state || state.State || '—'
      }
      return String(state)
    },
    modeTone() {
      const mode = Number(this.status.robotMode)
      if (mode === ROBOT_MODE.RUNNING) return 'is-run'
      if (mode === ROBOT_MODE.IDLE) return 'is-idle'
      if (mode === ROBOT_MODE.POWER_OFF) return 'is-off'
      return ''
    },
    drawerSize() {
      return this.viewportWidth < 520 ? '100%' : '420px'
    },
  },
  watch: {
    sharedRobotStatus: {
      handler(status) {
        if (status) this.ApplyRobotFrontendStatus(status)
      },
      immediate: true,
    },
    active(isActive) {
      if (isActive) {
        this.RefreshStatus({ silent: true }).then(() => this.FetchPrograms({ silent: true }))
        this.StartStatusFallbackPolling()
      } else {
        this.StopStatusFallbackPolling()
      }
    },
  },
  mounted() {
    window.addEventListener('resize', this.OnViewportResize)
    if (this.active) {
      this.RefreshStatus({ silent: true }).then(() => this.FetchPrograms({ silent: true }))
      this.StartStatusFallbackPolling()
    }
  },
  beforeUnmount() {
    window.removeEventListener('resize', this.OnViewportResize)
    this.StopStatusFallbackPolling()
  },
  methods: {
    OnViewportResize() {
      this.viewportWidth = window.innerWidth
    },
    onOff(value) {
      if (value === null || value === undefined) return '—'
      return value ? 'ON' : 'OFF'
    },
    displayOrDash(value) {
      if (value === null || value === undefined || value === '') return '—'
      return String(value)
    },
    formatMode(mode) {
      if (mode === null || mode === undefined || mode === '') return '—'
      const value = Number(mode)
      if (value === ROBOT_MODE.POWER_OFF) return this.$t('robot.mode_off')
      if (value === ROBOT_MODE.IDLE) return this.$t('robot.mode_idle')
      if (value === ROBOT_MODE.RUNNING) return this.$t('robot.mode_run')
      return String(mode)
    },
    isMode(mode) {
      return Number(this.status.robotMode) === mode
    },
    OpenAdvanced() {
      this.advancedOpen = true
    },
    OnAdvancedOpened() {
      this.RefreshUrExtra({ silent: true })
    },
    ClearDashboardStatus() {
      this.status.robotMode = null
      this.status.safetyMode = null
      this.status.programState = null
      this.status.loadedProgram = null
      this.status.isProgramRunning = null
      this.status.isInRemoteControl = null
      this.status.robotModel = null
      this.status.serialNumber = null
    },
    pickField(info, pascalName) {
      if (!info) return undefined
      if (info[pascalName] !== undefined) return info[pascalName]
      const camelName = pascalName.charAt(0).toLowerCase() + pascalName.slice(1)
      return info[camelName]
    },
    ApplyRobotFrontendStatus(info) {
      if (!info) return
      this.hasRobot = !!(this.pickField(info, 'HasRobot'))
      this.controlType = this.pickField(info, 'ControlType') || ''
      this.commandBusy = !!this.pickField(info, 'CommandBusy')
      this.cabinetPowerOperation = this.pickField(info, 'CabinetPowerOperation') || 'None'
      this.ApplyCabinetPower(info)

      const completedId = Number(this.pickField(info, 'CabinetPowerCompletedId') || 0)
      if (!this.cabinetPowerCompletedSeen) {
        this.lastCabinetPowerCompletedId = completedId
        this.cabinetPowerCompletedSeen = true
      } else if (completedId !== this.lastCabinetPowerCompletedId) {
        this.lastCabinetPowerCompletedId = completedId
        const message = this.pickField(info, 'LastCabinetPowerMessage')
        if (message) {
          this.NotifyResult(!!this.pickField(info, 'LastCabinetPowerSuccess'), message)
        }
      }

      if (!this.hasRobot || !this.dashboardAvailable) {
        this.ClearDashboardStatus()
        return
      }

      this.status.robotMode = this.pickField(info, 'RobotMode') ?? null
      this.status.safetyMode = this.pickField(info, 'SafetyMode') ?? null
      this.status.programState = this.pickField(info, 'ProgramState') ?? null
      this.status.loadedProgram = this.pickField(info, 'LoadedProgram') ?? null
      this.status.isProgramRunning = this.pickField(info, 'IsProgramRunning') ?? null
      this.status.isInRemoteControl = this.pickField(info, 'IsInRemoteControl') ?? null
      this.status.robotModel = this.pickField(info, 'RobotModel') ?? null
      this.status.serialNumber = this.pickField(info, 'SerialNumber') ?? null
    },
    async RefreshStatus({ silent = false } = {}) {
      if (this.statusRefreshing) return
      this.statusRefreshing = true
      try {
        const info = silent ? await RobotAPI.GetStatus() : await RobotAPI.RefreshStatus()
        RobotStore.commit('updateStatus', info)
        this.ApplyRobotFrontendStatus(info)
        if (!silent && this.hasRobot && this.dashboardAvailable) {
          await this.FetchPrograms({ silent: true })
        }
      } catch (ex) {
        if (!silent) {
          this.NotifyResult(false, ex?.message || this.$t('robot.request_failed'))
        }
      } finally {
        this.statusRefreshing = false
      }
    },
    pickValue(result) {
      if (!result) return null
      if (result.success === false || result.Success === false) return null
      return result.value !== undefined ? result.value : result.Value
    },
    isSuccess(result) {
      return !!(result && (result.success === true || result.Success === true))
    },
    resultMessage(result) {
      return result?.message || result?.Message || ''
    },
    NotifyResult(ok, message) {
      this.lastSuccess = ok
      this.lastMessage = message || (ok ? this.$t('robot.success') : this.$t('robot.failed'))
    },
    async RunCommand(apiName) {
      if (!RobotAPI[apiName]) return
      this.busy = true
      try {
        const result = await RobotAPI[apiName]()
        const ok = this.isSuccess(result)
        this.NotifyResult(ok, this.resultMessage(result) || (ok ? this.$t('robot.success') : this.$t('robot.failed')))
        await this.RefreshStatus()
      } catch (ex) {
        this.NotifyResult(false, ex?.message || this.$t('robot.request_failed'))
      } finally {
        this.busy = false
      }
    },
    ApplyCabinetPower(info) {
      const wasPowered = this.cabinetPowerKnown && this.cabinetPowered
      this.cabinetPowerKnown = !!this.pickField(info, 'RobotPowerKnown')
      this.cabinetPowered = !!this.pickField(info, 'RobotPowered')
      const nowPowered = this.cabinetPowerKnown && this.cabinetPowered
      if (this.hasCabinetPowerControl && wasPowered && !nowPowered) {
        this.ClearDashboardStatus()
      }
      if (this.hasCabinetPowerControl && !wasPowered && nowPowered && this.hasRobot && this.active) {
        this.FetchPrograms({ silent: true })
      }
    },
    StartStatusFallbackPolling() {
      this.StopStatusFallbackPolling()
      this.statusFallbackTimer = setInterval(() => {
        if (!this.active) return
        this.RefreshStatus({ silent: true })
      }, 2000)
    },
    StopStatusFallbackPolling() {
      if (!this.statusFallbackTimer) return
      clearInterval(this.statusFallbackTimer)
      this.statusFallbackTimer = null
    },
    async ConfirmCabinet(apiName, confirmText) {
      try {
        await ElMessageBox.confirm(confirmText, this.$t('robot.confirm_title'), {
          type: 'warning',
          confirmButtonText: 'OK',
          cancelButtonText: this.$t('fork_ctl_cancel'),
        })
        this.busy = true
        const result = await RobotAPI[apiName]()
        const ok = this.isSuccess(result)
        if (!ok) {
          this.NotifyResult(false, this.resultMessage(result) || this.$t('robot.failed'))
        }
        await this.RefreshStatus({ silent: true })
      } catch (ex) {
        if (ex !== 'cancel' && ex !== 'close') {
          this.NotifyResult(false, ex?.message || this.$t('robot.request_failed'))
        }
      } finally {
        this.busy = false
      }
    },
    async ConfirmSafeAllow() {
      try {
        await ElMessageBox.confirm(this.$t('robot.safe_allow_confirm'), this.$t('robot.confirm_title'), {
          type: 'warning',
          confirmButtonText: 'OK',
          cancelButtonText: this.$t('fork_ctl_cancel'),
        })
        await this.SetSafeStop(true)
      } catch {
        // cancelled
      }
    },
    async SetSafeStop(allowMove) {
      await this.RunCabinetCommand(() => RobotAPI.SafeStop(allowMove))
    },
    async CancelCabinetPowerWait() {
      try {
        const result = await RobotAPI.CabinetPowerCancel()
        if (!this.isSuccess(result)) {
          this.NotifyResult(false, this.resultMessage(result) || this.$t('robot.failed'))
        }
        await this.RefreshStatus({ silent: true })
      } catch (ex) {
        this.NotifyResult(false, ex?.message || this.$t('robot.request_failed'))
      }
    },
    async RunCabinetCommand(request) {
      this.busy = true
      try {
        const result = await request()
        const ok = this.isSuccess(result)
        this.NotifyResult(ok, this.resultMessage(result) || (ok ? this.$t('robot.success') : this.$t('robot.failed')))
        await this.RefreshStatus()
      } catch (ex) {
        this.NotifyResult(false, ex?.message || this.$t('robot.request_failed'))
      } finally {
        this.busy = false
      }
    },
    async ConfirmThen(apiName, confirmText) {
      try {
        await ElMessageBox.confirm(confirmText, this.$t('robot.confirm_title'), {
          type: 'warning',
          confirmButtonText: 'OK',
          cancelButtonText: this.$t('fork_ctl_cancel'),
        })
        await this.RunCommand(apiName)
      } catch {
        // cancelled
      }
    },
    async SetMode(targetRobotMode, stopProgram = true, playProgram = false) {
      this.busy = true
      try {
        const result = await RobotAPI.SetRobotMode(targetRobotMode, stopProgram, playProgram)
        const ok = this.isSuccess(result)
        this.NotifyResult(ok, this.resultMessage(result))
        await this.RefreshStatus()
      } catch (ex) {
        this.NotifyResult(false, ex?.message || this.$t('robot.request_failed'))
      } finally {
        this.busy = false
      }
    },
    async LoadProgram() {
      if (!this.programFilename) return
      this.busy = true
      try {
        const result = await RobotAPI.LoadProgram(this.programFilename)
        const ok = this.isSuccess(result)
        this.NotifyResult(ok, this.resultMessage(result))
        await this.RefreshStatus()
      } catch (ex) {
        this.NotifyResult(false, ex?.message || this.$t('robot.request_failed'))
      } finally {
        this.busy = false
      }
    },
    async ShowPopup() {
      if (!this.popupMessage) return
      this.busy = true
      try {
        const result = await RobotAPI.ShowPopup(this.popupMessage)
        this.NotifyResult(this.isSuccess(result), this.resultMessage(result))
      } catch (ex) {
        this.NotifyResult(false, ex?.message || this.$t('robot.request_failed'))
      } finally {
        this.busy = false
      }
    },
    async AddToLog() {
      if (!this.logMessage) return
      this.busy = true
      try {
        const result = await RobotAPI.AddToLog(this.logMessage)
        this.NotifyResult(this.isSuccess(result), this.resultMessage(result))
      } catch (ex) {
        this.NotifyResult(false, ex?.message || this.$t('robot.request_failed'))
      } finally {
        this.busy = false
      }
    },
    async RefreshUrExtra({ silent = false } = {}) {
      if (!this.dashboardAvailable) return
      try {
        const [operationalMode, userRole, safetyStatus, polyScopeVersion, isProgramSaved] = await Promise.all([
          RobotAPI.GetOperationalMode(),
          RobotAPI.GetUserRole(),
          RobotAPI.GetSafetyStatus(),
          RobotAPI.GetPolyScopeVersion(),
          RobotAPI.IsProgramSaved(),
        ])
        this.urStatus.operationalMode = this.pickValue(operationalMode)
        this.urStatus.userRole = this.pickValue(userRole)
        this.urStatus.safetyStatus = this.pickValue(safetyStatus)
        this.urStatus.polyScopeVersion = this.pickValue(polyScopeVersion)
        this.urStatus.isProgramSaved = this.pickValue(isProgramSaved)
      } catch (ex) {
        if (!silent) this.NotifyResult(false, ex?.message || this.$t('robot.request_failed'))
      }
    },
    async LoadInstallation() {
      this.busy = true
      try {
        const result = await RobotAPI.LoadInstallation(this.installationFilename)
        this.NotifyResult(this.isSuccess(result), this.resultMessage(result))
      } catch (ex) {
        this.NotifyResult(false, ex?.message || this.$t('robot.request_failed'))
      } finally {
        this.busy = false
      }
    },
    async SetOperationalMode() {
      this.busy = true
      try {
        const result = await RobotAPI.SetOperationalMode(this.operationalModeInput)
        this.NotifyResult(this.isSuccess(result), this.resultMessage(result))
        await this.RefreshUrExtra({ silent: true })
      } catch (ex) {
        this.NotifyResult(false, ex?.message || this.$t('robot.request_failed'))
      } finally {
        this.busy = false
      }
    },
    async SetUserRole() {
      this.busy = true
      try {
        const result = await RobotAPI.SetUserRole(this.userRoleInput)
        this.NotifyResult(this.isSuccess(result), this.resultMessage(result))
        await this.RefreshUrExtra({ silent: true })
      } catch (ex) {
        this.NotifyResult(false, ex?.message || this.$t('robot.request_failed'))
      } finally {
        this.busy = false
      }
    },
    async FetchPrograms({ silent = false } = {}) {
      if (!this.hasRobot || !this.dashboardAvailable) {
        this.programList = []
        return
      }
      this.programListLoading = true
      try {
        const result = await RobotAPI.GetPrograms()
        const value = this.pickValue(result)
        this.programList = Array.isArray(value) ? value : []
        if (!silent) this.NotifyResult(this.isSuccess(result), this.resultMessage(result) || this.$t('robot.success'))
      } catch (ex) {
        if (!silent) this.NotifyResult(false, ex?.message || this.$t('robot.request_failed'))
      } finally {
        this.programListLoading = false
      }
    },
    async SendRawRequest() {
      this.busy = true
      try {
        const result = await RobotAPI.RawRequest(this.rawQuery)
        this.rawResponse = JSON.stringify(result, null, 2)
        this.NotifyResult(this.isSuccess(result), this.resultMessage(result))
      } catch (ex) {
        this.NotifyResult(false, ex?.message || this.$t('robot.request_failed'))
      } finally {
        this.busy = false
      }
    },
  },
}
</script>

<style scoped lang="scss">
.wait-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #eff8ff;
  border: 1px solid #b2ddff;
  color: #175cd3;
  font-size: 13px;
  font-weight: 650;
}

.robot-control {
  --rc-bg: #eef2f6;
  --rc-panel: #ffffff;
  --rc-line: #d7dee8;
  --rc-text: #1f2933;
  --rc-muted: #667085;
  --rc-ok: #157347;
  --rc-warn: #b45309;
  --rc-danger: #c2414b;
  --rc-info: #1d4ed8;

  container: robot / inline-size;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: auto;
  color: var(--rc-text);
  background: var(--rc-bg);
  border: 1px solid var(--rc-line);
  border-radius: 14px;
  padding: 14px;
  box-sizing: border-box;
  gap: 12px;
}

.robot-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--rc-muted);

  .empty-icon {
    width: 64px;
    height: 64px;
    border-radius: 18px;
    display: grid;
    place-items: center;
    background: #fff;
    border: 1px solid var(--rc-line);
    font-size: 30px;
  }

  .empty-title {
    color: var(--rc-text);
    font-weight: 700;
    font-size: 16px;
  }

  .empty-sub {
    font-size: 13px;
  }
}

.robot-bar,
.status-board,
.notice,
.control-board,
.robot-foot {
  flex: 0 0 auto;
}

.robot-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.bar-identity,
.identity-copy,
.bar-actions,
.bar-meta {
  display: flex;
  align-items: center;
}

.bar-identity {
  gap: 12px;
  min-width: 0;
}

.identity-mark {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: #fff;
  border: 1px solid var(--rc-line);
  color: var(--rc-muted);
  font-size: 22px;
  flex: 0 0 auto;

  &.is-on {
    color: var(--rc-ok);
    background: #ecfdf3;
    border-color: #abefc6;
  }

  &.is-off {
    color: var(--rc-danger);
    background: #fef3f2;
    border-color: #fecdca;
  }
}

.identity-copy {
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
}

.bar-title {
  font-weight: 750;
  font-size: 18px;
  line-height: 1.2;
}

.bar-meta {
  gap: 8px;
  flex-wrap: wrap;
  color: var(--rc-muted);
  font-size: 12px;
  margin-top: 2px;

  .is-warn {
    color: var(--rc-danger);
    font-weight: 700;
  }
}

.bar-actions {
  gap: 8px;
  flex-shrink: 0;
}

.bar-action-text {
  margin-left: 4px;
}

.status-board {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
}

.status-card {
  background: var(--rc-panel);
  border: 1px solid var(--rc-line);
  border-radius: 12px;
  padding: 10px 12px;
  min-width: 0;

  &.is-on,
  &.is-run {
    background: #ecfdf3;
    border-color: #abefc6;
  }

  &.is-idle {
    background: #eff6ff;
    border-color: #bfdbfe;
  }

  &.is-off {
    background: #fef3f2;
    border-color: #fecdca;
  }

  &.is-unknown {
    background: #f8fafc;
  }
}

.status-k,
.status-v {
  display: block;
}

.status-k {
  color: var(--rc-muted);
  font-size: 12px;
  margin-bottom: 4px;
}

.status-v {
  font-size: 16px;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notice {
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 650;
}

.notice-warn {
  background: #fef3f2;
  border: 1px solid #fecdca;
  color: #b42318;
}

.notice-info {
  background: #eff8ff;
  border: 1px solid #b2ddff;
  color: #175cd3;
}

.control-board {
  flex: 1 0 auto;
  display: grid;
  grid-template-columns: minmax(280px, 0.92fr) minmax(0, 1.08fr);
  grid-template-areas:
    "cabinet program"
    "ur safety";
  gap: 12px;
}

.panel {
  background: var(--rc-panel);
  border: 1px solid var(--rc-line);
  border-radius: 14px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.panel-cabinet { grid-area: cabinet; }
.panel-program { grid-area: program; }
.panel-ur { grid-area: ur; }
.panel-safety { grid-area: safety; }

.control-board.no-cabinet {
  grid-template-areas:
    "program program"
    "ur safety";
}

.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.panel-title {
  font-size: 15px;
  font-weight: 750;
}

.panel-sub {
  margin-top: 2px;
  color: var(--rc-muted);
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.program-chip {
  border-radius: 999px;
  padding: 4px 10px;
  background: #f2f4f7;
  color: var(--rc-muted);
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;

  &.running {
    background: #ecfdf3;
    color: var(--rc-ok);
  }
}

.action-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.action-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  font-weight: 700;

  em {
    font-style: normal;
    font-size: 12px;
    color: var(--rc-muted);

    &.is-on { color: var(--rc-ok); }
    &.is-off { color: var(--rc-danger); }
  }
}

.pair-actions,
.program-load,
.adv-row {
  display: flex;
  gap: 8px;
  align-items: center;
}

.program-load {
  .el-select,
  .el-input {
    flex: 1 1 auto;
    min-width: 0;
  }

  .el-button {
    flex: 0 0 auto;
    min-height: 40px;
  }
}

.action-btn,
.transport-btn,
.mode-btn {
  cursor: pointer;
  touch-action: manipulation;
  font-weight: 700;
}

.action-btn {
  flex: 1 1 0;
  min-height: 48px;
  border-radius: 10px;
  border: 1px solid transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 14px;
  padding: 8px 10px;

  &:disabled {
    opacity: 0.38;
    cursor: not-allowed;
  }

  &.primary { background: #157347; color: #fff; }
  &.danger { background: #c2414b; color: #fff; }
  &.warn { background: #b45309; color: #fff; }
  &.secondary {
    background: #f8fafc;
    border-color: var(--rc-line);
    color: var(--rc-text);
  }
  &.danger-outline {
    background: #fff;
    border-color: #fecdca;
    color: var(--rc-danger);
  }
  &.ghost {
    background: #fff;
    border-color: var(--rc-line);
    color: var(--rc-text);
  }
}

.transport {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.transport-btn {
  min-height: 72px;
  border: none;
  border-radius: 12px;
  color: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 14px;

  i { font-size: 22px; line-height: 1; }

  &:disabled {
    opacity: 0.38;
    cursor: not-allowed;
  }

  &.play { background: #157347; }
  &.pause { background: #b45309; }
  &.resume { background: #1d4ed8; }
  &.stop { background: #c2414b; }
}

.mode-seg {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  background: #f2f4f7;
  border-radius: 12px;
  padding: 4px;
}

.mode-btn {
  min-height: 42px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--rc-muted);
  font-size: 13px;

  &.active {
    background: #fff;
    color: var(--rc-info);
    box-shadow: 0 1px 2px rgba(16, 24, 40, 0.08);
  }

  &.accent { color: var(--rc-ok); }

  &:disabled {
    opacity: 0.38;
    cursor: not-allowed;
  }
}

.robot-foot {
  min-height: 36px;
  border-radius: 10px;
  padding: 8px 12px;
  background: #fff;
  border: 1px solid var(--rc-line);

  .foot-msg {
    font-size: 13px;
    color: var(--rc-muted);
  }

  &.ok {
    border-color: #abefc6;
    background: #ecfdf3;
    .foot-msg { color: #146c43; }
  }

  &.fail {
    border-color: #fecdca;
    background: #fef3f2;
    .foot-msg { color: #b42318; }
  }
}

.adv-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.adv-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.adv-label {
  font-size: 12px;
  font-weight: 700;
  color: #64748b;
}

.adv-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.adv-metrics {
  display: grid;
  gap: 6px;
  font-size: 13px;

  em {
    font-style: normal;
    color: #64748b;
    display: inline-block;
    min-width: 120px;
  }
}

.adv-row {
  .el-select,
  .el-input {
    flex: 1 1 auto;
    min-width: 0;
  }
}

.raw-box {
  margin: 0;
  max-height: 160px;
  overflow: auto;
  background: #f8f9fa;
  border: 1px solid var(--rc-line);
  border-radius: 8px;
  padding: 8px;
  font-size: 12px;
}

@container robot (max-width: 980px) {
  .status-board {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .control-board,
  .control-board.no-cabinet {
    grid-template-columns: 1fr;
    grid-template-areas:
      "cabinet"
      "program"
      "ur"
      "safety";
  }
}

@container robot (max-width: 640px) {
  .robot-bar {
    flex-wrap: wrap;
  }

  .bar-action-text {
    display: none;
  }

  .status-board {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .program-load,
  .pair-actions,
  .adv-row {
    flex-wrap: wrap;
  }

  .program-load .el-select,
  .adv-row .el-input,
  .adv-row .el-select {
    flex-basis: 100%;
  }

  .transport {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>

<style lang="scss">
.robot-advanced-drawer {
  max-width: 100vw;
}
</style>
