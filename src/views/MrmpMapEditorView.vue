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
          <div v-else-if="mode === 'path'" class="mode-defaults">
            <el-button size="small" :loading="loadingVehiclePose" @click="useVehicleAsStart">起點用車輛位置</el-button>
            <el-button size="small" :disabled="!pathStops.length" @click="removeStop(pathStops.length - 1)">移除最後一點</el-button>
            <el-button size="small" :disabled="!pathStart && !pathStops.length" @click="clearPath">清除</el-button>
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

        <div v-if="mode === 'path'" v-show="!panelCollapsed" class="panel-body path-panel">
          <div class="path-head">
            <h3>路徑規劃</h3>
            <span class="path-sub">依車體尺寸避開障礙、禁行區</span>
          </div>
          <p v-if="dirty" class="path-alert">圖資有未儲存的變更。規劃使用已儲存的底圖與區域，請先按「儲存」。</p>
          <p class="vehicle-pose-line" :class="{ missing: !vehiclePosePng, warn: vehiclePosePng && vehiclePosePng.locatingError }">
            <i class="endpoint-dot vehicle"></i>
            AGV 位置：{{ vehiclePoseText }}
          </p>

          <div class="endpoint-card">
            <div class="endpoint-title">
              <i class="endpoint-dot start"></i>
              起點
            </div>
            <div class="endpoint-value">{{ describeEndpoint(pathStart, '在地圖上點一下設定起點') }}</div>
            <div v-if="pathStart && pathStart.source !== 'VEHICLE'" class="heading-row">
              <el-checkbox v-model="pathStartHeadingEnabled" @change="schedulePlan">指定起點朝向</el-checkbox>
              <el-input-number
                v-model="pathStartHeading"
                size="small"
                :min="0"
                :max="359.9"
                :step="5"
                :disabled="!pathStartHeadingEnabled"
                controls-position="right"
                @change="schedulePlan"
              />
            </div>
            <p v-else-if="pathStart" class="hint">朝向取自車輛目前角度 {{ fmt(pathStart.theta) }}°</p>
          </div>

          <div class="endpoint-card">
            <div class="endpoint-title">
              <i class="endpoint-dot goal"></i>
              停靠點（依序行經）
              <small v-if="pathStops.length" class="stop-count">{{ pathStops.length }} 個</small>
            </div>
            <div v-if="!pathStops.length" class="endpoint-value">
              {{ pathStart ? '在地圖上依序點擊加入停靠點，最後一點為終點' : '—' }}
            </div>
            <div
              v-for="(stop, index) in pathStops"
              :key="stop.key"
              class="stop-row"
              :class="{ failed: pathResult && pathResult.failedLeg === index }"
            >
              <div class="stop-head">
                <span class="stop-index" :class="{ last: index === pathStops.length - 1 }">{{ index + 1 }}</span>
                <span class="stop-name">{{ describeEndpoint(stop) }}</span>
                <span class="stop-actions">
                  <el-button text size="small" :disabled="index === 0" title="往前移" @click="moveStop(index, -1)">↑</el-button>
                  <el-button
                    text
                    size="small"
                    :disabled="index === pathStops.length - 1"
                    title="往後移"
                    @click="moveStop(index, 1)"
                  >
                    ↓
                  </el-button>
                  <el-button text size="small" type="danger" title="移除" @click="removeStop(index)">✕</el-button>
                </span>
              </div>
              <div class="heading-row">
                <el-checkbox v-model="stop.headingEnabled" :disabled="navigationActive" @change="onStopsChanged()">
                  指定抵達朝向
                </el-checkbox>
                <el-input-number
                  v-model="stop.heading"
                  size="small"
                  :min="0"
                  :max="359.9"
                  :step="5"
                  :disabled="!stop.headingEnabled || navigationActive"
                  controls-position="right"
                  @change="onStopsChanged()"
                />
              </div>
            </div>
          </div>

          <el-collapse v-model="pathSettingsOpen" class="settings-collapse">
            <el-collapse-item :title="`車體與規劃參數（${footprintSummary}）`" name="vehicle">
              <div class="vehicle-dimension-block" :class="{ dirty: dimensionsDirty }">
                <div class="dimension-head">
                  <span>車體尺寸（系統參數）</span>
                  <el-tag v-if="dimensionsDirty" size="small" type="warning">未寫入</el-tag>
                  <el-tag v-else-if="dimensionSource === 'VEHICLE_PARAMETERS'" size="small" type="success">已同步</el-tag>
                  <el-tag v-else size="small" type="info">預設值</el-tag>
                </div>
                <div class="field">
                  <span>車長（牙叉縮回）／車寬（cm）</span>
                  <div class="xy-row">
                    <el-input-number v-model="pathVehicleLength" :min="10" :max="1000" :step="5" controls-position="right" />
                    <el-input-number v-model="pathVehicleWidth" :min="10" :max="1000" :step="5" controls-position="right" />
                  </div>
                </div>
                <div v-if="systemDimensions.forkExtendedLengthCm != null" class="field">
                  <span>牙叉伸出後車長（cm）</span>
                  <el-input-number
                    v-model="pathForkExtendedLength"
                    :min="10"
                    :max="1000"
                    :step="5"
                    controls-position="right"
                    style="width: 100%"
                  />
                </div>
                <p v-if="dimensionsDirty" class="hint warn-text">
                  目前以修改後的尺寸預覽；系統參數為 {{ systemDimensionsText }}。
                </p>
                <div v-if="dimensionsDirty" class="dimension-actions">
                  <el-button size="small" type="primary" :loading="savingDimensions" @click="saveDimensionsToSystem">
                    寫入系統參數
                  </el-button>
                  <el-button size="small" :disabled="savingDimensions" @click="revertDimensions">還原</el-button>
                </div>
              </div>
              <div class="field">
                <span>
                  安全距離（cm，四周各加）
                  <el-tooltip content="車體外圍再保留的距離；越大越安全，但窄道可能過不去" placement="top">
                    <span class="tip">?</span>
                  </el-tooltip>
                </span>
                <el-input-number v-model="pathSafetyMargin" :min="0" :max="200" :step="5" style="width: 100%" />
              </div>
              <div v-if="systemDimensions.forkExtendedLengthCm != null" class="switch-row">
                <el-switch v-model="pathForkExtended" />
                <span>以牙叉伸出狀態規劃（車長 {{ pathForkExtendedLength }} cm）</span>
              </div>
              <div class="switch-row">
                <el-switch v-model="pathUnknownAsObstacle" />
                <span>未知區（灰色）視為障礙</span>
              </div>
              <div class="switch-row">
                <el-switch v-model="pathAllowReverse" />
                <span>允許倒車（窄道入站／退出死巷）</span>
              </div>
              <p class="hint muted">尺寸來源：{{ dimensionSourceLabel }}；系統設定頁修改後會自動同步。</p>
              <el-button size="small" class="options-btn" @click="planningOptionsVisible = true">
                進階規劃參數（靠牆、限速、倒車代價、導航速度…）
              </el-button>
            </el-collapse-item>
          </el-collapse>
          <MrmpPathOptionsDialog
            v-model="planningOptionsVisible"
            :navigation-active="navigationActive"
            @saved="onPlanningOptionsSaved"
          />

          <div class="display-toggles">
            <div class="switch-row">
              <el-switch v-model="showCostmap" />
              <span>膨脹預覽</span>
            </div>
            <div class="switch-row">
              <el-switch v-model="showFootprints" />
              <span>沿途車體輪廓</span>
            </div>
          </div>
          <div v-if="showCostmap" class="costmap-legend">
            <span class="legend-item"><i class="swatch" style="background: rgba(200, 20, 60, 0.55)"></i>任何朝向都會撞</span>
            <span class="legend-item"><i class="swatch" style="background: rgba(255, 140, 0, 0.45)"></i>依朝向可能撞</span>
            <span class="legend-item"><i class="swatch" style="background: rgba(255, 210, 0, 0.35)"></i>靠牆（代價較高）</span>
            <span class="legend-item"><i class="swatch" style="background: rgba(220, 30, 30, 0.6)"></i>禁行區</span>
            <span class="legend-item"><i class="swatch" style="background: rgba(40, 120, 255, 0.35)"></i>限速區</span>
            <span class="legend-item"><i class="swatch" style="background: rgba(90, 90, 110, 0.45)"></i>未知區</span>
          </div>

          <el-button
            type="primary"
            class="plan-btn"
            :loading="planning"
            :disabled="!pathStart || !pathStops.length || navigationActive"
            @click="runPlan"
          >
            {{ planning && planningLeg ? `規劃中（第 ${planningLeg}/${pathStops.length} 段）` : '規劃路徑' }}
          </el-button>

          <div v-if="pathResult" class="path-result" :class="pathResult.ok ? 'ok' : 'fail'">
            <div class="result-head">
              <strong>{{ pathResult.ok ? '規劃成功' : '規劃失敗' }}</strong>
              <small v-if="pathResult.elapsedMs != null">{{ pathResult.elapsedMs }} ms</small>
            </div>
            <p v-if="!pathResult.ok" class="result-message">{{ pathResult.message }}</p>
            <p v-if="!pathResult.ok && pathResult.completedLegs > 0" class="hint muted">
              前 {{ pathResult.completedLegs }} 段已規劃完成，地圖上先顯示這部分。
            </p>
            <div v-if="pathResult.ok" class="result-stats">
              <div>
                <span>路徑長度</span>
                <b>{{ Number(pathResult.lengthMeters || 0).toFixed(2) }} m</b>
              </div>
              <div>
                <span>段數／轉折點</span>
                <b>{{ pathResult.legCount }} 段／{{ pathResult.waypoints.length }} 點</b>
              </div>
              <div>
                <span>規劃方式</span>
                <b>{{ resultStrategyText }}</b>
              </div>
              <div>
                <span>車體（含安全距離）</span>
                <b>{{ resultFootprintText }}</b>
              </div>
            </div>
            <p v-if="pathResult.ok && pathResult.waypoints.some((p) => p.reverse)" class="hint muted">
              橘色虛線為倒車段（車身朝向與行進方向相反）。
            </p>
            <ul v-if="pathResult.warnings && pathResult.warnings.length" class="result-warnings">
              <li v-for="(warning, index) in pathResult.warnings" :key="index">{{ warning }}</li>
            </ul>
            <div v-if="pathResult.ok" class="waypoint-table-wrap">
              <table class="waypoint-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>像素 X, Y</th>
                    <th>車身朝向</th>
                    <th>下一段</th>
                    <th v-if="pathResult.map && pathResult.map.hasSlamCalibration">SLAM X, Y (m)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(point, index) in pathResult.waypoints" :key="index" :class="{ 'stop-point': point.stopIndex != null }">
                    <td>
                      {{ index + 1 }}
                      <span v-if="point.stopIndex != null" class="stop-badge">停 {{ point.stopIndex + 1 }}</span>
                    </td>
                    <td>{{ fmt(point.x) }}, {{ fmt(point.y) }}</td>
                    <td>{{ fmt(point.headingDeg) }}°</td>
                    <td :class="{ 'reverse-cell': point.reverse }">
                      {{ index === pathResult.waypoints.length - 1 ? '抵達' : point.reverse ? '倒車' : '前進' }}
                    </td>
                    <td v-if="pathResult.map && pathResult.map.hasSlamCalibration">
                      {{ Number(point.slamX).toFixed(3) }}, {{ Number(point.slamY).toFixed(3) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <el-button v-if="pathResult.ok" size="small" @click="downloadPathJson">下載路徑 JSON</el-button>
          </div>

          <div class="nav-card" :class="navStateClass">
            <div class="result-head">
              <strong>車輛導航</strong>
              <el-tag v-if="navStatus && navStatus.navigationId" size="small" :type="navStateTagType">
                {{ navStateLabel }}
              </el-tag>
            </div>
            <template v-if="navigationActive">
              <p class="result-message">{{ navStatus.message }}</p>
              <el-button type="danger" class="plan-btn" :loading="stoppingNavigation" @click="stopNavigation">停止導航</el-button>
              <p class="hint muted">停止後車輛會在下一點停車；緊急狀況請直接按急停。</p>
            </template>
            <template v-else>
              <p v-if="navBlockReason" class="hint muted">{{ navBlockReason }}</p>
              <el-button
                type="success"
                class="plan-btn"
                :loading="startingNavigation"
                :disabled="!!navBlockReason"
                @click="startNavigation"
              >
                開始導航
              </el-button>
              <p v-if="pathResult && pathResult.legCount > 1" class="hint muted">
                整趟路徑一次下發給車輛，中途停靠點不停車。
              </p>
              <p v-if="navStatus && navStatus.navigationId && navStatus.message" class="result-message">
                上次導航：{{ navStatus.message }}
              </p>
            </template>
            <ol v-if="navStatus && navStatus.legs && navStatus.legs.length" class="nav-legs">
              <li v-for="leg in navStatus.legs" :key="leg.index" :class="`leg-${String(leg.state).toLowerCase()}`">
                <span>{{ leg.label || `第 ${leg.index + 1} 段` }}</span>
                <small>{{ navLegStateLabel(leg.state) }}</small>
              </li>
            </ol>
          </div>
        </div>

        <div v-else v-show="!panelCollapsed" class="panel-body">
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
import LineString from 'ol/geom/LineString'
import { Circle as CircleStyle, Fill, Stroke, Style, Text, RegularShape } from 'ol/style'
import { click as clickCondition } from 'ol/events/condition'
import { unByKey } from 'ol/Observable'
import { ElMessage, ElMessageBox } from 'element-plus'
import MrmpMapAPI from '@/api/MrmpMapAPI.js'
import MrmpPathAPI from '@/api/MrmpPathAPI.js'
import MrmpPathOptionsDialog from '@/components/MrmpMap/MrmpPathOptionsDialog.vue'
import bus from '@/event-bus'
import { AGVStatusStore } from '@/store'

const STRATEGY_LABELS = {
  INSCRIBED_VALIDATED: '車寬膨脹 + 車體驗證',
  HEADING_LATTICE: '窄道轉向搜尋'
}

const DIMENSION_SOURCE_LABELS = {
  VEHICLE_PARAMETERS: '系統參數（車長 VehielLength／車寬 VehicleWidth）',
  DEFAULT: '規劃預設值（取不到系統參數）',
  REQUEST: '手動輸入'
}

const MAX_FOOTPRINT_OUTLINES = 400
const MAX_PATH_STOPS = 30
const ENDPOINT_COLORS = { start: '#16a34a', via: '#2563eb', goal: '#dc2626' }
const NAV_POLL_INTERVAL_MS = 1000
/** SICK loc_status 定位正常值（同後端 IsLocatingError 判斷）。 */
const SICK_LOCALIZATION_OK = 10
const NAV_ACTIVE_STATES = ['RUNNING', 'STOPPING']
const NAV_STATE_LABELS = {
  IDLE: '待命',
  RUNNING: '導航中',
  STOPPING: '停止中',
  SUCCEEDED: '已完成',
  FAILED: '失敗',
  CANCELED: '已停止'
}
const NAV_STATE_TAG_TYPES = {
  RUNNING: 'primary',
  STOPPING: 'warning',
  SUCCEEDED: 'success',
  FAILED: 'danger',
  CANCELED: 'info'
}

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
  components: { MrmpPathOptionsDialog },
  data() {
    return {
      modes: [
        { id: 'select', label: '選取' },
        { id: 'station', label: '站點' },
        { id: 'area', label: '區域' },
        { id: 'path', label: '路徑規劃' }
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
      pointerKey: null,
      stationLayer: null,
      pathSource: null,
      pathLayer: null,
      vehicleSource: null,
      vehicleLayer: null,
      costmapLayer: null,
      pathStart: null,
      pathStops: [],
      stopKeySequence: 0,
      pathStartHeadingEnabled: false,
      pathStartHeading: 0,
      pathVehicleLength: 145,
      pathVehicleWidth: 90,
      pathForkExtendedLength: null,
      systemDimensions: { vehicleLengthCm: 145, vehicleWidthCm: 90, forkExtendedLengthCm: null },
      savingDimensions: false,
      pathSafetyMargin: 10,
      pathForkExtended: false,
      pathUnknownAsObstacle: true,
      pathAllowReverse: true,
      dimensionSource: '',
      pathSettingsLoaded: false,
      pathSettingsOpen: [],
      planningOptionsVisible: false,
      showCostmap: false,
      showFootprints: true,
      planning: false,
      planningLeg: 0,
      planSequence: 0,
      pathResult: null,
      loadingVehiclePose: false,
      navStatus: null,
      startingNavigation: false,
      stoppingNavigation: false,
      navPollTimer: null,
      navStatusRequesting: false,
      slamCalibration: null,
      planTimer: null,
      costmapTimer: null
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
      if (this.mode === 'path') {
        if (!this.pathStart) return '點地圖設定起點（點在站點上會對齊站點）。'
        if (!this.pathStops.length) return '再點一下加入第一個停靠點。'
        return '繼續點擊可追加停靠點；按「清除」重新設定起點。'
      }
      return '點擊加入頂點，雙擊結束繪製。'
    },
    /** SignalR 推播的車輛 SLAM 位姿，以已儲存圖資的原點／解析度換算成 PNG 像素（同後端 SlamToPng）。 */
    vehiclePosePng() {
      const calibration = this.slamCalibration
      const status = AGVStatusStore.state.AGVStatus
      const position = status?.Pose?.position
      const slamThetaDeg = Number(status?.Angle)
      if (!calibration || !(calibration.resolution > 0) || !position) return null
      const slamX = Number(position.x)
      const slamY = Number(position.y)
      if (![slamX, slamY, slamThetaDeg].every(Number.isFinite)) return null

      const originTheta = Number(calibration.originThetaRad) || 0
      const cos = Math.cos(originTheta)
      const sin = Math.sin(originTheta)
      const dx = slamX - calibration.originX
      const dy = slamY - calibration.originY
      const thetaDeg = (((slamThetaDeg - (originTheta * 180) / Math.PI) % 360) + 360) % 360
      return {
        x: (dx * cos + dy * sin) / calibration.resolution,
        y: (-dx * sin + dy * cos) / calibration.resolution,
        thetaDeg,
        locatingError: status.LocStatus !== SICK_LOCALIZATION_OK
      }
    },
    vehiclePoseText() {
      if (!this.slamCalibration) return '未取得（圖資需設定解析度與原點並儲存）'
      const pose = this.vehiclePosePng
      if (!pose) return '未取得（車輛未連線或無位姿資料）'
      const text = `(${this.fmt(pose.x)}, ${this.fmt(pose.y)}) px，朝向 ${this.fmt(pose.thetaDeg)}°`
      return pose.locatingError ? `${text}（定位異常）` : text
    },
    navigationActive() {
      return NAV_ACTIVE_STATES.includes(this.navStatus?.state)
    },
    navBlockReason() {
      if (this.planning) return '規劃中，請稍候。'
      if (!this.pathResult?.ok) return '請先規劃出完整路徑。'
      if (this.pathStart?.source !== 'VEHICLE') return '起點需為車輛目前位置：請按「起點用車輛位置」後重新規劃。'
      if (this.dimensionsDirty) return '車體尺寸尚未寫入系統參數，請先寫入或還原後重新規劃。'
      if (this.dirty) return '圖資有未儲存的變更，請先儲存並重新規劃。'
      return ''
    },
    navStateLabel() {
      return NAV_STATE_LABELS[this.navStatus?.state] || this.navStatus?.state || ''
    },
    navStateTagType() {
      return NAV_STATE_TAG_TYPES[this.navStatus?.state] || 'info'
    },
    navStateClass() {
      const state = this.navStatus?.navigationId ? String(this.navStatus.state || '').toLowerCase() : ''
      return state ? `nav-${state}` : ''
    },
    resultStrategyText() {
      const strategies = [...new Set(this.pathResult?.strategies || [])]
      return strategies.length ? strategies.map((s) => this.strategyLabel(s)).join('、') : '—'
    },
    /** 規劃實際使用的車長：叉車選擇牙叉伸出時用伸出車長。 */
    effectiveVehicleLength() {
      if (this.pathForkExtended && this.pathForkExtendedLength != null) return Number(this.pathForkExtendedLength)
      return Number(this.pathVehicleLength)
    },
    dimensionsDirty() {
      const system = this.systemDimensions
      const differs = (a, b) => a != null && b != null && Math.abs(Number(a) - Number(b)) > 1e-6
      return (
        differs(this.pathVehicleLength, system.vehicleLengthCm) ||
        differs(this.pathVehicleWidth, system.vehicleWidthCm) ||
        differs(this.pathForkExtendedLength, system.forkExtendedLengthCm)
      )
    },
    systemDimensionsText() {
      const system = this.systemDimensions
      const fork = system.forkExtendedLengthCm != null ? `，牙叉伸出 ${system.forkExtendedLengthCm} cm` : ''
      return `${system.vehicleLengthCm} × ${system.vehicleWidthCm} cm${fork}`
    },
    footprintSummary() {
      return `${this.effectiveVehicleLength} × ${this.pathVehicleWidth} cm，安全距離 ${this.pathSafetyMargin} cm`
    },
    dimensionSourceLabel() {
      return DIMENSION_SOURCE_LABELS[this.dimensionSource] || '—'
    },
    resultFootprintText() {
      const fp = this.pathResult?.footprint
      if (!fp) return '—'
      const lengthCm = fp.lengthCm + fp.safetyMarginCm * 2
      const widthCm = fp.widthCm + fp.safetyMarginCm * 2
      return `${lengthCm} × ${widthCm} cm（${this.fmt(fp.lengthPx)} × ${this.fmt(fp.widthPx)} px）`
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
    vehiclePosePng() {
      this.renderVehicleOverlay()
    },
    panelCollapsed() {
      this.$nextTick(() => this.olMap?.updateSize())
    },
    showCostmap() {
      this.refreshCostmapLayer()
    },
    showFootprints() {
      this.renderPathOverlay()
    },
    pathForkExtended() {
      this.onPlanningParameterChanged()
    },
    pathForkExtendedLength() {
      if (this.pathForkExtended) this.onPlanningParameterChanged()
    },
    pathVehicleLength() {
      this.onPlanningParameterChanged()
    },
    pathVehicleWidth() {
      this.onPlanningParameterChanged()
    },
    pathSafetyMargin() {
      this.onPlanningParameterChanged()
    },
    pathUnknownAsObstacle() {
      this.onPlanningParameterChanged()
    },
    pathAllowReverse() {
      if (this.mode === 'path') this.schedulePlan()
    }
  },
  mounted() {
    this.initMap()
    this.reloadFromServer()
    this.onSystemParameterChanged = (param) => this.syncDimensionsFromParameters(param)
    bus.on('ParameterChanged', this.onSystemParameterChanged)
  },
  beforeUnmount() {
    bus.off('ParameterChanged', this.onSystemParameterChanged)
    this.stopNavPolling()
    clearTimeout(this.planTimer)
    clearTimeout(this.costmapTimer)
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
      this.stationLayer = stationLayer

      this.pathSource = new VectorSource()
      this.pathLayer = new VectorLayer({
        source: this.pathSource,
        style: (f) => this.pathFeatureStyle(f),
        zIndex: 4,
        visible: false
      })

      this.vehicleSource = new VectorSource()
      this.vehicleLayer = new VectorLayer({
        source: this.vehicleSource,
        style: (f) => this.pathFeatureStyle(f),
        zIndex: 5,
        visible: false
      })

      this.olMap = new Map({
        target: this.$refs.mapHost,
        layers: [extentBorderLayer, areaLayer, stationLayer, this.pathLayer, this.vehicleLayer],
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
        if (this.mode === 'path') {
          this.handlePathClick(evt)
          return
        }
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

      const planningPath = id === 'path'
      this.pathLayer?.setVisible(planningPath)
      this.vehicleLayer?.setVisible(planningPath)
      this.refreshCostmapLayer()
      this.renderVehicleOverlay()
      if (planningPath) this.enterPathMode()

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
      this.pathResult = null
      this.renderPathOverlay()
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
        this.pathResult = null
        this.renderPathOverlay()
        this.refreshCostmapLayer()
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
        if (this.mode === 'path') {
          this.refreshCostmapLayer()
          this.schedulePlan()
          await this.loadPathSettings()
        }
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
    },
    strategyLabel(strategy) {
      return STRATEGY_LABELS[strategy] || strategy || '—'
    },
    describeEndpoint(endpoint, placeholder) {
      if (!endpoint) return placeholder
      if (endpoint.source === 'VEHICLE') return `車輛目前位置 (${this.fmt(endpoint.x)}, ${this.fmt(endpoint.y)})`
      if (endpoint.source === 'STATION') return `站點 ${endpoint.stationName || endpoint.stationId} (${this.fmt(endpoint.x)}, ${this.fmt(endpoint.y)})`
      return `座標 (${this.fmt(endpoint.x)}, ${this.fmt(endpoint.y)})`
    },
    async enterPathMode() {
      await this.loadPathSettings()
      await this.pollNavigationStatus()
      this.renderPathOverlay()
    },
    /** 導航執行中鎖住規劃相關操作，避免畫面路徑與車上執行的路徑不一致。 */
    blockedByNavigation() {
      if (!this.navigationActive) return false
      this.notify('導航執行中，請先停止導航再修改路徑。', 'warning')
      return true
    },
    navLegStateLabel(state) {
      return state === 'IDLE' ? '等待' : NAV_STATE_LABELS[state] || state
    },
    buildNavigateRequest() {
      const result = this.pathResult
      return {
        mapRevision: result.map?.revision ?? 0,
        vehicleLengthCm: result.footprint?.lengthCm,
        vehicleWidthCm: result.footprint?.widthCm,
        forkExtended: !!result.forkExtended,
        legs: result.legs.map((leg) => ({
          label: leg.label,
          waypoints: leg.waypoints.map((p) => ({ x: p.x, y: p.y, headingDeg: p.headingDeg, reverse: !!p.reverse }))
        }))
      }
    },
    async startNavigation() {
      if (this.navBlockReason) return
      const result = this.pathResult
      try {
        await ElMessageBox.confirm(
          `車輛將依規劃路徑實際移動（${result.legCount} 段、約 ${Number(result.lengthMeters || 0).toFixed(2)} m），並切換為 AUTO 模式。請確認路徑上淨空、人員已遠離。`,
          '開始導航',
          { type: 'warning', confirmButtonText: '開始', cancelButtonText: '取消' }
        )
      } catch {
        return
      }
      this.startingNavigation = true
      try {
        const status = await MrmpPathAPI.Navigate(this.buildNavigateRequest())
        if (!status?.ok) {
          this.notify(status?.message || '開始導航失敗', 'error')
          return
        }
        this.navStatus = status
        this.notify('已開始導航。', 'ok')
        this.startNavPolling()
        this.renderPathOverlay()
      } finally {
        this.startingNavigation = false
      }
    },
    async stopNavigation() {
      this.stoppingNavigation = true
      try {
        const status = await MrmpPathAPI.StopNavigation()
        if (!status?.ok) this.notify(status?.message || '停止導航失敗', 'error')
        else this.navStatus = status
      } finally {
        this.stoppingNavigation = false
      }
    },
    /** 導航進度只在導航執行中輪詢；車輛位置改由 SignalR 推播取得。 */
    async pollNavigationStatus() {
      if (this.navStatusRequesting) return
      const wasActive = this.navigationActive
      this.navStatusRequesting = true
      let status
      try {
        status = await MrmpPathAPI.NavigationStatus()
      } finally {
        this.navStatusRequesting = false
      }
      if (status) {
        this.navStatus = status
        if (wasActive && !this.navigationActive) {
          this.notify(status.message || '導航已結束', status.state === 'SUCCEEDED' ? 'ok' : 'warning')
          if (this.mode === 'path') this.renderPathOverlay()
        }
      }
      if (this.navigationActive) this.startNavPolling()
      else this.stopNavPolling()
    },
    /** AGV 目前位置：實線為車體（系統參數尺寸），虛線為含安全距離的外框；定位異常時改灰色。 */
    renderVehicleOverlay() {
      if (!this.vehicleSource) return
      this.vehicleSource.clear()
      const pose = this.vehiclePosePng
      if (!pose || this.mode !== 'path') return
      const resolution = this.slamCalibration.resolution

      const cmToPx = (cm) => Number(cm) / 100 / resolution
      const bodyLengthPx = cmToPx(this.effectiveVehicleLength)
      const bodyWidthPx = cmToPx(this.pathVehicleWidth)
      const marginPx = cmToPx(this.pathSafetyMargin || 0)
      const locatingError = pose.locatingError
      const addFeature = (geometry, role, extra = {}) =>
        this.vehicleSource.addFeature(new Feature({ geometry, role, locatingError, ...extra }))
      if (bodyLengthPx > 0 && bodyWidthPx > 0) {
        if (marginPx > 0) {
          addFeature(
            new Polygon([this.footprintRing(pose.x, pose.y, pose.thetaDeg, bodyLengthPx + marginPx * 2, bodyWidthPx + marginPx * 2)]),
            'vehicle-margin'
          )
        }
        addFeature(new Polygon([this.footprintRing(pose.x, pose.y, pose.thetaDeg, bodyLengthPx, bodyWidthPx)]), 'vehicle-footprint')
      }
      const arrowLength = Math.max(bodyLengthPx * 0.6, 12)
      addFeature(new LineString(this.headingArrow(pose.x, pose.y, pose.thetaDeg, arrowLength)), 'vehicle-heading')
      addFeature(new Point([pose.x, pose.y]), 'vehicle', { label: locatingError ? 'AGV（定位異常）' : 'AGV' })
    },
    startNavPolling() {
      if (this.navPollTimer) return
      this.navPollTimer = setInterval(() => this.pollNavigationStatus(), NAV_POLL_INTERVAL_MS)
    },
    stopNavPolling() {
      clearInterval(this.navPollTimer)
      this.navPollTimer = null
    },
    async loadPathSettings() {
      const settings = await MrmpPathAPI.GetSettings()
      if (!settings) return null
      this.slamCalibration = settings.slamCalibration || null
      this.applySystemDimensions(
        {
          vehicleLengthCm: settings.vehicleLengthCm,
          vehicleWidthCm: settings.vehicleWidthCm,
          forkExtendedLengthCm: settings.forkExtendedLengthCm ?? null
        },
        settings.vehicleDimensionSource || '',
        !this.pathSettingsLoaded
      )
      if (!this.pathSettingsLoaded) {
        this.pathSafetyMargin = settings.safetyMarginCm
        this.pathUnknownAsObstacle = settings.unknownAsObstacle
        this.pathAllowReverse = settings.allowReverse !== false
        this.pathSettingsLoaded = true
      }
      return settings
    },
    /**
     * 套用系統參數的車體尺寸。面板沒有未寫入的修改時直接同步；
     * 有修改時保留使用者輸入，只更新比對基準並提示。
     */
    applySystemDimensions(dimensions, source, force = false) {
      const hadLocalEdits = this.dimensionsDirty
      const previous = this.systemDimensions
      const changed =
        previous.vehicleLengthCm !== dimensions.vehicleLengthCm ||
        previous.vehicleWidthCm !== dimensions.vehicleWidthCm ||
        previous.forkExtendedLengthCm !== dimensions.forkExtendedLengthCm
      this.systemDimensions = { ...dimensions }
      if (source) this.dimensionSource = source
      if (force || !hadLocalEdits) {
        this.pathVehicleLength = dimensions.vehicleLengthCm
        this.pathVehicleWidth = dimensions.vehicleWidthCm
        this.pathForkExtendedLength = dimensions.forkExtendedLengthCm
        if (dimensions.forkExtendedLengthCm == null) this.pathForkExtended = false
      } else if (changed) {
        this.notify('系統參數的車體尺寸已被更新；此頁的修改尚未寫入，可按「還原」改用系統值。', 'warning')
      }
    },
    /** 系統設定頁（或其他來源）存檔後廣播的 ParameterChanged。 */
    syncDimensionsFromParameters(param) {
      if (!param) return
      const length = Number(param.VehielLength)
      const width = Number(param.VehicleWidth)
      if (!(length > 0) || !(width > 0)) return
      const forkLength = Number(param.ForkAGV?.VehielLengthWitchForkArmExtend)
      const isForkVehicle = this.systemDimensions.forkExtendedLengthCm != null
      this.applySystemDimensions(
        {
          vehicleLengthCm: length,
          vehicleWidthCm: width,
          forkExtendedLengthCm: isForkVehicle && forkLength > 0 ? forkLength : this.systemDimensions.forkExtendedLengthCm
        },
        'VEHICLE_PARAMETERS'
      )
    },
    async saveDimensionsToSystem() {
      const isForkVehicle = this.systemDimensions.forkExtendedLengthCm != null
      const payload = {
        vehicleLengthCm: Number(this.pathVehicleLength),
        vehicleWidthCm: Number(this.pathVehicleWidth)
      }
      if (isForkVehicle) payload.forkExtendedLengthCm = Number(this.pathForkExtendedLength)
      const forkText = isForkVehicle ? `、牙叉伸出 ${payload.forkExtendedLengthCm} cm` : ''
      try {
        await ElMessageBox.confirm(
          `將系統參數的車長改為 ${payload.vehicleLengthCm} cm、車寬 ${payload.vehicleWidthCm} cm${forkText}？此參數也會影響派車上報與其他功能。`,
          '寫入系統參數',
          { type: 'warning', confirmButtonText: '寫入', cancelButtonText: '取消' }
        )
      } catch {
        return
      }
      this.savingDimensions = true
      try {
        const result = await MrmpPathAPI.UpdateVehicleDimensions(payload)
        if (!result?.ok) {
          this.notify(result?.message || '寫入系統參數失敗', 'error')
          return
        }
        const settings = result.settings
        if (settings) {
          this.applySystemDimensions(
            {
              vehicleLengthCm: settings.vehicleLengthCm,
              vehicleWidthCm: settings.vehicleWidthCm,
              forkExtendedLengthCm: settings.forkExtendedLengthCm ?? null
            },
            settings.vehicleDimensionSource || 'VEHICLE_PARAMETERS',
            true
          )
        }
        this.notify('車體尺寸已寫入系統參數。', 'ok')
      } finally {
        this.savingDimensions = false
      }
    },
    revertDimensions() {
      this.applySystemDimensions({ ...this.systemDimensions }, '', true)
    },
    /** 規劃請求的車體欄位：未修改時交給後端讀系統參數，修改中則以面板數值預覽。 */
    vehicleDimensionRequestFields() {
      if (!this.dimensionsDirty) return { forkExtended: !!this.pathForkExtended }
      return {
        vehicleLengthCm: this.effectiveVehicleLength,
        vehicleWidthCm: Number(this.pathVehicleWidth)
      }
    },
    async useVehicleAsStart() {
      if (this.blockedByNavigation()) return
      if (this.mode !== 'path') this.setMode('path')
      this.loadingVehiclePose = true
      try {
        const settings = await this.loadPathSettings()
        const pose = settings?.vehiclePose
        if (!pose) {
          this.notify('取不到車輛位置：需車輛已定位，且圖資已設定原點並儲存。', 'warning')
          return
        }
        this.pathStart = { source: 'VEHICLE', x: pose.x, y: pose.y, theta: pose.thetaDeg }
        this.pathResult = null
        this.renderPathOverlay()
        if (this.pathStops.length) this.runPlan()
      } finally {
        this.loadingVehiclePose = false
      }
    },
    findStationAtPixel(pixel) {
      if (!this.olMap || !this.stationLayer) return null
      const feature = this.olMap.forEachFeatureAtPixel(pixel, (f) => (f.get('kind') === 'station' ? f : undefined), {
        layerFilter: (layer) => layer === this.stationLayer,
        hitTolerance: 8
      })
      if (!feature) return null
      return this.stations.find((s) => s.id === feature.get('id')) || null
    },
    handlePathClick(evt) {
      if (this.blockedByNavigation()) return
      if (!this.hasImage) {
        this.notify('請先載入 PNG。', 'error')
        return
      }
      const station = this.findStationAtPixel(evt.pixel)
      const point = station ? { x: station.node_x, y: station.node_y } : this.fromOl(evt.coordinate)
      if (point.x < 0 || point.y < 0 || point.x >= this.imageWidth || point.y >= this.imageHeight) {
        this.notify('請點在地圖範圍內。', 'warning')
        return
      }
      const endpoint = station
        ? { source: 'STATION', stationId: station.id, stationName: station.name, x: point.x, y: point.y, theta: station.theta ?? 0 }
        : { source: 'POINT', x: point.x, y: point.y }

      if (!this.pathStart) {
        this.pathStart = endpoint
        this.pathStops = []
        this.pathResult = null
        this.pathStartHeadingEnabled = false
        this.pathStartHeading = endpoint.theta ?? 0
        this.renderPathOverlay()
        return
      }
      if (this.pathStops.length >= MAX_PATH_STOPS) {
        this.notify(`停靠點最多 ${MAX_PATH_STOPS} 個。`, 'warning')
        return
      }
      this.pathStops.push({
        ...endpoint,
        key: ++this.stopKeySequence,
        headingEnabled: endpoint.source === 'STATION',
        heading: endpoint.theta ?? 0
      })
      this.onStopsChanged(true)
    },
    clearPath() {
      if (this.blockedByNavigation()) return
      clearTimeout(this.planTimer)
      this.planSequence++
      this.pathStart = null
      this.pathStops = []
      this.pathResult = null
      this.planning = false
      this.planningLeg = 0
      this.renderPathOverlay()
    },
    removeStop(index) {
      if (this.blockedByNavigation()) return
      if (index < 0 || index >= this.pathStops.length) return
      this.pathStops.splice(index, 1)
      this.onStopsChanged()
    },
    moveStop(index, offset) {
      if (this.blockedByNavigation()) return
      const target = index + offset
      if (target < 0 || target >= this.pathStops.length) return
      const [stop] = this.pathStops.splice(index, 1)
      this.pathStops.splice(target, 0, stop)
      this.onStopsChanged()
    },
    /** 停靠點變動：舊結果作廢，重新規劃（點擊新增時立即規劃，其餘延遲合併多次修改）。 */
    onStopsChanged(immediate = false) {
      if (this.blockedByNavigation()) return
      this.planSequence++
      this.planning = false
      this.planningLeg = 0
      this.pathResult = null
      this.renderPathOverlay()
      if (!this.pathStops.length) {
        clearTimeout(this.planTimer)
        return
      }
      if (immediate === true) this.runPlan()
      else this.schedulePlan()
    },
    /** 規劃參數已存檔生效：面板上的安全距離／未知區／倒車改用新預設值，並重新預覽與規劃。 */
    onPlanningOptionsSaved(options) {
      if (!options) return
      this.pathSafetyMargin = options.SafetyMarginCm
      this.pathUnknownAsObstacle = !!options.UnknownAsObstacle
      this.pathAllowReverse = options.AllowReverse !== false
      this.onPlanningParameterChanged()
    },
    onPlanningParameterChanged() {
      this.renderVehicleOverlay()
      if (this.mode !== 'path') return
      if (this.showCostmap) {
        clearTimeout(this.costmapTimer)
        this.costmapTimer = setTimeout(() => this.refreshCostmapLayer(), 500)
      }
      this.schedulePlan()
    },
    schedulePlan() {
      clearTimeout(this.planTimer)
      if (!this.pathStart || !this.pathStops.length || this.navigationActive) return
      this.planTimer = setTimeout(() => this.runPlan(), 400)
    },
    /**
     * 第 legIndex 段的請求：第一段從起點出發；之後每段從上一個停靠點出發，
     * 出發朝向沿用上一段抵達時的車身朝向，停靠點的原地旋轉才會被車體檢查涵蓋。
     */
    buildLegRequest(legIndex, previousArrivalHeadingDeg) {
      const request = {
        ...this.vehicleDimensionRequestFields(),
        safetyMarginCm: Number(this.pathSafetyMargin),
        unknownAsObstacle: !!this.pathUnknownAsObstacle,
        allowReverse: !!this.pathAllowReverse
      }
      if (legIndex === 0) {
        if (this.pathStart.source === 'VEHICLE') {
          request.startFromVehicle = true
        } else {
          request.startX = this.pathStart.x
          request.startY = this.pathStart.y
          if (this.pathStartHeadingEnabled) request.startThetaDeg = Number(this.pathStartHeading)
        }
      } else {
        const from = this.pathStops[legIndex - 1]
        request.startX = from.x
        request.startY = from.y
        if (previousArrivalHeadingDeg != null) request.startThetaDeg = Number(previousArrivalHeadingDeg)
      }
      const stop = this.pathStops[legIndex]
      request.goalX = stop.x
      request.goalY = stop.y
      if (stop.headingEnabled) request.goalThetaDeg = Number(stop.heading)
      return request
    },
    legLabel(legIndex) {
      const from = legIndex === 0 ? '起點' : `停靠點 ${legIndex}`
      return `${from} → 停靠點 ${legIndex + 1}`
    },
    async runPlan() {
      clearTimeout(this.planTimer)
      if (!this.pathStart || !this.pathStops.length || this.navigationActive) return
      const sequence = ++this.planSequence
      const legCount = this.pathStops.length
      const legResults = []
      this.planning = true
      try {
        let arrivalHeadingDeg = null
        for (let legIndex = 0; legIndex < legCount; legIndex++) {
          this.planningLeg = legIndex + 1
          const result = await MrmpPathAPI.Plan(this.buildLegRequest(legIndex, arrivalHeadingDeg))
          if (sequence !== this.planSequence) return
          legResults.push(result || { ok: false, message: '規劃請求失敗' })
          if (legIndex === 0 && result?.start && this.pathStart?.source === 'VEHICLE') {
            this.pathStart = { ...this.pathStart, x: result.start.x, y: result.start.y, theta: result.start.thetaDeg }
          }
          if (!result?.ok || !result.waypoints?.length) break
          arrivalHeadingDeg = result.waypoints[result.waypoints.length - 1].headingDeg
        }
        this.pathResult = { ...this.combineLegResults(legResults, legCount), forkExtended: !!this.pathForkExtended }
        if (!this.pathResult.ok) this.notify(this.pathResult.message || '規劃失敗', 'warning')
        this.renderPathOverlay()
      } finally {
        if (sequence === this.planSequence) {
          this.planning = false
          this.planningLeg = 0
        }
      }
    },
    refreshCostmapLayer() {
      if (!this.olMap) return
      if (this.costmapLayer) {
        this.olMap.removeLayer(this.costmapLayer)
        this.costmapLayer = null
      }
      if (!this.showCostmap || this.mode !== 'path' || !this.hasImage) return

      const source = new ImageStatic({
        url: MrmpPathAPI.CostmapUrl({
          ...this.vehicleDimensionRequestFields(),
          safetyMarginCm: Number(this.pathSafetyMargin),
          unknownAsObstacle: !!this.pathUnknownAsObstacle
        }),
        projection: this.olMap.getView().getProjection(),
        imageExtent: [0, 0, this.imageWidth, this.imageHeight],
        interpolate: false
      })
      source.on('imageloaderror', () => {
        this.notify('無法產生膨脹預覽：請確認圖資已儲存，且已設定解析度與底圖。', 'warning')
      })
      this.costmapLayer = new ImageLayer({ source, zIndex: 1.2 })
      this.olMap.addLayer(this.costmapLayer)
    },
    footprintRing(x, y, headingDeg, lengthPx, widthPx) {
      const heading = (Number(headingDeg) * Math.PI) / 180
      const cos = Math.cos(heading)
      const sin = Math.sin(heading)
      const halfLength = lengthPx / 2
      const halfWidth = widthPx / 2
      const corners = [
        [halfLength, halfWidth],
        [halfLength, -halfWidth],
        [-halfLength, -halfWidth],
        [-halfLength, halfWidth]
      ].map(([along, across]) => [x + along * cos - across * sin, y + along * sin + across * cos])
      corners.push(corners[0])
      return corners
    },
    headingArrow(x, y, headingDeg, lengthPx) {
      const heading = (Number(headingDeg) * Math.PI) / 180
      return [
        [x, y],
        [x + Math.cos(heading) * lengthPx, y + Math.sin(heading) * lengthPx]
      ]
    },
    addPathFeature(geometry, role, extra = {}) {
      this.pathSource.addFeature(new Feature({ geometry, role, ...extra }))
    },
    endpointHeading(endpoint, isStart) {
      if (!endpoint) return null
      if (isStart) {
        if (endpoint.source === 'VEHICLE') return endpoint.theta ?? null
        return this.pathStartHeadingEnabled ? Number(this.pathStartHeading) : null
      }
      return endpoint.headingEnabled ? Number(endpoint.heading) : null
    },
    /**
     * 合併各段結果：停靠點保留下一段的出發資訊（車身朝向、是否倒車），並標記停靠序號；
     * 任一段失敗即停止，保留已完成段落供地圖顯示。
     */
    combineLegResults(legResults, legCount) {
      const failedIndex = legResults.findIndex((leg) => !leg?.ok)
      const completedLegs = failedIndex === -1 ? legResults : legResults.slice(0, failedIndex)
      const waypoints = []
      completedLegs.forEach((leg, legIndex) => {
        const points = leg.waypoints || []
        points.forEach((point, pointIndex) => {
          if (legIndex > 0 && pointIndex === 0) {
            const arrival = waypoints.pop()
            waypoints.push({ ...point, leg: legIndex, stopIndex: arrival?.stopIndex ?? legIndex - 1, arrivalHeadingDeg: arrival?.headingDeg })
            return
          }
          const isLegEnd = pointIndex === points.length - 1
          waypoints.push({ ...point, leg: legIndex, stopIndex: isLegEnd ? legIndex : null })
        })
      })

      const failedLeg = failedIndex === -1 ? null : legResults[failedIndex]
      const withPrefix = (text, legIndex) => (legCount > 1 ? `第 ${legIndex + 1} 段：${text}` : text)
      const referenceLeg = legResults.find((leg) => leg?.footprint) || legResults[0] || {}
      return {
        ok: failedIndex === -1 && legResults.length === legCount,
        legCount,
        completedLegs: completedLegs.length,
        failedLeg: failedIndex === -1 ? null : failedIndex,
        message: failedLeg
          ? withPrefix(`${legCount > 1 ? `（${this.legLabel(failedIndex)}）` : ''}${failedLeg.message || '規劃失敗'}`, failedIndex)
          : '',
        warnings: legResults.flatMap((leg, legIndex) => (leg?.warnings || []).map((w) => withPrefix(w, legIndex))),
        waypoints,
        collisions: failedLeg?.collisions || [],
        lengthMeters: completedLegs.reduce((sum, leg) => sum + Number(leg.lengthMeters || 0), 0),
        elapsedMs: legResults.reduce((sum, leg) => sum + Number(leg?.elapsedMs || 0), 0),
        strategies: completedLegs.map((leg) => leg.strategy).filter(Boolean),
        footprint: referenceLeg.footprint,
        map: referenceLeg.map,
        start: legResults[0]?.start,
        legs: completedLegs.map((leg, legIndex) => ({
          leg: legIndex + 1,
          label: this.legLabel(legIndex),
          start: leg.start,
          goal: leg.goal,
          lengthMeters: leg.lengthMeters,
          strategy: leg.strategy,
          waypoints: leg.waypoints || []
        }))
      }
    },
    renderPathOverlay() {
      if (!this.pathSource) return
      this.pathSource.clear()
      const result = this.pathResult
      const footprint = result?.footprint
      const lengthPx = footprint?.lengthPx || 0
      const widthPx = footprint?.widthPx || 0

      if (result?.waypoints?.length >= 2) {
        const points = result.waypoints
        if (this.showFootprints && lengthPx > 0 && widthPx > 0) this.addFootprintOutlines(points, lengthPx, widthPx)
        for (let i = 0; i + 1 < points.length; i++) {
          const role = points[i].reverse ? 'path-line-reverse' : 'path-line'
          this.addPathFeature(new LineString([[points[i].x, points[i].y], [points[i + 1].x, points[i + 1].y]]), role)
        }
        points
          .slice(1, -1)
          .filter((p) => p.stopIndex == null)
          .forEach((p) => this.addPathFeature(new Point([p.x, p.y]), 'waypoint'))
      }

      if (result && !result.ok && result.collisions?.length) {
        for (const collision of result.collisions) {
          if (lengthPx > 0 && widthPx > 0) {
            this.addPathFeature(new Polygon([this.footprintRing(collision.x, collision.y, collision.headingDeg, lengthPx, widthPx)]), 'collision-footprint')
          }
          this.addPathFeature(new Point([collision.x, collision.y]), 'collision')
        }
      }

      const arrowLength = Math.max(lengthPx * 0.6, 12)
      const lastStopIndex = this.pathStops.length - 1
      const endpoints = [
        { endpoint: this.pathStart, role: 'start', isStart: true, label: '起' },
        ...this.pathStops.map((stop, index) => ({
          endpoint: stop,
          role: index === lastStopIndex ? 'goal' : 'via',
          isStart: false,
          label: String(index + 1)
        }))
      ]
      for (const { endpoint, role, isStart, label } of endpoints) {
        if (!endpoint) continue
        const heading = this.endpointHeading(endpoint, isStart)
        if (heading != null) {
          if (lengthPx > 0 && widthPx > 0) {
            this.addPathFeature(new Polygon([this.footprintRing(endpoint.x, endpoint.y, heading, lengthPx, widthPx)]), `${role}-footprint`)
          }
          this.addPathFeature(new LineString(this.headingArrow(endpoint.x, endpoint.y, heading, arrowLength)), 'heading', { headingDeg: heading })
        }
        this.addPathFeature(new Point([endpoint.x, endpoint.y]), role, { label })
      }
    },
    addFootprintOutlines(points, lengthPx, widthPx) {
      const spacing = Math.max(lengthPx * 0.8, 4)
      let count = 0
      for (let i = 0; i + 1 < points.length && count < MAX_FOOTPRINT_OUTLINES; i++) {
        const from = points[i]
        const to = points[i + 1]
        const segmentLength = Math.hypot(to.x - from.x, to.y - from.y)
        const samples = Math.max(1, Math.ceil(segmentLength / spacing))
        for (let s = 0; s < samples && count < MAX_FOOTPRINT_OUTLINES; s++) {
          const t = s / samples
          const x = from.x + (to.x - from.x) * t
          const y = from.y + (to.y - from.y) * t
          this.addPathFeature(new Polygon([this.footprintRing(x, y, from.headingDeg, lengthPx, widthPx)]), 'footprint')
          count++
        }
      }
    },
    pathFeatureStyle(feature) {
      const role = feature.get('role')
      switch (role) {
        case 'path-line':
          return [
            new Style({ stroke: new Stroke({ color: 'rgba(255, 255, 255, 0.95)', width: 6 }) }),
            new Style({ stroke: new Stroke({ color: '#0e7490', width: 3 }) })
          ]
        case 'path-line-reverse':
          return [
            new Style({ stroke: new Stroke({ color: 'rgba(255, 255, 255, 0.95)', width: 6 }) }),
            new Style({ stroke: new Stroke({ color: '#ea580c', width: 3, lineDash: [8, 6] }) })
          ]
        case 'waypoint':
          return new Style({
            image: new CircleStyle({
              radius: 4,
              fill: new Fill({ color: '#ffffff' }),
              stroke: new Stroke({ color: '#0e7490', width: 2 })
            })
          })
        case 'footprint':
          return new Style({
            fill: new Fill({ color: 'rgba(14, 116, 144, 0.06)' }),
            stroke: new Stroke({ color: 'rgba(14, 116, 144, 0.45)', width: 1 })
          })
        case 'start-footprint':
        case 'goal-footprint':
          return new Style({
            fill: new Fill({ color: role === 'start-footprint' ? 'rgba(22, 163, 74, 0.12)' : 'rgba(220, 38, 38, 0.12)' }),
            stroke: new Stroke({ color: role === 'start-footprint' ? '#16a34a' : '#dc2626', width: 1.5, lineDash: [4, 3] })
          })
        case 'collision-footprint':
          return new Style({
            fill: new Fill({ color: 'rgba(220, 38, 38, 0.18)' }),
            stroke: new Stroke({ color: '#dc2626', width: 1.5 })
          })
        case 'collision':
          return new Style({
            image: new RegularShape({
              points: 4,
              radius: 7,
              radius2: 0,
              angle: Math.PI / 4,
              stroke: new Stroke({ color: '#dc2626', width: 3 })
            })
          })
        case 'heading':
          return new Style({ stroke: new Stroke({ color: '#1f2937', width: 2 }) })
        case 'vehicle-footprint':
          return new Style({
            fill: new Fill({ color: feature.get('locatingError') ? 'rgba(107, 114, 128, 0.25)' : 'rgba(124, 58, 237, 0.28)' }),
            stroke: new Stroke({ color: feature.get('locatingError') ? '#6b7280' : '#7c3aed', width: 2 })
          })
        case 'vehicle-heading':
          return new Style({ stroke: new Stroke({ color: feature.get('locatingError') ? '#6b7280' : '#7c3aed', width: 3 }) })
        case 'vehicle-margin':
          return new Style({
            stroke: new Stroke({
              color: feature.get('locatingError') ? 'rgba(107, 114, 128, 0.7)' : 'rgba(124, 58, 237, 0.7)',
              width: 1.5,
              lineDash: [5, 4]
            })
          })
        case 'vehicle':
          return new Style({
            image: new CircleStyle({
              radius: 4,
              fill: new Fill({ color: feature.get('locatingError') ? '#6b7280' : '#7c3aed' }),
              stroke: new Stroke({ color: '#ffffff', width: 1.5 })
            }),
            text: new Text({
              text: feature.get('label') || '',
              offsetY: -14,
              font: 'bold 11px Segoe UI, Microsoft JhengHei, sans-serif',
              fill: new Fill({ color: feature.get('locatingError') ? '#b45309' : '#5b21b6' }),
              stroke: new Stroke({ color: '#ffffff', width: 3 })
            })
          })
        case 'via-footprint':
          return new Style({
            fill: new Fill({ color: 'rgba(37, 99, 235, 0.1)' }),
            stroke: new Stroke({ color: '#2563eb', width: 1.5, lineDash: [4, 3] })
          })
        case 'start':
        case 'via':
        case 'goal':
          return new Style({
            image: new CircleStyle({
              radius: 10,
              fill: new Fill({ color: ENDPOINT_COLORS[role] }),
              stroke: new Stroke({ color: '#ffffff', width: 2 })
            }),
            text: new Text({
              text: feature.get('label') || '',
              font: 'bold 11px Segoe UI, Microsoft JhengHei, sans-serif',
              fill: new Fill({ color: '#ffffff' })
            })
          })
        default:
          return null
      }
    },
    downloadPathJson() {
      if (!this.pathResult?.ok) return
      const payload = {
        map_id: this.mapId,
        start: this.pathResult.start,
        stops: this.pathResult.legs.map((leg) => leg.goal),
        footprint: this.pathResult.footprint,
        lengthMeters: this.pathResult.lengthMeters,
        legs: this.pathResult.legs,
        waypoints: this.pathResult.waypoints
      }
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `mrmp-path-${this.mapId || 'map'}-${Date.now()}.json`
      link.click()
      URL.revokeObjectURL(url)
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

.path-panel {
  gap: 10px;
}

.path-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
  }
}

.path-sub {
  font-size: 12px;
  color: var(--muted);
}

.path-alert {
  margin: 0;
  padding: 8px 10px;
  border: 1px solid #f5c26b;
  border-radius: 6px;
  background: #fff8e8;
  color: #8a5a00;
  font-size: 12px;
  line-height: 1.45;
}

.endpoint-card {
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 9px 10px;
  background: #fafcfd;
  display: grid;
  gap: 6px;
}

.endpoint-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
}

.endpoint-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
  &.start {
    background: #16a34a;
  }
  &.goal {
    background: #dc2626;
  }
  &.vehicle {
    background: #7c3aed;
  }
}

.vehicle-pose-line {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #5b21b6;
  &.missing {
    color: var(--muted);
  }
  &.warn {
    color: #b45309;
  }
}

.endpoint-value {
  font-size: 13px;
  color: var(--ink);
  word-break: break-all;
}

.stop-count {
  margin-left: auto;
  font-weight: 400;
}

.stop-row {
  display: grid;
  gap: 4px;
  padding: 6px 0 2px;
  border-top: 1px dashed var(--line);
  &.failed {
    background: rgba(220, 38, 38, 0.06);
    border-top-color: #dc2626;
  }
}

.stop-head {
  display: flex;
  align-items: center;
  gap: 6px;
  :deep(.el-button) {
    padding: 0 4px;
    margin-left: 0;
  }
}

.stop-index {
  flex: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #2563eb;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  &.last {
    background: #dc2626;
  }
}

.stop-name {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  word-break: break-all;
}

.stop-actions {
  flex: none;
  display: inline-flex;
}

.heading-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  :deep(.el-input-number) {
    width: 120px;
  }
}

.vehicle-dimension-block {
  display: grid;
  gap: 8px;
  padding: 8px;
  margin-bottom: 10px;
  border: 1px solid var(--line);
  border-radius: 6px;
  &.dirty {
    border-color: #e6a23c;
    background: rgba(230, 162, 60, 0.06);
  }
  .field {
    margin-bottom: 0;
  }
}

.dimension-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
}

.dimension-actions {
  display: flex;
  gap: 6px;
}

.options-btn {
  width: 100%;
  margin-top: 6px;
}

.warn-text {
  color: #b45309;
  margin: 0;
}

.switch-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--ink);
  margin-bottom: 6px;
}

.display-toggles {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
}

.costmap-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
}

.plan-btn {
  width: 100%;
}

.path-result {
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 10px;
  display: grid;
  gap: 8px;
  &.ok {
    border-color: #7cc4b0;
    background: #f2fbf8;
  }
  &.fail {
    border-color: #f0a3a3;
    background: #fff5f5;
  }
}

.nav-card {
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 10px;
  display: grid;
  gap: 8px;
  &.nav-running,
  &.nav-stopping {
    border-color: #a78bfa;
    background: #f7f4ff;
  }
  &.nav-failed {
    border-color: #f0a3a3;
  }
  .plan-btn {
    margin: 0;
  }
}

.nav-legs {
  margin: 0;
  padding-left: 20px;
  display: grid;
  gap: 2px;
  font-size: 12px;
  li span {
    margin-right: 6px;
  }
  small {
    color: var(--muted);
  }
  .leg-running {
    color: #6d28d9;
    font-weight: 600;
  }
  .leg-succeeded small {
    color: #15803d;
  }
  .leg-failed {
    color: #dc2626;
  }
}

.result-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  strong {
    font-size: 14px;
  }
  small {
    color: var(--muted);
    font-size: 12px;
  }
}

.result-message {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: #9f1239;
}

.result-stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px 10px;
  div {
    display: grid;
    gap: 2px;
  }
  span {
    font-size: 11px;
    color: var(--muted);
  }
  b {
    font-size: 13px;
    font-weight: 600;
  }
}

.result-warnings {
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 1.45;
  color: #8a5a00;
}

.waypoint-table-wrap {
  max-height: 220px;
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: #fff;
}

.waypoint-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  .reverse-cell {
    color: #ea580c;
    font-weight: 600;
  }
  .stop-point {
    background: rgba(37, 99, 235, 0.07);
  }
  .stop-badge {
    margin-left: 4px;
    padding: 0 4px;
    border-radius: 3px;
    background: #2563eb;
    color: #fff;
    font-size: 10px;
    white-space: nowrap;
  }
  th,
  td {
    padding: 4px 6px;
    border-bottom: 1px solid #e6ebf0;
    text-align: left;
    white-space: nowrap;
  }
  th {
    position: sticky;
    top: 0;
    background: #f3f6f9;
    color: var(--muted);
    font-weight: 600;
  }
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
