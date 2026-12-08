<template>
  <div class="mrmp-map-editor">
    <header class="editor-header">
      <div>
        <h1>MRMP 圖資編輯</h1>
        <p>OpenLayers overlay｜本地約定：PNG 左下 (0,0)、Y 向上，單位 pixel，theta 度 [0,360)（不照 MRMP §5.9 左上原點）。與舊 NavingMap 分離。</p>
      </div>
      <div class="toolbar">
        <label class="file-btn">
          載入 PNG
          <input type="file" accept="image/png" @change="onPngSelected" />
        </label>
        <el-button @click="fitMap">回到全圖</el-button>
        <el-button @click="reloadFromServer">重新載入本地</el-button>
        <el-button @click="downloadActiveMapJson">下載 active-map.json</el-button>
        <el-button type="primary" @click="saveAll">儲存到本地</el-button>
        <el-button type="danger" @click="clearLocal">清除本地圖資</el-button>
      </div>
    </header>

    <main class="editor-main">
      <aside class="left-panel">
        <h2>地圖資訊</h2>
        <div class="field">
          <span>map_id</span>
          <el-input v-model="mapId" placeholder="fab_A_floor_1" />
        </div>
        <div class="field">
          <span>map_name</span>
          <el-input v-model="mapName" placeholder="Fab A - First Floor" />
        </div>
        <div class="field">
          <span>update_time</span>
          <el-input :model-value="String(updateTime || '')" readonly />
        </div>
        <h2>SLAM 對位</h2>
        <div class="field">
          <span>resolution（m/px）</span>
          <el-input-number v-model="resolution" :min="0.0001" :step="0.01" :precision="4" style="width: 100%" />
        </div>
        <div class="field">
          <span>origin X（公尺）</span>
          <el-input-number v-model="originX" :step="0.001" :precision="3" style="width: 100%" />
        </div>
        <div class="field">
          <span>origin Y（公尺）</span>
          <el-input-number v-model="originY" :step="0.001" :precision="3" style="width: 100%" />
        </div>
        <div class="field">
          <span>origin θ（弧度）</span>
          <el-input-number v-model="originTheta" :step="0.01" :precision="4" style="width: 100%" />
        </div>
        <p class="hint">PNG 左下 (0,0) 對應 SLAM origin；VDA 收單 PNG→SLAM、上報 SLAM→PNG。</p>
        <p class="hint">{{ imageInfo }}</p>

        <h2>編輯模式</h2>
        <div class="modes">
          <el-button
            v-for="m in modes"
            :key="m.id"
            :type="mode === m.id ? 'primary' : 'default'"
            @click="setMode(m.id)"
          >{{ m.label }}</el-button>
        </div>
        <p class="hint">
          區域模式用 OpenLayers Draw；雙擊結束多邊形。選取模式可拖曳站點。
        </p>

        <h2>站點預設</h2>
        <div class="field">
          <span>type</span>
          <el-select v-model="defaultStationType" style="width: 100%">
            <el-option v-for="t in stationTypes" :key="t" :label="t" :value="t" />
          </el-select>
        </div>
        <div class="field">
          <span>theta（度）</span>
          <el-input-number v-model="defaultTheta" :min="0" :max="359.999" :step="1" style="width: 100%" />
        </div>

        <h2>區域預設</h2>
        <div class="field">
          <span>type</span>
          <el-select v-model="defaultAreaType" style="width: 100%">
            <el-option v-for="t in areaTypes" :key="t" :label="t" :value="t" />
          </el-select>
        </div>
        <p class="notice" :class="noticeKind">{{ notice }}</p>
      </aside>

      <div class="stage-wrap">
        <div ref="mapHost" class="ol-host"></div>
        <div class="coords">pixel: {{ cursorText }}</div>
      </div>

      <aside class="right-panel">
        <h2>站點 station_info</h2>
        <div class="list">
          <div
            v-for="s in stations"
            :key="s.id"
            class="item"
            :class="{ selected: selected?.kind === 'station' && selected.id === s.id }"
            @click="selectItem('station', s.id)"
          >
            <strong>{{ s.name || s.id }}</strong>
            <small>{{ s.type }} · ({{ fmt(s.node_x) }}, {{ fmt(s.node_y) }}) · θ={{ s.theta ?? 0 }}</small>
          </div>
          <p v-if="!stations.length" class="hint">尚無站點</p>
        </div>

        <h2>區域 area_info</h2>
        <div class="list">
          <div
            v-for="a in areas"
            :key="a.id"
            class="item"
            :class="{ selected: selected?.kind === 'area' && selected.id === a.id }"
            @click="selectItem('area', a.id)"
          >
            <strong>{{ a.name || a.id }}</strong>
            <small>{{ a.type }} · {{ a.nodes.length }} 點</small>
          </div>
          <p v-if="!areas.length" class="hint">尚無區域</p>
        </div>

        <div v-if="selected" class="edit-box">
          <h2>選取項目</h2>
          <div class="field"><span>id</span><el-input v-model="editId" /></div>
          <div class="field"><span>name</span><el-input v-model="editName" /></div>
          <div class="field">
            <span>type</span>
            <el-select v-model="editType" style="width: 100%">
              <el-option v-for="t in editTypeOptions" :key="t" :label="t" :value="t" />
            </el-select>
          </div>
          <template v-if="selected.kind === 'station'">
            <div class="field">
              <span>theta</span>
              <el-input-number v-model="editTheta" :min="0" :max="359.999" style="width: 100%" />
            </div>
            <div class="field">
              <span>node_x / node_y</span>
              <div class="xy-row">
                <el-input-number v-model="editX" :step="0.1" />
                <el-input-number v-model="editY" :step="0.1" />
              </div>
            </div>
          </template>
          <div class="toolbar">
            <el-button type="primary" @click="applyEdit">套用</el-button>
            <el-button type="danger" @click="deleteSelected">刪除</el-button>
          </div>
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
import LineString from 'ol/geom/LineString'
import MrmpMapAPI from '@/api/MrmpMapAPI.js'

export default {
  name: 'MrmpMapEditorView',
  data() {
    return {
      modes: [
        { id: 'select', label: '選取／移動' },
        { id: 'station', label: '放置站點' },
        { id: 'area', label: '繪製區域' }
      ],
      mode: 'select',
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
      notice: '',
      noticeKind: '',
      editId: '',
      editName: '',
      editType: '',
      editTheta: 0,
      editX: 0,
      editY: 0,
      olMap: null,
      imageLayer: null,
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
      if (!this.hasImage) return '尚未載入 PNG。'
      return `PNG ${this.imageWidth} × ${this.imageHeight} px（左下 0,0）｜res=${this.resolution} origin=[${this.originX}, ${this.originY}, ${this.originTheta}]`
    },
    editTypeOptions() {
      return this.selected?.kind === 'station' ? this.stationTypes : this.areaTypes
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
    fmt(n) {
      return Number(n || 0).toFixed(1)
    },
    setNotice(text, kind = '') {
      this.notice = text || ''
      this.noticeKind = kind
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
      const theta = Number(feature.get('theta') || 0)
      const selected = this.selected?.kind === 'station' && this.selected.id === feature.get('id')
      const color = this.stationColor(type)
      // 本地：+X 右、+Y 上、逆時針；航向向量 (cos, sin)
      const rad = (theta * Math.PI) / 180
      return [
        new Style({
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
        }),
        new Style({
          geometry: (f) => {
            const c = f.getGeometry().getCoordinates()
            return new LineString([
              c,
              [c[0] + Math.cos(rad) * 22, c[1] + Math.sin(rad) * 22]
            ])
          },
          stroke: new Stroke({ color, width: 3 })
        })
      ]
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
        layers: [areaLayer, stationLayer],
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
        if (kind && id) this.selectItem(kind, id, false)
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
          this.setNotice('請先載入 PNG。', 'error')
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
        this.refreshStationFeatures()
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
          this.setNotice('請先載入 PNG。', 'error')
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
          // OL polygon 會閉合，最後一點重複；轉回 MRMP nodes
          const nodes = ring.slice(0, -1).map((c) => {
            const p = this.fromOl(c)
            return [p.x, p.y]
          })
          if (nodes.length < 3) {
            this.$nextTick(() => this.areaSource.removeFeature(evt.feature))
            this.setNotice('區域至少需要 3 個點。', 'error')
            return
          }
          const id = this.uniqueId('area', this.areas)
          this.areas.push({
            id,
            name: id,
            type: this.defaultAreaType,
            nodes
          })
          this.$nextTick(() => {
            this.areaSource.removeFeature(evt.feature)
            this.refreshAreaFeatures()
            this.selectItem('area', id)
            this.setNotice(`已新增區域 ${id}`, 'ok')
          })
        })
        this.olMap.addInteraction(this.drawInteraction)
      }
    },
    async setBackgroundImage(url, revokeLater = false) {
      const img = await this.loadHtmlImage(url)
      const width = img.naturalWidth || img.width
      const height = img.naturalHeight || img.height
      this.imageWidth = width
      this.imageHeight = height
      this.hasImage = true

      // 左下原點、Y 向上：OL extent [0, 0, W, H]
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
      if (revokeLater) {
        // object URL 由 imageObjectUrl 管理，ImageStatic 會自己抓圖
      }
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
        padding: [24, 24, 24, 24],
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
      if (kind === 'station') {
        const s = this.stations.find((x) => x.id === id)
        if (!s) return
        this.editId = s.id
        this.editName = s.name || ''
        this.editType = s.type
        this.editTheta = s.theta ?? 0
        this.editX = s.node_x
        this.editY = s.node_y
      } else {
        const a = this.areas.find((x) => x.id === id)
        if (!a) return
        this.editId = a.id
        this.editName = a.name || ''
        this.editType = a.type
      }
      if (syncOl) this.syncSelectHighlight()
      else {
        this.stationSource.changed()
        this.areaSource.changed()
      }
    },
    applyEdit() {
      if (!this.selected) return
      const id = this.editId.trim()
      if (!id) {
        this.setNotice('id 不可空白', 'error')
        return
      }
      if (this.selected.kind === 'station') {
        const s = this.stations.find((x) => x.id === this.selected.id)
        if (!s) return
        if (id !== s.id && this.stations.some((x) => x.id === id)) {
          this.setNotice('站點 id 重複', 'error')
          return
        }
        s.id = id
        s.name = this.editName.trim() || id
        s.type = this.editType
        s.theta = ((Number(this.editTheta) % 360) + 360) % 360
        s.node_x = Number(this.editX)
        s.node_y = Number(this.editY)
        this.selected.id = id
        this.refreshStationFeatures()
      } else {
        const a = this.areas.find((x) => x.id === this.selected.id)
        if (!a) return
        if (id !== a.id && this.areas.some((x) => x.id === id)) {
          this.setNotice('區域 id 重複', 'error')
          return
        }
        a.id = id
        a.name = this.editName.trim() || id
        a.type = this.editType
        this.selected.id = id
        this.refreshAreaFeatures()
      }
      this.setNotice('已套用編輯（記得儲存到本地）。', 'ok')
    },
    deleteSelected() {
      if (!this.selected) return
      if (this.selected.kind === 'station') {
        this.stations = this.stations.filter((x) => x.id !== this.selected.id)
        this.refreshStationFeatures()
      } else {
        this.areas = this.areas.filter((x) => x.id !== this.selected.id)
        this.refreshAreaFeatures()
      }
      this.selected = null
      this.syncSelectHighlight()
    },
    downloadActiveMapJson() {
      if (!this.mapId) {
        this.setNotice('尚無本地圖資可下載。', 'error')
        return
      }
      window.open(MrmpMapAPI.DownloadUrl(), '_blank')
    },
    async reloadFromServer() {
      this.setNotice('載入中…')
      const data = await MrmpMapAPI.GetState()
      if (!data) {
        this.setNotice('無法讀取 MRMP 圖資 API', 'error')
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
      }

      this.refreshStationFeatures()
      this.refreshAreaFeatures()
      this.setMode(this.mode)
      this.setNotice(data.hasMap ? '已載入本地 MRMP 圖資。' : '尚無本地圖資，可載入 PNG 後編輯儲存。', 'ok')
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
        const result = await MrmpMapAPI.UploadImage(file)
        if (!result?.ok) {
          this.setNotice(result?.description || 'PNG 上傳失敗（仍可先編輯，記得整包儲存）', 'error')
        } else {
          this.setNotice('PNG 已寫入本地。請編輯後按「儲存到本地」保存站點／區域。', 'ok')
        }
      } catch (e) {
        this.setNotice(e.message || 'PNG 讀取失敗', 'error')
      }
    },
    async saveAll() {
      if (!this.mapId.trim()) {
        this.setNotice('請填 map_id。', 'error')
        return
      }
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
        this.setNotice(result?.description || result?.message || '儲存失敗', 'error')
        return
      }
      this.updateTime = result.map?.update_time || payloadMap.update_time
      this.pendingLocalFile = null
      this.setNotice(result.description || '已儲存。', 'ok')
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
      if (!confirm('確定清除本地 MRMP 圖資？（不會影響舊 NavingMap）')) return
      const result = await MrmpMapAPI.Clear()
      if (!result?.ok) {
        this.setNotice(result?.description || '清除失敗', 'error')
        return
      }
      await this.reloadFromServer()
      this.setNotice('已清除本地 MRMP 圖資。', 'ok')
    }
  }
}
</script>

<style scoped lang="scss">
.mrmp-map-editor {
  height: 100%;
  display: grid;
  grid-template-rows: auto 1fr;
  background: #eef2f5;
  color: #1a2330;
}
.editor-header {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: space-between;
  align-items: center;
  padding: 14px 18px;
  background: #fff;
  border-bottom: 1px solid #cfd8e3;
  h1 {
    margin: 0;
    font-size: 20px;
  }
  p {
    margin: 4px 0 0;
    color: #5b6b7c;
    font-size: 13px;
  }
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.file-btn {
  height: 32px;
  display: inline-flex;
  align-items: center;
  padding: 0 12px;
  border-radius: 4px;
  background: #e7eef2;
  cursor: pointer;
  input {
    display: none;
  }
}
.editor-main {
  min-height: 0;
  display: grid;
  grid-template-columns: 300px 1fr 320px;
}
.left-panel,
.right-panel {
  background: #fff;
  overflow: auto;
  padding: 14px;
  border-right: 1px solid #cfd8e3;
  h2 {
    margin: 0 0 10px;
    font-size: 15px;
  }
}
.right-panel {
  border-right: 0;
  border-left: 1px solid #cfd8e3;
}
.field {
  display: grid;
  gap: 4px;
  margin-bottom: 10px;
  span {
    font-size: 12px;
    color: #5b6b7c;
  }
}
.modes {
  display: grid;
  gap: 6px;
  margin-bottom: 12px;
}
.hint {
  font-size: 12px;
  color: #5b6b7c;
  line-height: 1.45;
}
.notice {
  min-height: 1.2em;
  margin-top: 8px;
  font-size: 13px;
  color: #5b6b7c;
  &.error {
    color: #9f1239;
  }
  &.ok {
    color: #0b6e4f;
  }
}
.stage-wrap {
  min-height: 0;
  position: relative;
  background: #d9e1ea;
}
.ol-host {
  width: 100%;
  height: 100%;
  min-height: 420px;
}
.coords {
  position: absolute;
  right: 12px;
  bottom: 12px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid #cfd8e3;
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 12px;
  color: #5b6b7c;
  pointer-events: none;
  z-index: 2;
}
.list {
  display: grid;
  gap: 8px;
  margin-bottom: 16px;
}
.item {
  border: 1px solid #cfd8e3;
  border-radius: 8px;
  padding: 8px 10px;
  cursor: pointer;
  background: #fafcfd;
  &.selected {
    outline: 2px solid #0b6e4f;
  }
  strong {
    display: block;
    font-size: 13px;
  }
  small {
    color: #5b6b7c;
  }
}
.edit-box {
  margin-top: 8px;
}
.xy-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
@media (max-width: 1100px) {
  .editor-main {
    grid-template-columns: 1fr;
    grid-template-rows: auto 55vh auto;
  }
  .left-panel,
  .right-panel {
    border: 0;
    border-bottom: 1px solid #cfd8e3;
  }
}
</style>
