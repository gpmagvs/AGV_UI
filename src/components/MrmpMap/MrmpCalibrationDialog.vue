<template>
  <el-dialog
    :model-value="modelValue"
    :title="image ? '更換底圖' : '修改解析度與原點'"
    width="520px"
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="(value) => $emit('update:modelValue', value)"
  >
    <div class="calibration-dialog">
      <p v-if="image" class="image-info">{{ image.name }}・{{ image.width }} × {{ image.height }} px</p>

      <table class="calibration-table">
        <thead>
          <tr>
            <th></th>
            <th>目前</th>
            <th>新的</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="field in fields" :key="field.prop">
            <td>{{ field.label }}</td>
            <td>{{ current[field.prop] }}</td>
            <td>
              <el-input-number
                v-model="form[field.prop]"
                :min="field.min"
                :step="field.step"
                controls-position="right"
                class="full-width"
              />
            </td>
          </tr>
          <tr>
            <td>實際範圍</td>
            <td>{{ extentText(currentSize, current.resolution) }}</td>
            <td>{{ extentText(newSize, form.resolution) }}</td>
          </tr>
        </tbody>
      </table>
      <p class="hint">原點是 PNG 左下角對應的 SLAM 座標；θ 以弧度輸入（同 map yaml）。</p>

      <div v-if="hasItems" class="keep-group">
        <strong>現有的站點與區域</strong>
        <el-radio-group v-model="keep" class="keep-options">
          <el-radio label="slam" :disabled="!canKeepPosition">保持實際位置：依新的解析度與原點換算像素</el-radio>
          <el-radio label="pixel">保持像素位置：不換算，用於修正填錯的參數</el-radio>
        </el-radio-group>
        <p v-if="!canKeepPosition" class="hint">原圖資沒有解析度或原點，無法得知站點的實際位置。</p>
      </div>

      <p v-if="image && unchanged" class="warn-text">解析度與原點和目前相同，請確認新底圖也適用。</p>
      <p class="hint">套用後先在畫面預覽，按「儲存」才會寫入車上。</p>
    </div>

    <template #footer>
      <el-button @click="$emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :disabled="!valid || (!image && unchanged)" @click="apply">套用</el-button>
    </template>
  </el-dialog>
</template>

<script>
import { isSameCalibration } from '@/utils/mrmpCalibration.js'

const CALIBRATION_FIELDS = [
  { prop: 'resolution', label: '解析度（m/px）', step: 0.01, min: 0.0001 },
  { prop: 'originX', label: '原點 X（m）', step: 0.001 },
  { prop: 'originY', label: '原點 Y（m）', step: 0.001 },
  { prop: 'originTheta', label: '原點 θ（rad）', step: 0.01 }
]

/** 更換底圖或修改解析度／原點：全部填完才一次套用，避免以「新解析度配舊原點」換算站點。 */
export default {
  name: 'MrmpCalibrationDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    /** 要更換的底圖 { name, width, height }；只改參數時為 null。 */
    image: { type: Object, default: null },
    /** 目前的 { resolution, originX, originY, originTheta }。 */
    current: { type: Object, required: true },
    /** 目前底圖 { width, height }。 */
    currentSize: { type: Object, required: true },
    hasItems: { type: Boolean, default: false },
    canKeepPosition: { type: Boolean, default: true }
  },
  emits: ['update:modelValue', 'apply'],
  data() {
    return {
      fields: CALIBRATION_FIELDS,
      form: { ...this.current },
      keep: 'slam'
    }
  },
  computed: {
    newSize() {
      return this.image || this.currentSize
    },
    valid() {
      return CALIBRATION_FIELDS.every((field) => Number.isFinite(this.form[field.prop])) && this.form.resolution > 0
    },
    unchanged() {
      return isSameCalibration(this.form, this.current)
    }
  },
  watch: {
    modelValue(visible) {
      if (!visible) return
      this.form = { ...this.current }
      this.keep = this.canKeepPosition ? 'slam' : 'pixel'
    }
  },
  methods: {
    extentText(size, resolution) {
      if (!(size.width > 0) || !(resolution > 0)) return '—'
      return `${(size.width * resolution).toFixed(2)} × ${(size.height * resolution).toFixed(2)} m`
    },
    apply() {
      this.$emit('apply', { calibration: { ...this.form }, keep: this.keep })
    }
  }
}
</script>

<style scoped lang="scss">
.calibration-dialog {
  text-align: left;
  color: #1b2430;
}

.image-info {
  margin: 0 0 10px;
  font-weight: 600;
  word-break: break-all;
}

.calibration-table {
  width: 100%;
  margin-bottom: 6px;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  th,
  td {
    padding: 4px 8px 4px 0;
    text-align: left;
  }
  th {
    color: #5d6b7a;
    font-weight: 500;
  }
}

.full-width {
  width: 100%;
}

.keep-group {
  margin: 14px 0 10px;
}

.keep-options {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.hint {
  margin: 0 0 6px;
  font-size: 12px;
  line-height: 1.45;
  color: #5d6b7a;
}

.warn-text {
  margin: 0 0 6px;
  font-size: 13px;
  color: #b45309;
}
</style>
