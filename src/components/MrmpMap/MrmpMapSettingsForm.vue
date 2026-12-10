<template>
  <div class="map-settings-form">
    <div class="map-summary-card">
      <div class="map-summary-head">
        <strong>{{ mapName || mapId || '未命名圖資' }}</strong>
        <el-tag v-if="dirty" size="small" type="warning">未儲存</el-tag>
        <el-tag v-else-if="updateTime" size="small" type="success">已儲存</el-tag>
      </div>
      <dl class="map-summary-list">
        <dt>底圖</dt>
        <dd>{{ hasImage ? `${imageWidth} × ${imageHeight} px` : '尚未載入' }}</dd>
        <dt>實際範圍</dt>
        <dd>{{ mapExtentText }}</dd>
        <dt>更新時間</dt>
        <dd>{{ updateTimeText }}</dd>
      </dl>
      <p class="hint">實際範圍 = 底圖像素 × 解析度，可用來檢查解析度是否填對。</p>
    </div>

    <div class="settings-group">
      <h4>基本資料</h4>
      <div class="field">
        <span>地圖編號 <em class="required">*</em></span>
        <el-input
          :model-value="mapId"
          placeholder="map_id，例如 fab_A_floor_1"
          @update:model-value="(value) => $emit('update:mapId', value)"
          @change="$emit('changed')"
        />
      </div>
      <div class="field">
        <span>顯示名稱</span>
        <el-input
          :model-value="mapName"
          placeholder="未填時使用地圖編號"
          @update:model-value="(value) => $emit('update:mapName', value)"
          @change="$emit('changed')"
        />
      </div>
    </div>

    <div class="settings-group">
      <h4>
        座標換算
        <el-tooltip
          content="PNG 像素與 SLAM 座標的換算，同 ROS map yaml 的 resolution／origin；路徑規劃、AGV 位置顯示與導航都依此換算"
          placement="top"
        >
          <span class="tip">?</span>
        </el-tooltip>
      </h4>
      <div class="field">
        <span>解析度（m/px）</span>
        <el-input-number
          :model-value="resolution"
          :min="0.0001"
          :step="0.01"
          :precision="4"
          controls-position="right"
          class="full-width"
          @update:model-value="(value) => $emit('update:resolution', value)"
          @change="$emit('changed')"
        />
      </div>
      <div class="field">
        <span>原點（PNG 左下角對應的 SLAM 座標）</span>
        <div v-for="axis in originAxes" :key="axis.prop" class="labeled-input">
          <b>{{ axis.label }}</b>
          <el-input-number
            :model-value="$props[axis.prop]"
            :step="axis.step"
            :precision="axis.precision"
            controls-position="right"
            class="full-width"
            @update:model-value="(value) => $emit(`update:${axis.prop}`, value)"
            @change="$emit('changed')"
          />
          <small>{{ axis.unit }}</small>
        </div>
        <p class="hint">θ 以弧度輸入（同 map yaml），約 {{ originThetaDegText }}°。</p>
      </div>
    </div>
  </div>
</template>

<script>
const ORIGIN_AXES = [
  { prop: 'originX', label: 'X', unit: 'm', step: 0.001, precision: 3 },
  { prop: 'originY', label: 'Y', unit: 'm', step: 0.001, precision: 3 },
  { prop: 'originTheta', label: 'θ', unit: 'rad', step: 0.01, precision: 4 }
]

/** MRMP 圖資的基本資料與 PNG↔SLAM 換算參數；數值由父層持有，修改時發 update:* 與 changed。 */
export default {
  name: 'MrmpMapSettingsForm',
  props: {
    mapId: { type: String, default: '' },
    mapName: { type: String, default: '' },
    resolution: { type: Number, default: 0.05 },
    originX: { type: Number, default: 0 },
    originY: { type: Number, default: 0 },
    originTheta: { type: Number, default: 0 },
    hasImage: { type: Boolean, default: false },
    imageWidth: { type: Number, default: 0 },
    imageHeight: { type: Number, default: 0 },
    updateTimeText: { type: String, default: '—' },
    updateTime: { type: [Number, String], default: 0 },
    dirty: { type: Boolean, default: false }
  },
  emits: [
    'update:mapId',
    'update:mapName',
    'update:resolution',
    'update:originX',
    'update:originY',
    'update:originTheta',
    'changed'
  ],
  data() {
    return { originAxes: ORIGIN_AXES }
  },
  computed: {
    mapExtentText() {
      const resolution = Number(this.resolution)
      if (!this.hasImage || !(resolution > 0)) return '—'
      return `${(this.imageWidth * resolution).toFixed(2)} × ${(this.imageHeight * resolution).toFixed(2)} m`
    },
    originThetaDegText() {
      return ((Number(this.originTheta) || 0) * (180 / Math.PI)).toFixed(2)
    }
  }
}
</script>

<style scoped lang="scss">
.map-settings-form {
  --line: #c5ced8;
  --ink: #1b2430;
  --muted: #5d6b7a;
  text-align: left;
  color: var(--ink);
}

.map-summary-card {
  padding: 10px 12px;
  margin-bottom: 14px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #f8fafc;
}

.map-summary-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
  strong {
    font-size: 14px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.map-summary-list {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 3px 12px;
  margin: 0 0 6px;
  font-size: 12px;
  dt {
    color: var(--muted);
  }
  dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }
}

.settings-group {
  margin-bottom: 14px;
  h4 {
    display: flex;
    align-items: center;
    margin: 0 0 8px;
    padding-bottom: 4px;
    font-size: 13px;
    border-bottom: 1px solid var(--line);
  }
  .required {
    font-style: normal;
    color: #dc2626;
  }
}

.field {
  display: grid;
  gap: 4px;
  margin-bottom: 10px;
  > span {
    font-size: 12px;
    color: var(--muted);
  }
}

.labeled-input {
  display: grid;
  grid-template-columns: 18px 1fr 28px;
  align-items: center;
  gap: 6px;
  b {
    font-size: 13px;
    text-align: center;
  }
  small {
    font-size: 11px;
    color: var(--muted);
  }
}

.full-width {
  width: 100%;
}

.tip {
  display: inline-grid;
  place-items: center;
  width: 14px;
  height: 14px;
  margin-left: 4px;
  border-radius: 50%;
  border: 1px solid var(--line);
  font-size: 10px;
  color: var(--muted);
  cursor: help;
}

.hint {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  color: var(--muted);
}
</style>
