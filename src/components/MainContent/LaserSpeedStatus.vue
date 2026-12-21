<template>
    <div class="laser-speed-status">
        <el-tooltip v-if="!isGodUser" placement="top" :show-after="300" :offset="10">
            <template #content>
                <div class="metric-tip">
                    <div class="metric-tip-title">{{ $t('sys_laser_label') }}</div>
                    <div class="metric-tip-row">
                        <span>{{ $t('sys_laser_hint') }}</span>
                        <b>{{ laserModeText }}</b>
                    </div>
                </div>
            </template>
            <div class="metric-chip is-info">
                <el-icon class="chip-icon" :size="14">
                    <Aim />
                </el-icon>
                <span class="chip-label">{{ $t('sys_laser_label') }}</span>
                <span class="chip-value">
                    <i class="chip-dot"></i>
                    {{ laserModeText }}
                </span>
            </div>
        </el-tooltip>

        <el-popover
            v-else
            :visible="laserPanelVisible"
            placement="top"
            :width="408"
            trigger="click"
            :teleported="true"
            :offset="12"
            :show-arrow="true"
            popper-class="laser-switch-popper"
            @update:visible="onLaserPanelVisibleChange"
        >
            <template #reference>
                <div
                    class="metric-chip is-info is-action"
                    role="button"
                    tabindex="0"
                    :title="$t('laser_switch.open_hint')"
                    :aria-label="$t('laser_switch.open_hint')"
                    @keydown.enter.prevent="openLaserPanel"
                    @keydown.space.prevent="openLaserPanel"
                >
                    <el-icon class="chip-icon" :size="14">
                        <Aim />
                    </el-icon>
                    <span class="chip-label">{{ $t('sys_laser_label') }}</span>
                    <span class="chip-value">
                        <i class="chip-dot"></i>
                        {{ laserModeText }}
                    </span>
                    <i class="chip-caret" aria-hidden="true"></i>
                </div>
            </template>

            <div class="laser-switch-panel">
                <div class="panel-head">
                    <span class="panel-title">{{ $t('laser_switch.title') }}</span>
                    <span class="panel-current">
                        {{ $t('laser_switch.current') }}
                        <b>{{ laserModeText }}</b>
                    </span>
                </div>
                <div class="mode-grid" :class="{ 'is-busy': switching }">
                    <button
                        v-for="item in laserModes"
                        :key="item.mode"
                        type="button"
                        class="mode-btn"
                        :class="{
                            'is-current': item.mode === currentModeNumber,
                            'is-bypass': item.bypass
                        }"
                        :disabled="switching"
                        :aria-pressed="item.mode === currentModeNumber"
                        @click="requestLaserMode(item)"
                    >
                        <span class="mode-no">{{ item.mode }}</span>
                        <span class="mode-name">{{ item.name }}</span>
                    </button>
                </div>
            </div>
        </el-popover>

        <el-tooltip placement="top" :show-after="300" :offset="10">
            <template #content>
                <div class="metric-tip">
                    <div class="metric-tip-title">{{ $t('sys_speed_label') }}</div>
                    <div class="metric-tip-row">
                        <span>{{ $t('sys_speed_hint') }}</span>
                        <b>{{ speedText }}</b>
                    </div>
                </div>
            </template>
            <div class="metric-chip" :class="`is-${speedLevel}`">
                <el-icon class="chip-icon" :size="14">
                    <Odometer />
                </el-icon>
                <span class="chip-label">{{ $t('sys_speed_label') }}</span>
                <span class="chip-value">
                    <i class="chip-dot"></i>
                    {{ speedText }}
                </span>
            </div>
        </el-tooltip>
    </div>
</template>

<script>
import { Aim, Odometer } from '@element-plus/icons-vue'
import { AGVStatusStore, UserStore } from '@/store'
import { LaserMode } from '@/api/VMSAPI.js'

/** 與手動頁 LaserModeSwitcher 的模式名稱對齊 */
const STANDARD_LASER_MODES = [
    { mode: 0, name: 'Bypass', bypass: true },
    { mode: 1, name: 'Normal', bypass: false },
    { mode: 2, name: '二次定位', bypass: false },
    { mode: 3, name: 'Normal (Short)', bypass: false },
    { mode: 4, name: '', bypass: false },
    { mode: 5, name: 'Turning', bypass: false },
    { mode: 6, name: '', bypass: false },
    { mode: 7, name: 'Loading', bypass: false },
    { mode: 8, name: '', bypass: false },
    { mode: 9, name: '', bypass: false },
    { mode: 10, name: 'Special', bypass: false },
    { mode: 11, name: '', bypass: false },
    { mode: 12, name: 'Narrow', bypass: false },
    { mode: 13, name: 'Narrow (Long)', bypass: false },
    { mode: 14, name: '', bypass: false },
    { mode: 15, name: '', bypass: false },
]

const INSPECTION_LASER_MODES = [
    { mode: 0, name: 'Bypass', bypass: true },
    { mode: 1, name: 'Normal', bypass: false },
    { mode: 2, name: 'Normal', bypass: false },
    { mode: 3, name: 'Unknown', bypass: false },
    { mode: 4, name: 'Bay', bypass: false },
    { mode: 5, name: 'Turning', bypass: false },
    { mode: 6, name: 'Turning', bypass: false },
    { mode: 7, name: 'Unknown', bypass: false },
    { mode: 8, name: 'Unknown', bypass: false },
    { mode: 9, name: 'Bay', bypass: false },
    { mode: 10, name: 'Unknown', bypass: false },
    { mode: 11, name: 'Charge', bypass: false },
    { mode: 12, name: 'Left Move', bypass: false },
    { mode: 13, name: 'Right Move', bypass: false },
    { mode: 14, name: 'Obstacle Go Back', bypass: false },
    { mode: 15, name: 'Bypass', bypass: true },
]

export default {
    name: 'LaserSpeedStatus',
    components: { Aim, Odometer },
    data() {
        return {
            switching: false,
            laserPanelVisible: false,
            keepLaserPanelOpen: false,
        }
    },
    computed: {
        isGodUser() {
            return UserStore.getters.IsGodUser
        },
        laserMode() {
            return AGVStatusStore.state.AGVStatus?.Current_LASER_MODE
        },
        laserModeText() {
            const v = this.laserMode
            return v === undefined || v === null || v === '' ? '—' : String(v)
        },
        currentModeNumber() {
            const raw = this.laserMode
            if (raw === undefined || raw === null || raw === '') return null
            const text = String(raw)
            const matched = text.match(/\((\d+)\)/)
            if (matched) return Number(matched[1])
            if (/^\d+$/.test(text.trim())) return Number(text.trim())
            return null
        },
        laserModes() {
            return AGVStatusStore.getters.IsInspectionAGV ? INSPECTION_LASER_MODES : STANDARD_LASER_MODES
        },
        speedCommand() {
            return AGVStatusStore.state.CurrentRobotSpeedCommand
        },
        speedText() {
            const v = this.speedCommand
            return v === undefined || v === null || v === '' ? '—' : String(v)
        },
        speedLevel() {
            const s = String(this.speedCommand || '').trim().toLowerCase()
            if (!s || s === 'stop' || s === '—') return 'idle'
            return 'active'
        }
    },
    methods: {
        openLaserPanel() {
            this.laserPanelVisible = true
        },
        onLaserPanelVisibleChange(visible) {
            // 確認視窗互動時會被當成外部點擊，此期間強制保留面板
            if (!visible && (this.keepLaserPanelOpen || this.switching)) {
                this.laserPanelVisible = true
                return
            }
            this.laserPanelVisible = visible
        },
        modeLabel(item) {
            return item.name ? `${item.mode} ${item.name}` : String(item.mode)
        },
        async requestLaserMode(item) {
            if (this.switching || item.mode === this.currentModeNumber) return
            this.keepLaserPanelOpen = true
            this.laserPanelVisible = true
            const confirmed = await this.$swal.fire({
                title: this.$t('laser_switch.confirm_title'),
                text: this.$t('laser_switch.confirm_text', { label: this.modeLabel(item) }),
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'OK',
                cancelButtonText: this.$t('laser_switch.cancel'),
                customClass: 'my-sweetalert',
            })
            this.laserPanelVisible = true
            if (!confirmed.isConfirmed) {
                this.keepLaserPanelOpen = false
                return
            }
            this.switching = true
            try {
                await LaserMode(item.mode)
            } catch (error) {
                console.warn('雷射模式切換失敗', error)
            } finally {
                this.switching = false
                this.keepLaserPanelOpen = false
                this.laserPanelVisible = true
            }
        },
    }
}
</script>

<style lang="scss" scoped>
$c-ok: #2e7d32;
$c-info: #1565c0;
$c-active: #0277bd;
$c-idle: #90a4ae;
$mono: Consolas, 'Courier New', monospace;

.laser-speed-status {
    display: inline-flex;
    align-items: center;
    gap: 8px;
}

.metric-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 26px;
    padding: 0 8px;
    border: 1px solid #cfd8dc;
    border-radius: 13px;
    background: #fff;
    font-size: 12px;
    line-height: 1;
    color: #455a64;
    cursor: default;
    user-select: none;
    transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;

    &:hover {
        background: #f5f7f8;
        box-shadow: 0 1px 4px rgba(38, 50, 56, 0.18);
    }

    .chip-icon {
        color: $c-idle;
    }

    .chip-label {
        font-weight: 600;
        white-space: nowrap;
    }

    .chip-value {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 7px;
        border-radius: 9px;
        font-family: $mono;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.3px;
        background: #eceff1;
        color: #607d8b;
        white-space: nowrap;
        max-width: 120px;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .chip-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: currentColor;
        flex: 0 0 auto;
    }

    .chip-caret {
        width: 0;
        height: 0;
        border-left: 3.5px solid transparent;
        border-right: 3.5px solid transparent;
        border-top: 4px solid currentColor;
        opacity: 0.55;
    }

    &.is-info {
        border-color: #90caf9;
        background: #e3f2fd;

        .chip-icon {
            color: $c-info;
        }

        .chip-value {
            background: $c-info;
            color: #fff;
        }
    }

    &.is-action {
        cursor: pointer;

        &:hover,
        &:focus-visible {
            border-color: #42a5f5;
            box-shadow: 0 1px 6px rgba(21, 101, 192, 0.28);
            outline: none;
        }
    }

    &.is-idle {
        border-color: #cfd8dc;
        background: #fff;

        .chip-icon {
            color: $c-idle;
        }

        .chip-value {
            background: #eceff1;
            color: #607d8b;
        }
    }

    &.is-active {
        border-color: #81d4fa;
        background: #e1f5fe;

        .chip-icon {
            color: $c-active;
        }

        .chip-value {
            background: $c-active;
            color: #fff;
        }
    }
}

.metric-tip {
    min-width: 180px;
    font-size: 12px;
    line-height: 1.6;
}

.metric-tip-title {
    margin-bottom: 4px;
    font-weight: 700;
}

.metric-tip-row {
    display: flex;
    justify-content: space-between;
    gap: 12px;
}
</style>

<style lang="scss">
/* 底部快捷列 z-index 為 1099999，彈層需高於它、低於確認視窗 */
.laser-switch-popper.el-popper {
    z-index: 1200000 !important;
    padding: 12px !important;
    border-radius: 12px !important;
    border: 1px solid #d6e4f0 !important;
    box-shadow: 0 10px 28px rgba(21, 41, 64, 0.16) !important;

    .laser-switch-panel {
        color: #263238;
    }

    .panel-head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 10px;
    }

    .panel-title {
        font-size: 13px;
        font-weight: 700;
        letter-spacing: 0.02em;
    }

    .panel-current {
        font-size: 12px;
        color: #607d8b;
        white-space: nowrap;

        b {
            margin-left: 4px;
            color: #1565c0;
            font-family: Consolas, 'Courier New', monospace;
            font-weight: 700;
        }
    }

    .mode-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 6px;

        &.is-busy {
            pointer-events: none;
            opacity: 0.55;
        }
    }

    .mode-btn {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        justify-content: flex-start;
        gap: 2px;
        height: 52px;
        padding: 6px 8px;
        border: 1px solid #d7dee4;
        border-radius: 8px;
        background: #fff;
        color: #37474f;
        text-align: left;
        cursor: pointer;
        transition: border-color 0.12s ease, background 0.12s ease, color 0.12s ease;

        &:hover:not(:disabled) {
            border-color: #64b5f6;
            background: #f3f9ff;
        }

        &:focus-visible {
            outline: 2px solid #1565c0;
            outline-offset: 1px;
        }

        &:disabled {
            cursor: default;
        }

        &.is-bypass:not(.is-current) {
            border-color: #ffcc80;
            background: #fff8f1;

            .mode-name {
                color: #e65100;
            }
        }

        &.is-current {
            border-color: #1565c0;
            background: #1565c0;
            color: #fff;

            .mode-name {
                color: rgba(255, 255, 255, 0.88);
            }
        }
    }

    .mode-no {
        flex: 0 0 auto;
        height: 14px;
        font-family: Consolas, 'Courier New', monospace;
        font-size: 14px;
        font-weight: 700;
        line-height: 14px;
    }

    .mode-name {
        flex: 1 1 auto;
        max-width: 100%;
        min-height: 28px;
        font-size: 11px;
        line-height: 1.25;
        color: #607d8b;
        white-space: normal;
        word-break: break-word;
        overflow: hidden;
    }
}
</style>
