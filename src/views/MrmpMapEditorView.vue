<template>
  <div class="mrmp-map-editor">
    <header class="editor-header">
      <div class="header-identity">
        <h1>MRMP 圖資</h1>
        <p class="header-status">{{ statusLine }}</p>
      </div>
      <div class="header-actions">
        <label class="file-btn">
          載入 PNG
          <input ref="pngInput" type="file" accept="image/png" @change="onPngSelected" />
        </label>
        <el-button type="primary" :loading="saving" @click="saveAll">儲存</el-button>
        <el-button @click="fitMap" :disabled="!hasImage">回到全圖</el-button>
        <el-dropdown trigger="click" @command="onMoreCommand">
          <el-button>
            更多
            <span class="more-caret">▾</span>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="reload">重新載入本地</el-dropdown-item>
              <el-dropdown-item command="download" :disabled="!mapId">下載 active-map.json</el-dropdown-item>
              <el-dropdown-item divided command="clear" class="danger-item">清除本地圖資</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </header>

    <main class="editor-main" :class="{ 'panel-collapsed': panelCollapsed }">
      <section class="stage-wrap">
        <div ref="mapHost" class="ol-host"></div>

        <div v-if="!hasImage" class="empty-state">
          <div class="empty-card">
            <h2>尚未載入地圖影像</h2>
            <p>請先載入 PNG 底圖，再放置站點或繪製區域。</p>
            <el-button type="primary" size="large" @click="triggerPngPick">載入 PNG</el-button>
          </div>
        </div>

        <div class="mode-bar" v-show="hasImage">
          <div class="mode-seg">
            <button
              v-for="m in modes"
              :key="m.id"
              type="button"
              class="mode-btn"
              :class="{ active: mode === m.id }"
              @click="setMode(m.id)"
            >
              {{ m.label }}
            </button>
          </div>
          <p class="mode-hint">{{ modeHint }}</p>
          <div v-if="mode === 'station'" class="mode-defaults">
            <el-select v-model="defaultStationType" size="small" style="width: 150px">
              <el-option
                v-for="t in stationTypes"
                :key="t"
                :label="stationTypeLabel(t)"
                :value="t"
              />
            </el-select>
            <el-input-number
              v-model="defaultTheta"
              size="small"
              :min="0"
              :max="359.999"
              :step="1"
              controls-position="right"
            />
            <span class="unit">° 朝向</span>
          </div>
          <div v-else-if="mode === 'area'" class="mode-defaults">
            <el-select v-model="defaultAreaType" size="small" style="width: 160px">
              <el-option
                v-for="t in areaTypes"
                :key="t"
                :label="areaTypeLabel(t)"
                :value="t"
              />
            </el-select>
            <span class="unit">雙擊結束多邊形</span>
          </div>
        </div>

        <div class="coords" v-show="hasImage">像素 {{ cursorText }}</div>
      </section>

      <aside class="right-panel" :class="{ collapsed: panelCollapsed }">
        <button
          type="button"
          class="panel-toggle"
          :title="panelCollapsed ? '展開面板' : '收合面板'"
          @click="panelCollapsed = !panelCollapsed"
        >
          {{ panelCollapsed ? '‹' : '›' }}
        </button>

        <div v-show="!panelCollapsed" class="panel-body">
          <el-tabs v-model="listTab" class="list-tabs">
            <el-tab-pane :label="`站點 (${stations.length})`" name="station">
              <div class="legend">
                <span v-for="t in stationTypes" :key="t" class="legend-item">
                  <i class="dot" :style="{ background: stationColor(t) }"></i>
                  {{ stationTypeLabel(t) }}
                </span>
              </div>
              <div class="list">
                <button
                  v-for="s in stations"
                  :key="s.id"
                  type="button"
                  class="item"
                  :class="{ selected: selected?.kind === 'station' && selected.id === s.id }"
                  @click="selectItem('station', s.id)"
                >
                  <strong>{{ s.name || s.id }}</strong>
                  <small>{{ stationTypeLabel(s.type) }} · ({{ fmt(s.node_x) }}, {{ fmt(s.node_y) }}) · {{ s.theta ?? 0 }}°</small>
                </button>
                <p v-if="!stations.length" class="hint">尚無站點。切換「站點」模式後在地圖上點一下即可放置。</p>
              </div>
            </el-tab-pane>
            <el-tab-pane :label="`區域 (${areas.length})`" name="area">
              <div class="legend">
                <span v-for="t in areaTypes" :key="t" class="legend-item">
                  <i class="swatch" :style="{ background: areaFill(t) }"></i>
                  {{ areaTypeLabel(t) }}
                </span>
              </div>
              <div class="list">
                <button
                  v-for="a in areas"
                  :key="a.id"
                  type="button"
                  class="item"
                  :class="{ selected: selected?.kind === 'area' && selected.id === a.id }"
                  @click="selectItem('area', a.id)"
                >
                  <strong>{{ a.name || a.id }}</strong>
                  <small>{{ areaTypeLabel(a.type) }} · {{ a.nodes.length }} 點</small>
                </button>
                <p v-if="!areas.length" class="hint">尚無區域。切換「區域」模式後在地圖上繪製多邊形，雙擊結束。</p>
              </div>
            </el-tab-pane>
          </el-tabs>

          <el-collapse v-model="settingsOpen" class="settings-collapse">
            <el-collapse-item title="地圖設定" name="settings">
              <div class="field">
                <span>地圖編號</span>
                <el-input v-model="mapId" placeholder="map_id，例如 fab_A_floor_1" @change="markDirty" />
              </div>
              <div class="field">
                <span>顯示名稱</span>
                <el-input v-model="mapName" placeholder="map_name" @change="markDirty" />
              </div>
              <div class="field">
                <span>更新時間</span>
                <el-input :model-value="updateTimeDisplay" readonly />
              </div>
              <div class="field">
                <span>
                  解析度（m/px）
                  <el-tooltip content="底圖每個像素對應的實際距離（公尺）" placement="top">
                    <span class="tip">?</span>
                  </el-tooltip>
                </span>
                <el-input-number
                  v-model="resolution"
                  :min="0.0001"
                  :step="0.01"
                  :precision="4"
                  style="width: 100%"
                  @change="markDirty"
                />
              </div>
              <div class="field">
                <span>
                  原點 X／Y（公尺）
                  <el-tooltip content="PNG 左下角 (0,0) 對應的 SLAM 原點座標" placement="top">
                    <span class="tip">?</span>
                  </el-tooltip>
                </span>
                <div class="xy-row">
                  <el-input-number v-model="originX" :step="0.001" :precision="3" @change="markDirty" />
                  <el-input-number v-model="originY" :step="0.001" :precision="3" @change="markDirty" />
                </div>
              </div>
              <div class="field">
                <span>原點 θ（弧度）</span>
                <el-input-number
                  v-model="originTheta"
                  :step="0.01"
                  :precision="4"
                  style="width: 100%"
                  @change="markDirty"
                />
              </div>
              <p class="hint muted">{{ imageInfo }}</p>
            </el-collapse-item>
          </el-collapse>

          <div v-if="selected" class="edit-box">
            <div class="edit-title">
              <h3>{{ selected.kind === 'station' ? '站點屬性' : '區域屬性' }}</h3>
              <el-button type="danger" text @click="deleteSelected">刪除</el-button>
            </div>
            <div class="field">
              <span>編號</span>
              <el-input v-model="editId" @change="applyEditLive" />
            </div>
            <div class="field">
              <span>名稱</span>
              <el-input v-model="editName" @change="applyEditLive" />
            </div>
            <div class="field">
              <span>類型</span>
              <el-select v-model="editType" style="width: 100%" @change="applyEditLive">
                <el-option
                  v-for="t in editTypeOptions"
                  :key="t"
                  :label="selected.kind === 'station' ? stationTypeLabel(t) : areaTypeLabel(t)"
                  :value="t"
                />
              </el-select>
            </div>
            <template v-if="selected.kind === 'station'">
              <div class="field">
                <span>朝向（度）</span>
                <el-input-number
                  v-model="editTheta"
                  :min="0"
                  :max="359.999"
                  style="width: 100%"
                  @change="applyEditLive"
                />
              </div>
              <div class="field">
                <span>座標 X／Y（像素）</span>
                <div class="xy-row">
                  <el-input-number v-model="editX" :step="0.1" @change="applyEditLive" />
                  <el-input-number v-model="editY" :step="0.1" @change="applyEditLive" />
                </div>
              </div>
            </template>
          </div>
          <p v-else class="hint pick-hint">在地圖或清單中選取項目以編輯屬性。</p>
        </div>
      </aside>
    </main>
  </div>
</template>

<script>
import 'ol/ol.css'
import Map from 'ol/Map'
import View from 'ol/View'
import Feature from 'ol/Feature'
import { defaults as defaultControls } from 'ol/control'
import { defaults as defaultInteractions } from 'ol/interaction'
import Draw from 'ol/interaction/Draw'
import Select from 'ol/interaction/Select'
import Translate from 'ol/interaction/Translate'
import ImageLayer from 'ol/layer/Image'
import VectorLayer from 'ol/layer/Vector'
import ImageStatic from 'ol/source/ImageStatic'
import VectorSource from 'ol/source/Vector'
import Projection from 'ol/proj/Projection'
import { getCenter } from 'ol/extent'
import Point from 'ol/geom/Point'
import Polygon from 'ol/geom/Polygon'
import { Circle as CircleStyle, Fill, Stroke, Style, Text } from 'ol/style'
import { click as clickCondition } from 'ol/events/condition'
import { unByKey } from 'ol/Observable'
import { ElMessage, ElMessageBox } from 'element-plus'
import MrmpMapAPI from '@/api/MrmpMapAPI.js'

const STATION_LABELS = {
  PASSNODE: '通過點',
  WORK_STATION: '工作站',
  CHARGE_STATION: '充電站',
  INTERACTION_POINT: '互動點'
}

const AREA_LABELS = {
  RESTRICTED_AREA: '禁行區',
  SPEED_LIMIT_AREA: '限速區',
  SHELTER_AREA: '庇護區'
}

export default {
  name: 'MrmpMapEditorView',
  data() {
    return {
      modes: [
        { id: 'select', label: '選取' },
        { id: 'station', label: '站點' },
        { id: 'area', label: '區域' }
      ],
      mode: 'select',
      listTab: 'station',
      settingsOpen: [],
      panelCollapsed: false,
      dirty: false,
      saving: false,
      mapId: '',
      mapName: '',
      updateTime: 0,
      resolution: 0.05,
      originX: -61.175,
      originY: -65.395,
      originTheta: 0,
      stations: [],
      areas: [],
      stationTypes: ['PASSNODE', 'WORK_STATION', 'CHARGE_STATION', 'INTERACTION_POINT'],
      areaTypes: ['RESTRICTED_AREA', 'SPEED_LIMIT_AREA', 'SHELTER_AREA'],
      defaultStationType: 'PASSNODE',
      defaultAreaType: 'RESTRICTED_AREA',
      defaultTheta: 0,
      imageWidth: 0,
      imageHeight: 0,
      hasImage: false,
      imageObjectUrl: null,
      pendingLocalFile: null,
      selected: null,
      cursorText: '—',
      editId: '',
      editName: '',
      editType: '',
      editTheta: 0,
      editX: 0,
      editY: 0,
      applyingEdit: false,
      olMap: null,
      imageLayer: null,
      extentBorderSource: null,
      stationSource: null,
      areaSource: null,
      drawInteraction: null,
      selectInteraction: null,
      translateInteraction: null,
      clickKey: null,
      pointerKey: null
    }
  },
  computed: {
    imageInfo() {
      if (!this.hasImage) return '尚未載入底圖。'
      return `底圖 ${this.imageWidth} × ${this.imageHeight} px`
    },
    editTypeOptions() {
      return this.selected?.kind === 'station' ? this.stationTypes : this.areaTypes
    },
    modeHint() {
      if (this.mode === 'select') return '點選站點或區域；可拖曳站點調整位置。'
      if (this.mode === 'station') return '在地圖上點一下放置站點。'
      return '點擊加入頂點，雙擊結束繪製。'
    },
    statusLine() {
      const name = this.mapName || this.mapId || '未命名地圖'
      const img = this.hasImage ? '已載入底圖' : '無底圖'
      const dirty = this.dirty ? ' · 未儲存' : ''
      return `${name} · ${img}${dirty}`
    },
    updateTimeDisplay() {
      if (!this.updateTime) return '—'
      const d = new Date(Number(this.updateTime))
      if (Number.isNaN(d.getTime())) return String(this.updateTime)
      return d.toLocaleString()
    }
  },
  watch: {
    panelCollapsed() {
      this.$nextTick(() => this.olMap?.updateSize())
    }
  },
  mounted() {
    this.initMap()
    this.reloadFromServer()
  },
  beforeUnmount() {
    this.teardownMap()
    this.clearImageObject()
  },
  methods: {
    stationTypeLabel(type) {
      return STATION_LABELS[type] || type
    },
    areaTypeLabel(type) {
      return AREA_LABELS[type] || type
    },
    fmt(n) {
      return Number(n || 0).toFixed(1)
    },
    markDirty() {
      this.dirty = true
    },
    notify(text, kind = 'info') {
      if (!text) return
      if (kind === 'error') ElMessage.error(text)
      else if (kind === 'ok' || kind === 'success') ElMessage.success(text)
      else if (kind === 'warning') ElMessage.warning(text)
      else ElMessage.info(text)
    },
    triggerPngPick() {
      this.$refs.pngInput?.click()
    },
    onMoreCommand(cmd) {
      if (cmd === 'reload') this.reloadFromServer()
      else if (cmd === 'download') this.downloadActiveMapJson()
      else if (cmd === 'clear') this.clearLocal()
    },
    /** 本地 pixel（左下原點、Y 向上）與 OL 座標一致 */
    toOl(x, y) {
      return [Number(x), Number(y)]
    },
    fromOl(coord) {
      return { x: Number(coord[0]), y: Number(coord[1]) }
    },
    uniqueId(prefix, existing) {
      let i = existing.length + 1
      let id = `${prefix}_${String(i).padStart(2, '0')}`
      const ids = new Set(existing.map((e) => e.id))
      while (ids.has(id)) {
        i++
        id = `${prefix}_${String(i).padStart(2, '0')}`
      }
      return id
    },
    normalizeStation(s) {
      return {
        id: s.id,
        name: s.name || s.id,
        type: s.type,
        node_x: Number(s.node_x),
        node_y: Number(s.node_y),
        theta: s.theta == null ? 0 : Number(s.theta)
      }
    },
    normalizeArea(a) {
      return {
        id: a.id,
        name: a.name || a.id,
        type: a.type,
        nodes: (a.nodes || []).map((n) => [Number(n[0]), Number(n[1])])
      }
    },
    stationColor(type) {
      if (type === 'WORK_STATION') return '#0b6e4f'
      if (type === 'CHARGE_STATION') return '#b45309'
      if (type === 'INTERACTION_POINT') return '#7c3aed'
      return '#2563eb'
    },
    areaFill(type) {
      if (type === 'RESTRICTED_AREA') return 'rgba(159, 18, 57, 0.28)'
      if (type === 'SPEED_LIMIT_AREA') return 'rgba(180, 83, 9, 0.28)'
      return 'rgba(37, 99, 235, 0.28)'
    },
    stationStyle(feature) {
      const type = feature.get('type') || 'PASSNODE'
      const selected = this.selected?.kind === 'station' && this.selected.id === feature.get('id')
      const color = this.stationColor(type)
      return new Style({
        image: new CircleStyle({
          radius: selected ? 9 : 7,
          fill: new Fill({ color }),
          stroke: new Stroke({ color: '#fff', width: 2 })
        }),
        text: new Text({
          text: feature.get('name') || feature.get('id') || '',
          offsetY: -16,
          font: '12px Segoe UI, Microsoft JhengHei, sans-serif',
          fill: new Fill({ color: '#1a2330' }),
          stroke: new Stroke({ color: '#fff', width: 3 })
        })
      })
    },
    areaStyle(feature) {
      const type = feature.get('type') || 'RESTRICTED_AREA'
      const selected = this.selected?.kind === 'area' && this.selected.id === feature.get('id')
      return new Style({
        fill: new Fill({ color: this.areaFill(type) }),
        stroke: new Stroke({
          color: selected ? '#0b6e4f' : '#334155',
          width: selected ? 2.5 : 1.5
        }),
        text: new Text({
          text: feature.get('name') || feature.get('id') || '',
          font: '12px Segoe UI, Microsoft JhengHei, sans-serif',
          fill: new Fill({ color: '#1a2330' }),
          stroke: new Stroke({ color: '#fff', width: 3 })
        })
      })
    },
    initMap() {
      this.stationSource = new VectorSource()
      this.areaSource = new VectorSource()
      this.extentBorderSource = new VectorSource()

      const extentBorderLayer = new VectorLayer({
        source: this.extentBorderSource,
        style: new Style({
          fill: new Fill({ color: 'rgba(0, 0, 0, 0)' }),
          stroke: new Stroke({
            color: '#f59e0b',
            width: 2,
            lineDash: [8, 5]
          })
        }),
        zIndex: 1.5
      })
      const stationLayer = new VectorLayer({
        source: this.stationSource,
        style: (f) => this.stationStyle(f),
        zIndex: 3
      })
      const areaLayer = new VectorLayer({
        source: this.areaSource,
        style: (f) => this.areaStyle(f),
        zIndex: 2
      })

      this.olMap = new Map({
        target: this.$refs.mapHost,
        layers: [extentBorderLayer, areaLayer, stationLayer],
        controls: defaultControls({ zoom: true, rotate: false, attribution: false }),
        interactions: defaultInteractions({ doubleClickZoom: false }),
        view: new View({
          center: [0, 0],
          zoom: 1,
          minZoom: 0,
          maxZoom: 8
        })
      })

      this.selectInteraction = new Select({
        layers: [stationLayer, areaLayer],
        condition: clickCondition,
        style: null
      })
      this.selectInteraction.on('select', (evt) => {
        const feature = evt.selected[0]
        if (!feature) {
          this.selected = null
          return
        }
        const kind = feature.get('kind')
        const id = feature.get('id')
        if (kind && id) {
          this.listTab = kind === 'station' ? 'station' : 'area'
          this.selectItem(kind, id, false)
        }
      })

      this.translateInteraction = new Translate({
        features: this.selectInteraction.getFeatures(),
        layers: [stationLayer]
      })
      this.translateInteraction.on('translateend', (evt) => {
        evt.features.forEach((feature) => {
          if (feature.get('kind') !== 'station') return
          const id = feature.get('id')
          const s = this.stations.find((x) => x.id === id)
          if (!s) return
          const p = this.fromOl(feature.getGeometry().getCoordinates())
          s.node_x = p.x
          s.node_y = p.y
          if (this.selected?.id === id) {
            this.editX = s.node_x
            this.editY = s.node_y
          }
          this.markDirty()
        })
      })

      this.olMap.addInteraction(this.selectInteraction)
      this.olMap.addInteraction(this.translateInteraction)

      this.pointerKey = this.olMap.on('pointermove', (evt) => {
        if (!evt.coordinate) return
        const p = this.fromOl(evt.coordinate)
        this.cursorText = `${p.x.toFixed(1)}, ${p.y.toFixed(1)}`
      })

      this.clickKey = this.olMap.on('singleclick', (evt) => {
        if (this.mode !== 'station') return
        if (!this.hasImage) {
          this.notify('請先載入 PNG。', 'error')
          return
        }
        const p = this.fromOl(evt.coordinate)
        const id = this.uniqueId('station', this.stations)
        this.stations.push({
          id,
          name: id,
          type: this.defaultStationType,
          node_x: p.x,
          node_y: p.y,
          theta: ((Number(this.defaultTheta) % 360) + 360) % 360
        })
        this.markDirty()
        this.refreshStationFeatures()
        this.listTab = 'station'
        this.selectItem('station', id)
      })

      this.setMode('select')
    },
    teardownMap() {
      if (this.drawInteraction) {
        this.olMap?.removeInteraction(this.drawInteraction)
        this.drawInteraction = null
      }
      if (this.selectInteraction) {
        this.olMap?.removeInteraction(this.selectInteraction)
        this.selectInteraction = null
      }
      if (this.translateInteraction) {
        this.olMap?.removeInteraction(this.translateInteraction)
        this.translateInteraction = null
      }
      if (this.clickKey) {
        unByKey(this.clickKey)
        this.clickKey = null
      }
      if (this.pointerKey) {
        unByKey(this.pointerKey)
        this.pointerKey = null
      }
      if (this.olMap) {
        this.olMap.setTarget(null)
        this.olMap = null
      }
    },
    clearImageObject() {
      if (this.imageObjectUrl) URL.revokeObjectURL(this.imageObjectUrl)
      this.imageObjectUrl = null
      this.pendingLocalFile = null
    },
    setMode(id) {
      this.mode = id
      if (!this.olMap) return

      if (this.drawInteraction) {
        this.olMap.removeInteraction(this.drawInteraction)
        this.drawInteraction = null
      }

      const selecting = id === 'select'
      this.selectInteraction?.setActive(selecting)
      this.translateInteraction?.setActive(selecting)

      if (id === 'area') {
        if (!this.hasImage) {
          this.notify('請先載入 PNG。', 'error')
          return
        }
        this.drawInteraction = new Draw({
          source: this.areaSource,
          type: 'Polygon',
          style: new Style({
            fill: new Fill({ color: this.areaFill(this.defaultAreaType) }),
            stroke: new Stroke({ color: '#0b6e4f', width: 2, lineDash: [6, 4] })
          })
        })
        this.drawInteraction.on('drawend', (evt) => {
          const geometry = evt.feature.getGeometry()
          const ring = geometry.getCoordinates()[0] || []
          const nodes = ring.slice(0, -1).map((c) => {
            const p = this.fromOl(c)
            return [p.x, p.y]
          })
          if (nodes.length < 3) {
            this.$nextTick(() => this.areaSource.removeFeature(evt.feature))
            this.notify('區域至少需要 3 個點。', 'error')
            return
          }
          const id = this.uniqueId('area', this.areas)
          this.areas.push({
            id,
            name: id,
            type: this.defaultAreaType,
            nodes
          })
          this.markDirty()
          this.$nextTick(() => {
            this.areaSource.removeFeature(evt.feature)
            this.refreshAreaFeatures()
            this.listTab = 'area'
            this.selectItem('area', id)
            this.notify(`已新增區域 ${id}`, 'ok')
          })
        })
        this.olMap.addInteraction(this.drawInteraction)
      }
    },
    async setBackgroundImage(url) {
      const img = await this.loadHtmlImage(url)
      const width = img.naturalWidth || img.width
      const height = img.naturalHeight || img.height
      this.imageWidth = width
      this.imageHeight = height
      this.hasImage = true

      const extent = [0, 0, width, height]
      const projection = new Projection({
        code: `mrmp-pixels-${width}x${height}`,
        units: 'pixels',
        extent
      })

      if (this.imageLayer) {
        this.olMap.removeLayer(this.imageLayer)
        this.imageLayer = null
      }

      this.imageLayer = new ImageLayer({
        source: new ImageStatic({
          url,
          projection,
          imageExtent: extent,
          interpolate: true
        }),
        zIndex: 1
      })
      this.olMap.addLayer(this.imageLayer)
      this.refreshExtentBorder(width, height)
      this.olMap.setView(
        new View({
          projection,
          center: getCenter(extent),
          resolution: 1,
          maxResolution: 16,
          minResolution: 0.1
        })
      )
      this.fitMap()
      this.$nextTick(() => this.olMap?.updateSize())
    },
    refreshExtentBorder(width, height) {
      if (!this.extentBorderSource) return
      this.extentBorderSource.clear()
      const w = Number(width)
      const h = Number(height)
      if (!(w > 0 && h > 0)) return
      const ring = [
        [0, 0],
        [w, 0],
        [w, h],
        [0, h],
        [0, 0]
      ]
      const feature = new Feature({
        geometry: new Polygon([ring]),
        kind: 'extent-border'
      })
      this.extentBorderSource.addFeature(feature)
    },
    clearExtentBorder() {
      this.extentBorderSource?.clear()
    },
    loadHtmlImage(url) {
      return new Promise((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = () => reject(new Error('無法讀取 PNG'))
        img.crossOrigin = 'anonymous'
        img.src = url
      })
    },
    fitMap() {
      if (!this.olMap || !this.hasImage) return
      const extent = [0, 0, this.imageWidth, this.imageHeight]
      this.olMap.getView().fit(extent, {
        padding: [48, 48, 48, 48],
        duration: 200
      })
    },
    refreshStationFeatures() {
      this.stationSource.clear()
      for (const s of this.stations) {
        const feature = new Feature({
          geometry: new Point(this.toOl(s.node_x, s.node_y)),
          kind: 'station',
          id: s.id,
          name: s.name,
          type: s.type,
          theta: s.theta ?? 0
        })
        feature.setId(`station:${s.id}`)
        this.stationSource.addFeature(feature)
      }
      this.syncSelectHighlight()
    },
    refreshAreaFeatures() {
      this.areaSource.clear()
      for (const a of this.areas) {
        if (!a.nodes || a.nodes.length < 3) continue
        const ring = a.nodes.map((n) => this.toOl(n[0], n[1]))
        ring.push(ring[0])
        const feature = new Feature({
          geometry: new Polygon([ring]),
          kind: 'area',
          id: a.id,
          name: a.name,
          type: a.type
        })
        feature.setId(`area:${a.id}`)
        this.areaSource.addFeature(feature)
      }
      this.syncSelectHighlight()
    },
    syncSelectHighlight() {
      if (!this.selectInteraction) return
      const collection = this.selectInteraction.getFeatures()
      collection.clear()
      if (!this.selected) {
        this.stationSource.changed()
        this.areaSource.changed()
        return
      }
      const source = this.selected.kind === 'station' ? this.stationSource : this.areaSource
      const feature = source.getFeatureById(`${this.selected.kind}:${this.selected.id}`)
      if (feature) collection.push(feature)
      this.stationSource.changed()
      this.areaSource.changed()
    },
    selectItem(kind, id, syncOl = true) {
      this.selected = { kind, id }
      this.applyingEdit = true
      if (kind === 'station') {
        const s = this.stations.find((x) => x.id === id)
        if (!s) {
          this.applyingEdit = false
          return
        }
        this.editId = s.id
        this.editName = s.name || ''
        this.editType = s.type
        this.editTheta = s.theta ?? 0
        this.editX = s.node_x
        this.editY = s.node_y
      } else {
        const a = this.areas.find((x) => x.id === id)
        if (!a) {
          this.applyingEdit = false
          return
        }
        this.editId = a.id
        this.editName = a.name || ''
        this.editType = a.type
      }
      this.$nextTick(() => {
        this.applyingEdit = false
      })
      if (syncOl) this.syncSelectHighlight()
      else {
        this.stationSource.changed()
        this.areaSource.changed()
      }
    },
    applyEditLive() {
      if (!this.selected || this.applyingEdit) return
      const id = String(this.editId || '').trim()
      if (!id) {
        this.notify('編號不可空白', 'error')
        return
      }
      if (this.selected.kind === 'station') {
        const s = this.stations.find((x) => x.id === this.selected.id)
        if (!s) return
        if (id !== s.id && this.stations.some((x) => x.id === id)) {
          this.notify('站點編號重複', 'error')
          return
        }
        s.id = id
        s.name = String(this.editName || '').trim() || id
        s.type = this.editType
        s.theta = ((Number(this.editTheta) % 360) + 360) % 360
        s.node_x = Number(this.editX)
        s.node_y = Number(this.editY)
        this.selected.id = id
        this.markDirty()
        this.refreshStationFeatures()
      } else {
        const a = this.areas.find((x) => x.id === this.selected.id)
        if (!a) return
        if (id !== a.id && this.areas.some((x) => x.id === id)) {
          this.notify('區域編號重複', 'error')
          return
        }
        a.id = id
        a.name = String(this.editName || '').trim() || id
        a.type = this.editType
        this.selected.id = id
        this.markDirty()
        this.refreshAreaFeatures()
      }
    },
    async deleteSelected() {
      if (!this.selected) return
      const kindLabel = this.selected.kind === 'station' ? '站點' : '區域'
      try {
        await ElMessageBox.confirm(`確定刪除這個${kindLabel}？`, '刪除確認', {
          type: 'warning',
          confirmButtonText: '刪除',
          cancelButtonText: '取消'
        })
      } catch {
        return
      }
      if (this.selected.kind === 'station') {
        this.stations = this.stations.filter((x) => x.id !== this.selected.id)
        this.refreshStationFeatures()
      } else {
        this.areas = this.areas.filter((x) => x.id !== this.selected.id)
        this.refreshAreaFeatures()
      }
      this.selected = null
      this.markDirty()
      this.syncSelectHighlight()
    },
    downloadActiveMapJson() {
      if (!this.mapId) {
        this.notify('尚無本地圖資可下載。', 'error')
        return
      }
      window.open(MrmpMapAPI.DownloadUrl(), '_blank')
    },
    async reloadFromServer() {
      const data = await MrmpMapAPI.GetState()
      if (!data) {
        this.notify('無法讀取 MRMP 圖資 API', 'error')
        return
      }
      this.stationTypes = data.stationTypes || this.stationTypes
      this.areaTypes = data.areaTypes || this.areaTypes
      this.defaultStationType = this.stationTypes[0]
      this.defaultAreaType = this.areaTypes[0]

      if (data.map) {
        this.mapId = data.map.map_id || ''
        this.mapName = data.map.map_name || ''
        this.updateTime = data.map.update_time || 0
        this.resolution = data.map.resolution > 0 ? Number(data.map.resolution) : 0.05
        const origin = Array.isArray(data.map.origin) ? data.map.origin : []
        this.originX = origin.length >= 1 ? Number(origin[0]) : -61.175
        this.originY = origin.length >= 2 ? Number(origin[1]) : -65.395
        this.originTheta = origin.length >= 3 ? Number(origin[2]) : 0
        this.stations = (data.map.station_info || []).map(this.normalizeStation)
        this.areas = (data.map.area_info || []).map(this.normalizeArea)
      } else {
        this.mapId = ''
        this.mapName = ''
        this.updateTime = 0
        this.resolution = 0.05
        this.originX = -61.175
        this.originY = -65.395
        this.originTheta = 0
        this.stations = []
        this.areas = []
      }

      this.selected = null
      this.dirty = false
      if (data.hasImage) {
        this.clearImageObject()
        await this.setBackgroundImage(MrmpMapAPI.ImageUrl())
      } else {
        this.hasImage = false
        this.imageWidth = 0
        this.imageHeight = 0
        if (this.imageLayer) {
          this.olMap.removeLayer(this.imageLayer)
          this.imageLayer = null
        }
        this.clearExtentBorder()
      }

      this.refreshStationFeatures()
      this.refreshAreaFeatures()
      this.setMode(this.mode)
      if (data.hasMap) this.notify('已載入本地圖資。', 'ok')
    },
    async onPngSelected(evt) {
      const file = evt.target.files?.[0]
      evt.target.value = ''
      if (!file) return
      try {
        this.clearImageObject()
        this.imageObjectUrl = URL.createObjectURL(file)
        this.pendingLocalFile = file
        await this.setBackgroundImage(this.imageObjectUrl)
        this.refreshStationFeatures()
        this.refreshAreaFeatures()
        this.markDirty()
        const result = await MrmpMapAPI.UploadImage(file)
        if (!result?.ok) {
          this.notify(result?.description || 'PNG 上傳失敗（仍可先編輯，記得儲存）', 'warning')
        } else {
          this.notify('底圖已載入，編輯後請按儲存。', 'ok')
        }
      } catch (e) {
        this.notify(e.message || 'PNG 讀取失敗', 'error')
      }
    },
    async saveAll() {
      if (!this.mapId.trim()) {
        this.settingsOpen = ['settings']
        this.notify('請先填寫地圖編號。', 'error')
        return
      }
      this.saving = true
      try {
        let imageBase64 = null
        if (this.pendingLocalFile) {
          imageBase64 = await this.fileToDataUrl(this.pendingLocalFile)
        }
        const payloadMap = {
          map_id: this.mapId.trim(),
          map_name: (this.mapName || this.mapId).trim(),
          update_time: Date.now(),
          resolution: Number(this.resolution),
          origin: [Number(this.originX), Number(this.originY), Number(this.originTheta)],
          area_info: this.areas,
          station_info: this.stations
        }
        const result = await MrmpMapAPI.Save(payloadMap, imageBase64)
        if (!result?.ok) {
          this.notify(result?.description || result?.message || '儲存失敗', 'error')
          return
        }
        this.updateTime = result.map?.update_time || payloadMap.update_time
        this.pendingLocalFile = null
        this.dirty = false
        this.notify(result.description || '已儲存。', 'ok')
      } finally {
        this.saving = false
      }
    },
    fileToDataUrl(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = reject
        reader.readAsDataURL(file)
      })
    },
    async clearLocal() {
      try {
        await ElMessageBox.confirm('確定清除本地 MRMP 圖資？不會影響舊 NavingMap。', '清除確認', {
          type: 'warning',
          confirmButtonText: '清除',
          cancelButtonText: '取消',
          confirmButtonClass: 'el-button--danger'
        })
      } catch {
        return
      }
      const result = await MrmpMapAPI.Clear()
      if (!result?.ok) {
        this.notify(result?.description || '清除失敗', 'error')
        return
      }
      await this.reloadFromServer()
      this.notify('已清除本地圖資。', 'ok')
    }
  }
}
</script>

<style scoped lang="scss">
.mrmp-map-editor {
  --line: #c5ced8;
  --ink: #1b2430;
  --muted: #5d6b7a;
  --surface: #f4f6f8;
  --panel: #ffffff;
  height: 100%;
  display: grid;
  grid-template-rows: auto 1fr;
  background: var(--surface);
  color: var(--ink);
  font-family: 'Segoe UI', 'Microsoft JhengHei', sans-serif;
}

.editor-header {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 20px;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: var(--panel);
  border-bottom: 1px solid var(--line);
}

.header-identity {
  min-width: 0;
  h1 {
    margin: 0;
    font-size: 18px;
    font-weight: 650;
    letter-spacing: 0.02em;
  }
}

.header-status {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: min(60vw, 520px);
}

.header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.file-btn {
  height: 32px;
  display: inline-flex;
  align-items: center;
  padding: 0 14px;
  border: 1px solid var(--line);
  border-radius: 4px;
  background: #eef2f5;
  color: var(--ink);
  font-size: 14px;
  cursor: pointer;
  input {
    display: none;
  }
  &:hover {
    background: #e4ebf0;
  }
}

.more-caret {
  margin-left: 4px;
  font-size: 11px;
  opacity: 0.7;
}

.editor-main {
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr 340px;
  &.panel-collapsed {
    grid-template-columns: 1fr 36px;
  }
}

.stage-wrap {
  min-height: 0;
  position: relative;
  background: #cfd6de;

  :deep(.ol-zoom) {
    top: 12px;
    left: 12px;
    z-index: 2;
  }
}

.ol-host {
  width: 100%;
  height: 100%;
  min-height: 420px;
}

.empty-state {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgba(207, 214, 222, 0.72);
  z-index: 4;
  pointer-events: none;
}

.empty-card {
  pointer-events: auto;
  width: min(420px, calc(100% - 48px));
  padding: 28px 24px;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 10px;
  box-shadow: 0 10px 30px rgba(27, 36, 48, 0.08);
  text-align: center;
  h2 {
    margin: 0 0 8px;
    font-size: 18px;
    font-weight: 650;
  }
  p {
    margin: 0 0 18px;
    color: var(--muted);
    font-size: 14px;
    line-height: 1.5;
  }
}

.mode-bar {
  position: absolute;
  left: 50%;
  top: 12px;
  transform: translateX(-50%);
  z-index: 3;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  justify-content: center;
  max-width: calc(100% - 96px);
  padding: 8px 10px;
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid var(--line);
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(27, 36, 48, 0.08);
}

.mode-seg {
  display: inline-flex;
  border: 1px solid var(--line);
  border-radius: 6px;
  overflow: hidden;
  background: #eef2f5;
}

.mode-btn {
  border: 0;
  background: transparent;
  padding: 6px 14px;
  font-size: 13px;
  color: var(--muted);
  cursor: pointer;
  &.active {
    background: #1f3a4d;
    color: #fff;
  }
  &:not(.active):hover {
    background: #e2e8ee;
    color: var(--ink);
  }
}

.mode-hint {
  margin: 0;
  font-size: 12px;
  color: var(--muted);
}

.mode-defaults {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  .unit {
    font-size: 12px;
    color: var(--muted);
  }
}

.coords {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 2;
  padding: 6px 10px;
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid var(--line);
  border-radius: 6px;
  font-size: 12px;
  color: var(--muted);
  pointer-events: none;
}

.right-panel {
  position: relative;
  background: var(--panel);
  border-left: 1px solid var(--line);
  min-height: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.panel-toggle {
  position: absolute;
  left: 0;
  top: 50%;
  z-index: 5;
  transform: translate(-100%, -50%);
  width: 28px;
  height: 56px;
  border: 1px solid var(--line);
  border-right: 0;
  border-radius: 8px 0 0 8px;
  background: var(--panel);
  color: var(--muted);
  font-size: 18px;
  line-height: 1;
  padding: 0;
  cursor: pointer;
  box-shadow: -2px 0 8px rgba(27, 36, 48, 0.06);
  &:hover {
    color: var(--ink);
    background: #f3f7fa;
  }
}

.editor-main.panel-collapsed .panel-toggle {
  /* 收合後按鈕留在窄欄內，避免被 overflow／邊界裁掉 */
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 28px;
  height: 56px;
  border: 1px solid var(--line);
  border-radius: 8px;
  box-shadow: none;
}

.panel-body {
  min-height: 0;
  overflow: auto;
  padding: 12px 14px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.list-tabs {
  :deep(.el-tabs__header) {
    margin-bottom: 8px;
  }
  :deep(.el-tabs__item) {
    font-size: 13px;
  }
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-bottom: 10px;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--muted);
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}

.swatch {
  width: 12px;
  height: 8px;
  border-radius: 2px;
  display: inline-block;
  border: 1px solid rgba(51, 65, 85, 0.35);
}

.list {
  display: grid;
  gap: 8px;
}

.item {
  text-align: left;
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 9px 10px;
  cursor: pointer;
  background: #fafcfd;
  color: inherit;
  &.selected {
    border-color: #1f3a4d;
    box-shadow: inset 0 0 0 1px #1f3a4d;
    background: #f3f7fa;
  }
  strong {
    display: block;
    font-size: 13px;
  }
  small {
    color: var(--muted);
    font-size: 12px;
  }
}

.settings-collapse {
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  :deep(.el-collapse-item__header) {
    font-size: 13px;
    font-weight: 600;
    color: var(--ink);
  }
  :deep(.el-collapse-item__content) {
    padding-bottom: 8px;
  }
}

.field {
  display: grid;
  gap: 4px;
  margin-bottom: 10px;
  span {
    font-size: 12px;
    color: var(--muted);
  }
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

.xy-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.hint {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.45;
  margin: 0;
  &.muted {
    opacity: 0.85;
  }
}

.pick-hint {
  padding: 8px 0 0;
}

.edit-box {
  border-top: 1px solid var(--line);
  padding-top: 12px;
}

.edit-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  h3 {
    margin: 0;
    font-size: 14px;
    font-weight: 650;
  }
}

:deep(.danger-item) {
  color: #9f1239;
}

@media (max-width: 1100px) {
  .editor-main {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(48vh, 1fr) auto;
  }
  .right-panel {
    border-left: 0;
    border-top: 1px solid var(--line);
    max-height: 42vh;
  }
  .right-panel.collapsed {
    max-height: 40px;
  }
  .panel-toggle {
    position: static;
    transform: none;
    width: 100%;
    border-radius: 0;
    border: 0;
    border-bottom: 1px solid var(--line);
  }
}
</style>
