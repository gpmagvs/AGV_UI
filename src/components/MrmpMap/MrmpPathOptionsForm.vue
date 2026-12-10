<template>
  <div v-loading="loading" class="options-form">
    <p class="file-line">
      <span>參數檔</span>
      <code :title="paramFilePath">{{ paramFilePath || '—' }}</code>
      <el-tag v-if="paramFileExists" size="small" type="success">已自訂</el-tag>
      <el-tag v-else size="small" type="info">預設值</el-tag>
    </p>
    <p class="hint">儲存後立即生效，免重啟。</p>
    <el-alert v-if="navigationActive" type="warning" :closable="false" show-icon class="form-alert">
      導航中：位置允差、接手逾時會立即套用；速度、雷射組、閃避模式下一趟才生效。
    </el-alert>
    <el-alert v-if="errors.length" type="error" :closable="false" show-icon class="form-alert">
      <div v-for="error in errors" :key="error">{{ error }}</div>
    </el-alert>

    <el-collapse v-if="form" v-model="openGroups" class="option-groups">
      <el-collapse-item v-for="group in fieldGroups" :key="group.name" :name="group.name">
        <template #title>
          <span class="group-title">{{ group.title }}</span>
          <el-tag v-if="modifiedCount(group) > 0" size="small" type="warning" class="group-tag">
            {{ modifiedCount(group) }} 項已調整
          </el-tag>
        </template>
        <div v-for="field in group.fields" :key="field.key" class="option-row" :class="{ modified: isModified(field) }">
          <div class="option-head">
            <span class="option-label">
              {{ field.label }}
              <el-tooltip v-if="field.tip" :content="field.tip" placement="top">
                <i class="bi bi-question-circle tip-icon"></i>
              </el-tooltip>
            </span>
            <span class="option-default">
              預設 {{ displayValue(field, defaults[field.key]) }}
              <el-button v-if="isModified(field)" link type="primary" size="small" @click="restoreField(field)">還原</el-button>
            </span>
          </div>
          <el-switch v-if="field.type === 'bool'" v-model="form[field.key]" />
          <el-select v-else-if="field.type === 'select'" v-model="form[field.key]" class="full-width">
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
            class="full-width"
          />
        </div>
      </el-collapse-item>
    </el-collapse>

    <div class="form-actions">
      <el-button :disabled="busy || !paramFileExists" @click="resetAll">全部還原預設</el-button>
      <el-button :disabled="busy || !hasChanges" @click="discardChanges">放棄修改</el-button>
      <el-button type="primary" :loading="saving" :disabled="busy || !form || !hasChanges" @click="save">儲存並套用</el-button>
    </div>
  </div>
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
    name: 'safety',
    title: '安全',
    fields: [
      { key: 'SafetyMarginCm', label: '安全距離（cm，四周各加）', min: 0, max: 100, step: 1, precision: 0, tip: '越大越安全，但窄道可能過不去' },
      { key: 'UnknownAsObstacle', label: '未知區視為障礙', type: 'bool', tip: '灰色、透明區域是否不可通行' },
      { key: 'AllowReverse', label: '允許倒車', type: 'bool', tip: '窄道入站、退出死巷時可能需要倒車' }
    ]
  },
  {
    name: 'preference',
    title: '路徑偏好',
    fields: [
      { key: 'ProximityInfluenceMeters', label: '靠牆代價範圍（m）', min: 0, max: 5, step: 0.1, precision: 2, tip: '車體所需間距之外，離牆多遠以內仍加代價；0 表示不加' },
      { key: 'ProximityCostWeight', label: '靠牆代價權重', min: 0, max: 100, step: 0.5, precision: 1, tip: '越大越傾向走通道中央，路徑可能變長' },
      { key: 'SpeedLimitAreaCostFactor', label: '限速區代價倍率', min: 1, max: 100, step: 0.5, precision: 1, tip: '越大越傾向繞開限速區；1 表示與一般區域相同' },
      { key: 'ReverseCostFactor', label: '倒車代價倍率', min: 1, max: 100, step: 0.5, precision: 1, tip: '越大越傾向前進' }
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
  },
  {
    name: 'map',
    title: '圖資判讀',
    fields: [
      { key: 'OccupiedThreshold', label: '佔用門檻', min: 0, max: 1, step: 0.01, precision: 3, tip: '佔用機率高於此值視為障礙（ROS map_server occupied_thresh）' },
      { key: 'FreeThreshold', label: '可走門檻', min: 0, max: 1, step: 0.01, precision: 3, tip: '佔用機率低於此值視為可走；需小於佔用門檻' }
    ]
  },
  {
    name: 'performance',
    title: '效能與備用值',
    fields: [
      { key: 'MaxPlanningCells', label: 'A* 格網上限（格）', min: 10000, max: 50000000, step: 100000, precision: 0, tip: '超過時自動降採樣；越大越精細，但越慢' },
      { key: 'MaxLatticeCells', label: '窄道轉向格網上限（格）', min: 10000, max: 5000000, step: 50000, precision: 0, tip: '每格約 110 bytes 記憶體；越大窄道越精細，但越慢' },
      { key: 'RotationCheckStepDegrees', label: '旋轉檢查間隔（度）', min: 0.5, max: 45, step: 0.5, precision: 1, tip: '原地旋轉碰撞檢查的角度間隔；越小越嚴謹' },
      { key: 'TimeoutMs', label: '規劃逾時（ms）', min: 500, max: 120000, step: 500, precision: 0 },
      { key: 'DefaultVehicleLengthCm', label: '備用車長（cm）', min: 10, max: 1000, step: 5, precision: 0, tip: '取不到系統參數車長時才使用' },
      { key: 'DefaultVehicleWidthCm', label: '備用車寬（cm）', min: 10, max: 1000, step: 5, precision: 0, tip: '取不到系統參數車寬時才使用' }
    ]
  }
]

/** 路徑規劃與導航參數（車上參數檔）；存檔後發 saved 讓頁面重新規劃。 */
export default {
  name: 'MrmpPathOptionsForm',
  props: {
    navigationActive: { type: Boolean, default: false }
  },
  emits: ['saved'],
  data() {
    return {
      fieldGroups: FIELD_GROUPS,
      openGroups: ['safety', 'preference'],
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
  mounted() {
    this.loadOptions()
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
    discardChanges() {
      this.form = { ...this.current }
      this.errors = []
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
.options-form {
  --line: #d5dde5;
  --muted: #5d6b7a;
  min-height: 200px;
  text-align: left;
}

.file-line {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 2px;
  font-size: 12px;
  color: var(--muted);
  code {
    flex: 1;
    min-width: 0;
    padding: 1px 6px;
    border-radius: 4px;
    background: #f1f5f9;
    color: #1b2430;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.hint {
  margin: 0 0 10px;
  font-size: 12px;
  color: var(--muted);
}

.form-alert {
  margin-bottom: 10px;
}

.option-groups {
  border-top: 1px solid var(--line);
}

.group-title {
  font-weight: 600;
}

.group-tag {
  margin-left: 8px;
}

.option-row {
  display: grid;
  gap: 4px;
  padding: 6px 8px;
  margin-bottom: 4px;
  border-radius: 6px;
  &.modified {
    background: #fff7e6;
  }
}

.option-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.option-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
}

.tip-icon {
  font-size: 12px;
  color: var(--muted);
  cursor: help;
}

.option-default {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--muted);
  white-space: nowrap;
}

.full-width {
  width: 100%;
}

.form-actions {
  position: sticky;
  bottom: 0;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 0 4px;
  background: #fff;
  border-top: 1px solid var(--line);
}
</style>
