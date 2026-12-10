<template>
  <el-dialog
    :model-value="modelValue"
    title="路徑規劃參數"
    width="640px"
    top="6vh"
    append-to-body
    destroy-on-close
    @update:model-value="(value) => $emit('update:modelValue', value)"
    @open="loadOptions"
  >
    <div v-loading="loading" class="options-body">
      <p class="file-hint">
        參數檔：<code>{{ paramFilePath || '—' }}</code>
        <el-tag v-if="paramFileExists" size="small" type="success">已自訂</el-tag>
        <el-tag v-else size="small" type="info">使用預設值</el-tag>
      </p>
      <p class="hint">儲存後立即生效，免重啟；也可直接編輯參數檔，存檔後自動套用。</p>
      <el-alert v-if="navigationActive" type="warning" :closable="false" show-icon class="nav-alert">
        導航進行中：導航類參數（位置允差、逾時）會立即套用到這趟導航；速度、雷射組、閃避模式要下一趟才會生效。
      </el-alert>
      <el-alert v-if="errors.length" type="error" :closable="false" show-icon class="nav-alert">
        <div v-for="error in errors" :key="error">{{ error }}</div>
      </el-alert>

      <el-collapse v-if="form" v-model="openGroups">
        <el-collapse-item v-for="group in fieldGroups" :key="group.name" :name="group.name">
          <template #title>
            <span class="group-title">{{ group.title }}</span>
            <el-tag v-if="modifiedCount(group) > 0" size="small" type="warning" class="group-tag">
              {{ modifiedCount(group) }} 項已調整
            </el-tag>
          </template>
          <div v-for="field in group.fields" :key="field.key" class="option-row" :class="{ modified: isModified(field) }">
            <div class="option-label">
              <span>{{ field.label }}</span>
              <el-tooltip v-if="field.tip" :content="field.tip" placement="top">
                <span class="tip">?</span>
              </el-tooltip>
            </div>
            <div class="option-input">
              <el-switch v-if="field.type === 'bool'" v-model="form[field.key]" />
              <el-select v-else-if="field.type === 'select'" v-model="form[field.key]" style="width: 100%">
                <el-option v-for="choice in field.choices" :key="choice.value" :label="choice.label" :value="choice.value" />
              </el-select>
              <el-input-number
                v-else
                v-model="form[field.key]"
                :min="field.min"
                :max="field.max"
                :step="field.step"
                :precision="field.precision"
                controls-position="right"
                style="width: 100%"
              />
            </div>
            <div class="option-default">
              <span>預設 {{ displayValue(field, defaults[field.key]) }}</span>
              <el-button v-if="isModified(field)" link type="primary" size="small" @click="restoreField(field)">還原</el-button>
            </div>
          </div>
        </el-collapse-item>
      </el-collapse>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <el-button :disabled="busy || !paramFileExists" @click="resetAll">全部還原預設</el-button>
        <span class="spacer"></span>
        <el-button :disabled="busy" @click="$emit('update:modelValue', false)">取消</el-button>
        <el-button type="primary" :loading="saving" :disabled="busy || !form || !hasChanges" @click="save">儲存並套用</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script>
import { ElMessage, ElMessageBox } from 'element-plus'
import MrmpPathAPI from '@/api/MrmpPathAPI.js'

const DODGE_MODE_CHOICES = [
  { value: 0, label: '0：主幹道（不閃避）' },
  { value: 1, label: '1：閃避' },
  { value: 2, label: '2：Bay' },
  { value: 3, label: '3：窄門' }
]

/** 範圍需與後端 MrmpPathPlanningOptionsStore.Validate 一致。 */
const FIELD_GROUPS = [
  {
    name: 'vehicle',
    title: '車體與安全',
    fields: [
      { key: 'SafetyMarginCm', label: '安全距離（cm，四周各加）', min: 0, max: 100, step: 1, precision: 0, tip: '規劃面板未修改時使用此值；越大越安全，但窄道可能過不去' },
      { key: 'DefaultVehicleLengthCm', label: '備用車長（cm）', min: 10, max: 1000, step: 5, precision: 0, tip: '取不到系統參數車長時才使用' },
      { key: 'DefaultVehicleWidthCm', label: '備用車寬（cm）', min: 10, max: 1000, step: 5, precision: 0, tip: '取不到系統參數車寬時才使用' }
    ]
  },
  {
    name: 'preference',
    title: '路徑偏好',
    fields: [
      { key: 'ProximityInfluenceMeters', label: '靠牆代價範圍（m）', min: 0, max: 5, step: 0.1, precision: 2, tip: '車體所需間距之外，離牆多遠以內仍加代價；0 表示不加' },
      { key: 'ProximityCostWeight', label: '靠牆代價權重', min: 0, max: 100, step: 0.5, precision: 1, tip: '越大越傾向走通道中央，路徑可能變長' },
      { key: 'SpeedLimitAreaCostFactor', label: '限速區代價倍率', min: 1, max: 100, step: 0.5, precision: 1, tip: '越大越傾向繞開限速區；1 表示與一般區域相同' },
      { key: 'AllowReverse', label: '允許倒車', type: 'bool', tip: '窄道入站、退出死巷時可能需要倒車' },
      { key: 'ReverseCostFactor', label: '倒車代價倍率', min: 1, max: 100, step: 0.5, precision: 1, tip: '越大越傾向前進' }
    ]
  },
  {
    name: 'map',
    title: '圖資判讀',
    fields: [
      { key: 'OccupiedThreshold', label: '佔用門檻', min: 0, max: 1, step: 0.01, precision: 3, tip: '佔用機率高於此值視為障礙（ROS map_server occupied_thresh）' },
      { key: 'FreeThreshold', label: '可走門檻', min: 0, max: 1, step: 0.01, precision: 3, tip: '佔用機率低於此值視為可走；需小於佔用門檻' },
      { key: 'UnknownAsObstacle', label: '未知區視為障礙', type: 'bool', tip: '灰色、透明區域是否不可通行' }
    ]
  },
  {
    name: 'performance',
    title: '效能',
    fields: [
      { key: 'MaxPlanningCells', label: 'A* 格網上限（格）', min: 10000, max: 50000000, step: 100000, precision: 0, tip: '超過時自動降採樣；越大越精細，但越慢' },
      { key: 'MaxLatticeCells', label: '窄道轉向格網上限（格）', min: 10000, max: 5000000, step: 50000, precision: 0, tip: '每格約 110 bytes 記憶體；越大窄道越精細，但越慢' },
      { key: 'RotationCheckStepDegrees', label: '旋轉檢查間隔（度）', min: 0.5, max: 45, step: 0.5, precision: 1, tip: '原地旋轉碰撞檢查的角度間隔；越小越嚴謹' },
      { key: 'TimeoutMs', label: '規劃逾時（ms）', min: 500, max: 120000, step: 500, precision: 0 }
    ]
  },
  {
    name: 'navigation',
    title: '導航',
    fields: [
      { key: 'NavigationSpeedMps', label: '行駛速度上限（m/s）', min: 0.05, max: 2, step: 0.05, precision: 2 },
      { key: 'NavigationLaserMode', label: '雷射設定組', min: 0, max: 99, step: 1, precision: 0 },
      { key: 'NavigationDodgeMode', label: '閃避模式', type: 'select', choices: DODGE_MODE_CHOICES },
      { key: 'NavigationPositionToleranceMeters', label: '位置允差（m）', min: 0.05, max: 5, step: 0.05, precision: 2, tip: '車輛與起點、停靠點、終點的允許距離' },
      { key: 'NavigationDispatchTimeoutMs', label: '等待車控接手逾時（ms）', min: 1000, max: 120000, step: 1000, precision: 0 },
      { key: 'NavigationFreePointIdBase', label: '虛擬點號起始值', min: 1, max: 65535, step: 1, precision: 0, tip: '需避開圖資 Tag 與 VDA5050 圖資外點區段（30000 起）' }
    ]
  }
]

export default {
  name: 'MrmpPathOptionsDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    navigationActive: { type: Boolean, default: false }
  },
  emits: ['update:modelValue', 'saved'],
  data() {
    return {
      fieldGroups: FIELD_GROUPS,
      openGroups: ['vehicle', 'preference'],
      loading: false,
      saving: false,
      resetting: false,
      form: null,
      current: {},
      defaults: {},
      paramFilePath: '',
      paramFileExists: false,
      errors: []
    }
  },
  computed: {
    busy() {
      return this.loading || this.saving || this.resetting
    },
    allFields() {
      return FIELD_GROUPS.flatMap((group) => group.fields)
    },
    hasChanges() {
      return !!this.form && this.allFields.some((field) => !this.sameValue(this.form[field.key], this.current[field.key]))
    }
  },
  methods: {
    async loadOptions() {
      this.loading = true
      this.errors = []
      try {
        const result = await MrmpPathAPI.GetOptions()
        if (!result?.options) {
          ElMessage.error(result?.message || '讀取規劃參數失敗')
          return
        }
        this.applyResponse(result)
      } finally {
        this.loading = false
      }
    },
    applyResponse(result) {
      this.current = { ...result.options }
      this.defaults = { ...(result.defaults || {}) }
      this.form = { ...result.options }
      this.paramFilePath = result.paramFilePath || ''
      this.paramFileExists = !!result.paramFileExists
    },
    sameValue(a, b) {
      if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 1e-9
      return a === b
    },
    isModified(field) {
      return !!this.form && !this.sameValue(this.form[field.key], this.defaults[field.key])
    },
    modifiedCount(group) {
      return group.fields.filter((field) => this.isModified(field)).length
    },
    displayValue(field, value) {
      if (value === undefined || value === null) return '—'
      if (field.type === 'bool') return value ? '開' : '關'
      if (field.type === 'select') return field.choices.find((choice) => choice.value === value)?.label ?? String(value)
      return typeof value === 'number' ? value.toLocaleString() : String(value)
    },
    restoreField(field) {
      this.form[field.key] = this.defaults[field.key]
    },
    async save() {
      if (this.form.FreeThreshold >= this.form.OccupiedThreshold) {
        this.errors = ['可走門檻必須小於佔用門檻。']
        return
      }
      this.saving = true
      this.errors = []
      try {
        const result = await MrmpPathAPI.SaveOptions({ ...this.current, ...this.form })
        if (!result?.ok) {
          this.errors = result?.errors?.length ? result.errors : [result?.message || '儲存規劃參數失敗']
          return
        }
        this.applyResponse(result)
        ElMessage.success(result.message || '規劃參數已儲存並生效。')
        this.$emit('saved', result.options)
        this.$emit('update:modelValue', false)
      } finally {
        this.saving = false
      }
    },
    async resetAll() {
      try {
        await ElMessageBox.confirm('刪除參數檔並將所有規劃參數還原成預設值？', '還原預設', {
          type: 'warning',
          confirmButtonText: '還原',
          cancelButtonText: '取消'
        })
      } catch {
        return
      }
      this.resetting = true
      this.errors = []
      try {
        const result = await MrmpPathAPI.ResetOptions()
        if (!result?.ok) {
          this.errors = [result?.message || '還原規劃參數失敗']
          return
        }
        this.applyResponse(result)
        ElMessage.success(result.message || '已還原預設值。')
        this.$emit('saved', result.options)
      } finally {
        this.resetting = false
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.options-body {
  min-height: 200px;
}

.file-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 4px;
  font-size: 13px;

  code {
    padding: 1px 6px;
    border-radius: 4px;
    background: var(--el-fill-color-light);
    word-break: break-all;
  }
}

.hint {
  margin: 0 0 10px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.nav-alert {
  margin-bottom: 10px;
}

.group-title {
  font-weight: 600;
}

.group-tag {
  margin-left: 8px;
}

.option-row {
  display: grid;
  grid-template-columns: 1fr 200px 130px;
  align-items: center;
  gap: 10px;
  padding: 5px 6px;
  border-radius: 4px;

  &.modified {
    background: var(--el-color-warning-light-9);
  }
}

.option-label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
}

.tip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  font-size: 11px;
  color: var(--el-color-info);
  border: 1px solid var(--el-color-info-light-5);
  cursor: help;
}

.option-default {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.dialog-footer {
  display: flex;
  align-items: center;

  .spacer {
    flex: 1;
  }
}
</style>
