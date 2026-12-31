<template>
  <div class="mrmp-map-editor">
    <header class="topbar">
      <div class="topbar-identity">
        <button type="button" class="home-btn" title="回到主頁" @click="goHome">
          <i class="bi bi-house"></i>
          主頁
        </button>
        <h1>MRMP 圖資</h1>
        <button type="button" class="map-chip" title="圖資設定" @click="openSettings('map')">
          <i class="bi bi-map"></i>
          <span class="map-chip-name">{{ mapDisplayName }}</span>
          <span class="map-chip-meta">{{ mapChipMeta }}</span>
          <i v-if="!mapId.trim()" class="chip-warn" title="尚未填寫地圖編號"></i>
        </button>
        <span class="save-state" :class="dirty ? 'unsaved' : 'saved'">
          <i :class="dirty ? 'bi bi-circle-fill' : 'bi bi-check2'"></i>
          {{ dirty ? '未儲存' : '已儲存' }}
        </span>
      </div>
      <div class="topbar-actions">
        <label class="file-btn">
          <i class="bi bi-image"></i>
          載入 PNG
          <input ref="pngInput" type="file" accept="image/png" @change="onPngSelected" />
        </label>
        <el-button :disabled="saving" title="放棄未儲存的修改，重新載入上次儲存的圖資" @click="restoreLastSaved">
          <i class="bi bi-arrow-counterclockwise btn-icon"></i>還原至上次儲存
        </el-button>
        <el-button type="primary" :loading="saving" :disabled="!dirty && !!mapId" @click="saveAll">
          <i class="bi bi-save btn-icon"></i>儲存
        </el-button>
        <el-button @click="openSettings()"><i class="bi bi-gear btn-icon"></i>設定</el-button>
        <input ref="jsonInput" type="file" accept=".json,application/json" style="display: none" @change="onJsonSelected" />
        <el-dropdown trigger="click" @command="onMoreCommand">
          <el-button><i class="bi bi-three-dots"></i></el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="import">匯入地圖 JSON</el-dropdown-item>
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
            <i class="bi bi-map empty-icon"></i>
            <h2>尚未載入地圖影像</h2>
            <p>載入 PNG 底圖後即可放置站點、繪製區域與規劃路徑。</p>
            <el-button type="primary" size="large" @click="triggerPngPick">載入 PNG</el-button>
          </div>
        </div>

        <template v-if="hasImage">
          <nav class="tool-rail">
            <button
              v-for="tool in tools"
              :key="tool.id"
              type="button"
              class="tool-btn"
              :class="{ active: mode === tool.id }"
              :title="tool.label"
              @click="setMode(tool.id)"
            >
              <i :class="['bi', tool.icon]"></i>
              <span>{{ tool.label }}</span>
            </button>
            <button
              type="button"
              class="tool-btn teach-btn"
              :class="{ blocked: !!teachBlockReason }"
              :disabled="teaching"
              :title="teachBlockReason || '以 AGV 目前的位置與角度建立站點'"
              @click="teachStationAtVehicle"
            >
              <i :class="['bi', teaching ? 'bi-hourglass-split' : 'bi-geo-fill']"></i>
              <span>{{ teaching ? '取樣中' : '踩點' }}</span>
            </button>
          </nav>

          <div class="tool-hint">
            <p>{{ modeHint }}</p>
            <label v-if="mode === 'select'" class="tool-options drag-toggle" title="關閉時點擊站點只會選取，避免誤移">
              <el-switch v-model="allowStationDrag" size="small" />
              <span>允許拖曳站點</span>
            </label>
            <div v-else-if="mode === 'station'" class="tool-options">
              <el-select v-model="defaultStationType" size="small" class="tool-select">
                <el-option v-for="t in stationTypes" :key="t" :label="stationTypeLabel(t)" :value="t" />
              </el-select>
              <el-input-number v-model="defaultTheta" size="small" :min="0" :max="359.999" :step="1" controls-position="right" />
              <span class="unit">°</span>
            </div>
            <div v-else-if="mode === 'area'" class="tool-options">
              <el-select v-model="defaultAreaType" size="small" class="tool-select">
                <el-option v-for="t in areaTypes" :key="t" :label="areaTypeLabel(t)" :value="t" />
              </el-select>
            </div>
          </div>

          <div class="map-corner">
            <span class="coords" :title="dirty ? 'SLAM 座標依目前（未儲存）的解析度與原點換算' : ''">
              <span>PNG {{ cursorPixelText }} px（左上原點）</span>
              <span class="coords-slam">SLAM {{ cursorSlamText }} m</span>
            </span>
            <el-popover placement="top-end" :width="260" trigger="click">
              <template #reference>
                <button type="button" class="corner-btn" title="圖層"><i class="bi bi-layers"></i>圖層</button>
              </template>
              <div class="layer-menu">
                <label v-for="layer in layerToggles" :key="layer.key" class="layer-row">
                  <el-switch :model-value="$data[layer.key]" size="small" @update:model-value="setLayerVisible(layer.key, $event)" />
                  <span>{{ layer.label }}</span>
                </label>
                <div v-if="showCostmap" class="legend-block">
                  <span v-for="item in costmapLegend" :key="item.label" class="legend-item">
                    <i class="swatch" :style="{ background: item.color }"></i>{{ item.label }}
                  </span>
                </div>
              </div>
            </el-popover>
            <button type="button" class="corner-btn" title="回到全圖" @click="fitMap"><i class="bi bi-fullscreen"></i></button>
          </div>
        </template>
      </section>

      <aside class="side-panel" :class="{ collapsed: panelCollapsed }">
        <button
          type="button"
          class="panel-toggle"
          :title="panelCollapsed ? '展開面板' : '收合面板'"
          @click="panelCollapsed = !panelCollapsed"
        >
          <i :class="panelCollapsed ? 'bi bi-chevron-left' : 'bi bi-chevron-right'"></i>
        </button>

        <div v-show="!panelCollapsed" class="panel-inner">
          <div class="side-tabs">
            <button type="button" class="side-tab" :class="{ active: sideTab === 'map' }" @click="selectSideTab('map')">
              <i class="bi bi-pin-map"></i>圖資
            </button>
            <button type="button" class="side-tab" :class="{ active: sideTab === 'route' }" @click="selectSideTab('route')">
              <i class="bi bi-signpost-split"></i>路徑導航
              <i v-if="navigationActive" class="live-dot" title="導航中"></i>
            </button>
          </div>

          <!-- 圖資：站點／區域清單與屬性 -->
          <div v-if="sideTab === 'map'" class="panel-scroll">
            <el-radio-group v-model="listTab" size="small" class="list-switch">
              <el-radio-button label="station">站點 ({{ stations.length }})</el-radio-button>
              <el-radio-button label="area">區域 ({{ areas.length }})</el-radio-button>
            </el-radio-group>

            <div v-if="outOfRangeItems.length" class="notice warn">
              <i class="bi bi-exclamation-triangle"></i>
              <div>
                以下項目超出底圖範圍，請調整或刪除後再儲存：
                <button
                  v-for="item in outOfRangeItems"
                  :key="`${item.kind}:${item.id}`"
                  type="button"
                  class="out-of-range-item"
                  @click="selectOutOfRangeItem(item)"
                >
                  {{ item.kind === 'station' ? '站點' : '區域' }} {{ item.name || item.id }}
                </button>
              </div>
            </div>

            <div v-if="selected" class="inspector">
              <div class="inspector-head">
                <strong>{{ selected.kind === 'station' ? '站點' : '區域' }}・{{ selected.id }}</strong>
                <span>
                  <el-button text type="danger" size="small" @click="deleteSelected"><i class="bi bi-trash"></i></el-button>
                  <el-button text size="small" title="取消選取" @click="clearSelection"><i class="bi bi-x-lg"></i></el-button>
                </span>
              </div>
              <div class="form-grid">
                <label>編號</label>
                <el-input v-model="editId" size="small" @change="applyEditLive" />
                <label>名稱</label>
                <el-input v-model="editName" size="small" @change="applyEditLive" />
                <label>類型</label>
                <el-select v-model="editType" size="small" @change="applyEditLive">
                  <el-option
                    v-for="t in editTypeOptions"
                    :key="t"
                    :label="selected.kind === 'station' ? stationTypeLabel(t) : areaTypeLabel(t)"
                    :value="t"
                  />
                </el-select>
                <template v-if="selected.kind === 'station'">
                  <label>朝向 °</label>
                  <el-input-number v-model="editTheta" size="small" :min="0" :max="359.999" controls-position="right" @change="applyEditLive" />
                  <label>X / Y px（左上原點）</label>
                  <div class="pair">
                    <el-input-number v-model="editX" size="small" :step="0.1" controls-position="right" @change="applyEditLive" />
                    <el-input-number v-model="editY" size="small" :step="0.1" controls-position="right" @change="applyEditLive" />
                  </div>
                  <label>SLAM X / Y m</label>
                  <div
                    :key="`slam-${slamInputKey}`"
                    class="pair"
                    :title="dirty ? '依目前（未儲存）的解析度與原點和像素座標互相換算' : '和像素座標互相換算，修改後站點會移到對應位置'"
                  >
                    <el-input-number
                      :model-value="slamEditable ? selectedStationSlam.x : null"
                      size="small"
                      :step="0.01"
                      :precision="3"
                      :disabled="!slamEditable"
                      placeholder="—"
                      controls-position="right"
                      @change="(value) => applySlamEdit('x', value)"
                    />
                    <el-input-number
                      :model-value="slamEditable ? selectedStationSlam.y : null"
                      size="small"
                      :step="0.01"
                      :precision="3"
                      :disabled="!slamEditable"
                      placeholder="—"
                      controls-position="right"
                      @change="(value) => applySlamEdit('y', value)"
                    />
                  </div>
                  <small v-if="!slamEditable" class="slam-hint">尚未設定解析度與原點，無法使用 SLAM 座標；請先到地圖設定填寫。</small>
                  <label>AGV 踩點</label>
                  <el-button
                    size="small"
                    :loading="teaching"
                    :title="teachBlockReason || '把這個站點的座標與朝向改成 AGV 目前的位置與角度'"
                    @click="applyVehiclePoseToSelected"
                  >
                    套用 AGV 位置
                  </el-button>
                  <template v-if="stationRequiresPeers(editType)">
                    <template v-if="stationAllowsGatewayFalse(editType)">
                    <label>可自由導航</label>
                    <div class="switch-row" title="gateway：此點位可否透過自由導航移動到達">
                      <el-switch v-model="editGateway" size="small" :disabled="editType === 'WORK_STATION'" @change="applyEditLive" />
                      <small>{{
                        editType === 'WORK_STATION'
                          ? '工作站固定 gateway=false：只能從前置點直線前往（不避障）'
                          : editGateway
                            ? 'gateway=true：可自由規劃前往（會避障）'
                            : 'gateway=false：只能從前置點直線前往（不避障）'
                      }}</small>
                    </div>
                    </template>
                    <label>{{ editType === 'WORK_STATION' ? '前置點（選填，一個）' : editType === 'PASSNODE' ? '前置點（選填）' : '前置點' }}</label>
                    <el-select
                      v-if="editType === 'WORK_STATION'"
                      v-model="editWorkStationPeer"
                      size="small"
                      filterable
                      clearable
                      placeholder="interaction_point"
                    >
                      <el-option v-for="p in peerOptions" :key="p.id" :label="p.label" :value="p.id" />
                    </el-select>
                    <el-select
                      v-else
                      v-model="editPeers"
                      size="small"
                      multiple
                      filterable
                      collapse-tags
                      collapse-tags-tooltip
                      placeholder="interaction_point_peers"
                      @change="applyEditLive"
                    >
                      <el-option v-for="p in peerOptions" :key="p.id" :label="p.label" :value="p.id" />
                    </el-select>
                  </template>
                </template>
              </div>
            </div>

            <el-input v-model="listFilter" size="small" clearable placeholder="搜尋編號或名稱" class="list-search">
              <template #prefix><i class="bi bi-search"></i></template>
            </el-input>

            <div class="item-list">
              <template v-if="listTab === 'station'">
                <button
                  v-for="s in filteredStations"
                  :key="s.id"
                  type="button"
                  class="item"
                  :class="{ selected: selected?.kind === 'station' && selected.id === s.id }"
                  @click="selectItem('station', s.id)"
                >
                  <i class="dot" :style="{ background: stationColor(s.type) }"></i>
                  <span class="item-main">
                    <strong>{{ s.name || s.id }}</strong>
                    <small>
                      {{ stationTypeLabel(s.type) }}・({{ fmt(s.node_x) }}, {{ fmt(flipY(s.node_y)) }})・{{ s.theta ?? 0 }}°<template v-if="s.gateway === false">・不可自由導航</template><template v-if="stationRequiresPeers(s.type) && (s.type !== 'PASSNODE' || (s.interaction_point_peers || []).length)">・前置點 {{ (s.interaction_point_peers || []).length }} 個</template>
                    </small>
                  </span>
                </button>
                <p v-if="!stations.length" class="empty-hint">尚無站點。選左側「站點」工具後在地圖上點一下即可放置。</p>
              </template>
              <template v-else>
                <button
                  v-for="a in filteredAreas"
                  :key="a.id"
                  type="button"
                  class="item"
                  :class="{ selected: selected?.kind === 'area' && selected.id === a.id }"
                  @click="selectItem('area', a.id)"
                >
                  <i class="swatch" :style="{ background: areaFill(a.type) }"></i>
                  <span class="item-main">
                    <strong>{{ a.name || a.id }}</strong>
                    <small>{{ areaTypeLabel(a.type) }}・{{ a.nodes.length }} 點</small>
                  </span>
                </button>
                <p v-if="!areas.length" class="empty-hint">尚無區域。選左側「區域」工具後在地圖上繪製多邊形，雙擊結束。</p>
              </template>
              <p v-if="listFilter && !(listTab === 'station' ? filteredStations : filteredAreas).length" class="empty-hint">
                找不到符合「{{ listFilter }}」的項目。
              </p>
            </div>
          </div>

          <!-- 路徑導航：起點與停靠點 → 規劃結果 → 導航 -->
          <template v-else>
            <div class="panel-scroll route-panel">
              <MrmpVehicleControlCard
                :readiness="(navStatus && navStatus.readiness) || []"
                :navigation-active="navigationActive"
                @changed="pollNavigationStatus"
              />
              <p v-if="dirty" class="notice warn">
                <i class="bi bi-exclamation-triangle"></i>
                圖資有未儲存的變更；規劃與導航使用已儲存的圖資。
              </p>

              <section class="step">
                <header class="step-head">
                  <span class="step-no">1</span>
                  <span class="step-title">起點與停靠點</span>
                  <el-button
                    link
                    size="small"
                    :disabled="navigationActive || !pathStops.length"
                    @click="clearPath"
                  >
                    清除
                  </el-button>
                </header>

                <div class="route-point start" :class="{ picking: pickingStart }">
                  <i class="point-badge start">起</i>
                  <div class="point-main">
                    <span class="point-title">{{ startTitle }}</span>
                    <small :class="{ warn: vehiclePosePng && vehiclePosePng.locatingError }">{{ startDetail }}</small>
                  </div>
                  <el-button
                    v-if="pathStart && pathStart.source === 'VEHICLE' && !pickingStart"
                    link
                    size="small"
                    :disabled="navigationActive"
                    title="改在地圖上點選起點（模擬用）"
                    @click="pickStartOnMap"
                  >
                    點地圖
                  </el-button>
                  <el-button
                    v-else
                    link
                    type="primary"
                    size="small"
                    :loading="loadingVehiclePose"
                    :disabled="navigationActive"
                    @click="useVehicleAsStart()"
                  >
                    用車輛位置
                  </el-button>
                </div>
                <div v-if="pathStart && pathStart.source !== 'VEHICLE'" class="point-heading">
                  <el-checkbox v-model="pathStartHeadingEnabled" size="small" @change="schedulePlan">起點朝向</el-checkbox>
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
                  <span class="unit">°</span>
                </div>

                <div
                  v-for="(stop, index) in pathStops"
                  :key="stop.key"
                  class="route-point"
                  :class="{ failed: pathResult && pathResult.failedLeg === index }"
                >
                  <i class="point-badge" :class="index === pathStops.length - 1 ? 'goal' : 'via'">{{ index + 1 }}</i>
                  <div class="point-main">
                    <span class="point-title">{{ stopTitle(stop) }}</span>
                    <span class="point-heading inline">
                      <el-checkbox v-model="stop.headingEnabled" size="small" :disabled="navigationActive" @change="onStopsChanged()">
                        朝向
                      </el-checkbox>
                      <el-input-number
                        v-if="stop.headingEnabled"
                        v-model="stop.heading"
                        size="small"
                        :min="0"
                        :max="359.9"
                        :step="5"
                        :disabled="navigationActive"
                        controls-position="right"
                        @change="onStopsChanged()"
                      />
                    </span>
                  </div>
                  <span class="point-actions">
                    <el-button text size="small" :disabled="navigationActive || index === 0" title="往前移" @click="moveStop(index, -1)">
                      <i class="bi bi-arrow-up"></i>
                    </el-button>
                    <el-button
                      text
                      size="small"
                      :disabled="navigationActive || index === pathStops.length - 1"
                      title="往後移"
                      @click="moveStop(index, 1)"
                    >
                      <i class="bi bi-arrow-down"></i>
                    </el-button>
                    <el-button text size="small" :disabled="navigationActive" title="移除" @click="removeStop(index)">
                      <i class="bi bi-x-lg"></i>
                    </el-button>
                  </span>
                </div>
                <p v-if="!pathStops.length" class="empty-hint">
                  在地圖上依序點擊加入停靠點，最後一點為終點；點在站點上會對齊站點與朝向。
                </p>

                <label v-if="isForkVehicle" class="inline-switch">
                  <el-switch v-model="pathForkExtended" size="small" :disabled="navigationActive" />
                  <span>牙叉伸出狀態（車長 {{ pathForkExtendedLength }} cm）</span>
                </label>
              </section>

              <section class="step">
                <header class="step-head">
                  <span class="step-no">2</span>
                  <span class="step-title">規劃結果</span>
                  <button type="button" class="footprint-chip" title="車體與規劃參數" @click="openSettings('vehicle')">
                    {{ footprintSummary }}
                  </button>
                </header>

                <div v-if="planning" class="result-line busy">
                  <i class="bi bi-arrow-repeat spin"></i>
                  規劃中{{ pathStops.length > 1 && planningLeg ? `（第 ${planningLeg}/${pathStops.length} 段）` : '' }}…
                </div>
                <div v-else-if="!pathResult" class="result-line idle">
                  {{ pathStart && pathStops.length ? '等待規劃' : '加入停靠點後自動規劃' }}
                </div>
                <template v-else>
                  <div v-if="pathResult.ok" class="result-summary ok">
                    <div class="metric">
                      <b>{{ Number(pathResult.lengthMeters || 0).toFixed(2) }}</b><span>m</span>
                    </div>
                    <div class="metric">
                      <b>{{ pathResult.legCount }}</b><span>段</span>
                    </div>
                    <div class="metric">
                      <b>{{ pathResult.waypoints.length }}</b><span>轉折點</span>
                    </div>
                    <div class="metric">
                      <b>{{ pathResult.elapsedMs ?? '—' }}</b><span>ms</span>
                    </div>
                  </div>
                  <div v-else class="result-summary fail">
                    <i class="bi bi-x-octagon"></i>
                    <div>
                      <strong>無法規劃</strong>
                      <p>{{ pathResult.message }}</p>
                      <small v-if="pathResult.completedLegs > 0">前 {{ pathResult.completedLegs }} 段已完成，地圖先顯示這部分。</small>
                    </div>
                  </div>
                  <ul v-if="pathResult.warnings && pathResult.warnings.length" class="result-warnings">
                    <li v-for="(warning, index) in pathResult.warnings" :key="index">{{ warning }}</li>
                  </ul>
                  <p v-if="pathResult.ok && pathResult.waypoints.some((p) => p.reverse)" class="muted-line">
                    <i class="legend-dash"></i>橘色虛線為倒車段
                  </p>
                  <el-collapse v-if="pathResult.ok" v-model="resultDetailOpen" class="result-detail">
                    <el-collapse-item name="detail" title="詳細資料">
                      <dl class="detail-list">
                        <dt>規劃方式</dt>
                        <dd>{{ resultStrategyText }}</dd>
                        <dt>車體（含安全距離）</dt>
                        <dd>{{ resultFootprintText }}</dd>
                      </dl>
                      <div class="waypoint-table-wrap">
                        <table class="waypoint-table">
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>X, Y px</th>
                              <th>朝向</th>
                              <th>下一段</th>
                              <th v-if="pathResult.map && pathResult.map.hasSlamCalibration">SLAM (m)</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr
                              v-for="(point, index) in pathResult.waypoints"
                              :key="index"
                              :class="{ 'stop-point': point.stopIndex != null }"
                            >
                              <td>
                                {{ index + 1 }}
                                <span v-if="point.stopIndex != null" class="stop-badge">停{{ point.stopIndex + 1 }}</span>
                              </td>
                              <td>{{ fmt(point.x) }}, {{ fmt(flipY(point.y)) }}</td>
                              <td>{{ fmt(point.headingDeg) }}°</td>
                              <td :class="{ 'reverse-cell': point.reverse }">
                                {{ index === pathResult.waypoints.length - 1 ? '抵達' : point.reverse ? '倒車' : '前進' }}
                              </td>
                              <td v-if="pathResult.map && pathResult.map.hasSlamCalibration">
                                {{ Number(point.slamX).toFixed(2) }}, {{ Number(point.slamY).toFixed(2) }}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      <el-button size="small" @click="downloadPathJson"><i class="bi bi-download btn-icon"></i>下載路徑 JSON</el-button>
                    </el-collapse-item>
                  </el-collapse>
                </template>
              </section>

              <section class="step" :class="navStateClass">
                <header class="step-head">
                  <span class="step-no">3</span>
                  <span class="step-title">導航</span>
                  <el-tag v-if="navStatus && navStatus.navigationId" size="small" :type="navStateTagType">{{ navStateLabel }}</el-tag>
                </header>
                <p v-if="navigationActive" class="nav-message">{{ navStatus.message }}</p>
                <p v-else-if="navStatus && navStatus.navigationId && navStatus.message" class="muted-line">
                  上次導航：{{ navStatus.message }}
                </p>
                <p v-else class="muted-line">整趟路徑一次下發給車輛，中途停靠點不停車。</p>
                <ol v-if="navStatus && navStatus.legs && navStatus.legs.length" class="nav-legs">
                  <li v-for="leg in navStatus.legs" :key="leg.index" :class="`leg-${String(leg.state).toLowerCase()}`">
                    <span>{{ leg.label || `第 ${leg.index + 1} 段` }}</span>
                    <small>{{ navLegStateLabel(leg.state) }}</small>
                  </li>
                </ol>
              </section>
            </div>

            <footer class="action-bar">
              <template v-if="navigationActive">
                <el-button type="danger" size="large" class="action-main" :loading="stoppingNavigation" @click="stopNavigation">
                  <i class="bi bi-stop-fill btn-icon"></i>停止導航
                </el-button>
                <p class="action-note">停止後車輛會在下一點停車；緊急狀況請直接按急停。</p>
              </template>
              <template v-else>
                <p v-if="navBlockReason && pathStops.length" class="action-note">{{ navBlockReason }}</p>
                <div class="action-row">
                  <el-button
                    size="large"
                    :loading="planning"
                    :disabled="!pathStart || !pathStops.length"
                    title="重新規劃"
                    @click="runPlan"
                  >
                    <i class="bi bi-arrow-repeat"></i>
                  </el-button>
                  <el-button
                    type="success"
                    size="large"
                    class="action-main"
                    :loading="startingNavigation"
                    :disabled="!!navBlockReason"
                    @click="startNavigation"
                  >
                    <i class="bi bi-play-fill btn-icon"></i>開始導航
                  </el-button>
                </div>
              </template>
            </footer>
          </template>
        </div>
      </aside>
    </main>

    <el-drawer
      v-model="settingsVisible"
      title="設定"
      direction="rtl"
      size="440px"
      :modal="false"
      modal-class="mrmp-settings-overlay"
      destroy-on-close
    >
      <el-tabs v-model="settingsSection" class="settings-tabs">
        <el-tab-pane name="map">
          <template #label>
            <span class="tab-label">圖資<i v-if="!mapId.trim()" class="chip-warn"></i></span>
          </template>
          <MrmpMapSettingsForm v-bind="mapSettingsFormProps" v-on="mapSettingsFormListeners" />
          <div class="drawer-actions">
            <span class="muted-line">規劃與導航使用已儲存的圖資。</span>
            <el-button type="primary" :loading="saving" :disabled="!dirty && !!mapId" @click="saveAll">儲存圖資</el-button>
          </div>
        </el-tab-pane>

        <el-tab-pane label="車體" name="vehicle">
          <div class="vehicle-settings">
            <div class="vehicle-source">
              <span>來源：{{ dimensionSourceLabel }}</span>
              <el-tag v-if="dimensionsDirty" size="small" type="warning">未寫入</el-tag>
              <el-tag v-else-if="dimensionSource === 'VEHICLE_PARAMETERS'" size="small" type="success">已同步</el-tag>
              <el-tag v-else size="small" type="info">預設值</el-tag>
            </div>
            <div class="form-grid wide">
              <label>車長 cm</label>
              <el-input-number v-model="pathVehicleLength" :min="10" :max="1000" :step="5" controls-position="right" />
              <label>車寬 cm</label>
              <el-input-number v-model="pathVehicleWidth" :min="10" :max="1000" :step="5" controls-position="right" />
              <template v-if="isForkVehicle">
                <label>牙叉伸出後車長 cm</label>
                <el-input-number v-model="pathForkExtendedLength" :min="10" :max="1000" :step="5" controls-position="right" />
              </template>
            </div>
            <p v-if="dimensionsDirty" class="notice warn">
              <i class="bi bi-eye"></i>
              目前以修改後的尺寸預覽規劃；系統參數為 {{ systemDimensionsText }}。寫入後才能導航。
            </p>
            <div class="drawer-actions">
              <span class="muted-line">安全距離等規劃參數在「規劃與導航」分頁。</span>
              <el-button :disabled="!dimensionsDirty || savingDimensions" @click="revertDimensions">還原</el-button>
              <el-button type="primary" :disabled="!dimensionsDirty" :loading="savingDimensions" @click="saveDimensionsToSystem">
                寫入系統參數
              </el-button>
            </div>
          </div>
        </el-tab-pane>

        <el-tab-pane label="規劃與導航" name="planning">
          <MrmpPathOptionsForm :navigation-active="navigationActive" @saved="onPlanningOptionsSaved" />
        </el-tab-pane>
      </el-tabs>
    </el-drawer>

    <MrmpCalibrationDialog
      v-model="calibrationDialogVisible"
      :image="replacementImage"
      :current="editorCalibration"
      :current-size="{ width: imageWidth, height: imageHeight }"
      :has-items="stations.length + areas.length > 0"
      :can-keep-position="calibrationDefined"
      @apply="applyCalibrationChange"
    />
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
import { h } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import MrmpMapAPI from '@/api/MrmpMapAPI.js'
import MrmpPathAPI from '@/api/MrmpPathAPI.js'
import MrmpPathOptionsForm from '@/components/MrmpMap/MrmpPathOptionsForm.vue'
import MrmpMapSettingsForm from '@/components/MrmpMap/MrmpMapSettingsForm.vue'
import MrmpVehicleControlCard from '@/components/MrmpMap/MrmpVehicleControlCard.vue'
import MrmpCalibrationDialog from '@/components/MrmpMap/MrmpCalibrationDialog.vue'
import { convertHeadingDeg, convertPixel, slamToPixel } from '@/utils/mrmpCalibration.js'
import bus from '@/event-bus'
import { AGVStatusStore, UIStore } from '@/store'
import { useBackendConnection } from '@/composables/v3/useBackendConnection'
import { getV3ReturnPath } from '@/utils/homeRoute'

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
const READINESS_POLL_INTERVAL_MS = 2000
/** SICK loc_status 定位正常值（同後端 IsLocatingError 判斷）。 */
const SICK_LOCALIZATION_OK = 10

/** 車載回報的車控（ROS）連線狀態：0 為已連線（ConnectionStateVM.CONNECTION） */
const VEHICLE_CONTROL_CONNECTED = 0

/** AGV 踩點：取樣時間，以及取樣期間可接受的位移與轉動（定位本身會有小幅跳動） */
const TEACH_SAMPLE_MS = 1000
const TEACH_MAX_MOVE_M = 0.02
const TEACH_MAX_TURN_DEG = 1
/** 踩點位置在此距離內已有站點時，先詢問是否更新該站點 */
const TEACH_NEARBY_M = 0.3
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

const TOOLS = [
  { id: 'select', label: '選取', icon: 'bi-cursor' },
  { id: 'station', label: '站點', icon: 'bi-geo-alt' },
  { id: 'area', label: '區域', icon: 'bi-pentagon' },
  { id: 'path', label: '路徑', icon: 'bi-signpost-split' }
]

const LAYER_TOGGLES = [
  { key: 'showStations', label: '站點' },
  { key: 'showAreas', label: '區域' },
  { key: 'showVehicle', label: 'AGV 位置' },
  { key: 'showPath', label: '規劃路徑' },
  { key: 'showFootprints', label: '沿途車體輪廓' },
  { key: 'showCostmap', label: '膨脹預覽（依車體）' }
]

const COSTMAP_LEGEND = [
  { label: '任何朝向都會撞', color: 'rgba(200, 20, 60, 0.55)' },
  { label: '依朝向可能撞', color: 'rgba(255, 140, 0, 0.45)' },
  { label: '靠牆（代價較高）', color: 'rgba(255, 210, 0, 0.35)' },
  { label: '禁行區', color: 'rgba(220, 30, 30, 0.6)' },
  { label: '限速區', color: 'rgba(40, 120, 255, 0.35)' },
  { label: '未知區', color: 'rgba(90, 90, 110, 0.45)' }
]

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
  components: { MrmpPathOptionsForm, MrmpMapSettingsForm, MrmpVehicleControlCard, MrmpCalibrationDialog },
  setup() {
    const { isConnected, hasReceivedStatus } = useBackendConnection()
    return { backendConnected: isConnected, hasReceivedStatus }
  },
  data() {
    return {
      tools: TOOLS,
      layerToggles: LAYER_TOGGLES,
      costmapLegend: COSTMAP_LEGEND,
      mode: 'select',
      sideTab: 'map',
      listTab: 'station',
      listFilter: '',
      panelCollapsed: false,
      settingsVisible: false,
      settingsSection: 'map',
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
      /** 選取模式下是否可用滑鼠拖曳站點；預設關閉，避免點擊時誤移。 */
      allowStationDrag: false,
      /** AGV 踩點取樣中 */
      teaching: false,
      /** 上一個踩點建立的站點；下一次踩點沿用它目前的類型。 */
      lastTaughtStation: null,
      imageWidth: 0,
      imageHeight: 0,
      hasImage: false,
      imageObjectUrl: null,
      pendingLocalFile: null,
      /** 圖資本身有解析度與原點（不是頁面預設值），才能得知站點的實際位置。 */
      calibrationDefined: false,
      /** 底圖或解析度／原點已在畫面套用但尚未儲存；車上仍是舊圖，規劃結果不能疊在新圖上。 */
      mapPreviewPending: false,
      /** 套用過新底圖或新校正，儲存前要檢查站點與區域是否超出底圖。 */
      rangeCheckRequired: false,
      calibrationDialogVisible: false,
      replacementImage: null,
      selected: null,
      cursorPixel: null,
      editId: '',
      editName: '',
      editType: '',
      editTheta: 0,
      editX: 0,
      editY: 0,
      /** 遞增時重建 SLAM 輸入框，讓未被接受的輸入還原成站點目前的座標。 */
      slamInputKey: 0,
      editGateway: true,
      editPeers: [],
      applyingEdit: false,
      olMap: null,
      imageLayer: null,
      extentBorderSource: null,
      stationSource: null,
      areaSource: null,
      peerLinkSource: null,
      drawInteraction: null,
      selectInteraction: null,
      translateInteraction: null,
      clickKey: null,
      pointerKey: null,
      stationLayer: null,
      areaLayer: null,
      peerLinkLayer: null,
      peerArrowLayer: null,
      pathSource: null,
      pathLayer: null,
      vehicleSource: null,
      vehicleLayer: null,
      costmapLayer: null,
      pathStart: null,
      pickingStart: false,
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
      showStations: true,
      showAreas: true,
      showVehicle: true,
      showPath: true,
      showCostmap: false,
      showFootprints: true,
      resultDetailOpen: [],
      planning: false,
      planningLeg: 0,
      planSequence: 0,
      pathResult: null,
      loadingVehiclePose: false,
      navStatus: null,
      startingNavigation: false,
      stoppingNavigation: false,
      navPollTimer: null,
      readinessPollTimer: null,
      navStatusRequesting: false,
      slamCalibration: null,
      planTimer: null,
      costmapTimer: null
    }
  },
  computed: {
    mapSettingsFormProps() {
      return {
        mapId: this.mapId,
        mapName: this.mapName,
        resolution: this.resolution,
        originX: this.originX,
        originY: this.originY,
        originTheta: this.originTheta,
        hasImage: this.hasImage,
        imageWidth: this.imageWidth,
        imageHeight: this.imageHeight,
        updateTime: this.updateTime,
        updateTimeText: this.updateTimeDisplay,
        dirty: this.dirty
      }
    },
    mapSettingsFormListeners() {
      return {
        'update:mapId': (value) => (this.mapId = value ?? ''),
        'update:mapName': (value) => (this.mapName = value ?? ''),
        'edit-calibration': () => this.openCalibrationDialog(null),
        changed: () => this.markDirty()
      }
    },
    editorCalibration() {
      return {
        resolution: Number(this.resolution),
        originX: Number(this.originX),
        originY: Number(this.originY),
        originTheta: Number(this.originTheta) || 0
      }
    },
    /** 畫面顯示 AGV 用的校正：預覽未儲存的底圖或參數時用頁面上的值，方便儲存前核對位置。 */
    displayCalibration() {
      if (!this.mapPreviewPending) return this.slamCalibration
      const { resolution, originX, originY, originTheta } = this.editorCalibration
      return { resolution, originX, originY, originThetaRad: originTheta }
    },
    /** 換底圖或校正後落在底圖外的站點，以及完全在底圖外的區域。 */
    outOfRangeItems() {
      if (!this.rangeCheckRequired || !this.hasImage) return []
      const width = this.imageWidth
      const height = this.imageHeight
      const stations = this.stations
        .filter((s) => s.node_x < 0 || s.node_y < 0 || s.node_x >= width || s.node_y >= height)
        .map((s) => ({ kind: 'station', id: s.id, name: s.name }))
      const areas = this.areas
        .filter((a) => {
          const xs = a.nodes.map((n) => n[0])
          const ys = a.nodes.map((n) => n[1])
          return Math.max(...xs) <= 0 || Math.max(...ys) <= 0 || Math.min(...xs) >= width || Math.min(...ys) >= height
        })
        .map((a) => ({ kind: 'area', id: a.id, name: a.name }))
      return [...stations, ...areas]
    },
    cursorPixelText() {
      const p = this.cursorPixel
      return p ? `(${p.x.toFixed(1)}, ${this.flipY(p.y).toFixed(1)})` : '—'
    },
    cursorSlamText() {
      const p = this.cursorPixel
      const slam = p ? this.pixelToSlam(p.x, p.y) : null
      return slam ? `(${slam.x.toFixed(2)}, ${slam.y.toFixed(2)})` : '—'
    },
    /** 選取站點的 SLAM 座標（完整精度）；無法換算時為 null。 */
    selectedStationSlam() {
      if (this.selected?.kind !== 'station') return null
      const station = this.stations.find((s) => s.id === this.selected.id)
      return station ? this.pixelToSlam(station.node_x, station.node_y) : null
    },
    /** 圖資有設定解析度與原點才可輸入 SLAM 座標；頁面預設值換算出的位置不可信。 */
    slamEditable() {
      return this.calibrationDefined && this.selectedStationSlam !== null
    },
    mapDisplayName() {
      return this.mapName || this.mapId || '未命名地圖'
    },
    mapChipMeta() {
      if (!this.hasImage) return '尚未載入底圖'
      const widthMeters = (this.imageWidth * this.resolution).toFixed(1)
      const heightMeters = (this.imageHeight * this.resolution).toFixed(1)
      return `${widthMeters} × ${heightMeters} m・${Number(this.resolution).toFixed(3)} m/px`
    },
    filteredStations() {
      return this.filterByKeyword(this.stations)
    },
    filteredAreas() {
      return this.filterByKeyword(this.areas)
    },
    /** 工作站的前置點只有一個（interaction_point 為字串）：以單選欄位編輯 editPeers 的第一個。 */
    editWorkStationPeer: {
      get() {
        return (this.editPeers || [])[0] || ''
      },
      set(value) {
        this.editPeers = value ? [value] : []
        this.applyEditLive()
      }
    },
    /** 互動點、工作站「前置點」可選的站點：目前選取站點以外的全部站點。 */
    peerOptions() {
      const selfId = this.selected?.kind === 'station' ? this.selected.id : null
      return this.stations
        .filter((s) => s.id !== selfId)
        .map((s) => ({
          id: s.id,
          label: `${s.id}${s.name && s.name !== s.id ? `（${s.name}）` : ''}・${this.stationTypeLabel(s.type)}`
        }))
    },
    isForkVehicle() {
      return this.systemDimensions.forkExtendedLengthCm != null
    },
    editTypeOptions() {
      return this.selected?.kind === 'station' ? this.stationTypes : this.areaTypes
    },
    /** 只有選取站點且開啟拖曳時才可用滑鼠移動；區域的拖曳不會寫回資料，因此一律不開放。 */
    stationDragActive() {
      return this.mode === 'select' && this.allowStationDrag && this.selected?.kind === 'station'
    },
    modeHint() {
      if (this.mode === 'select') {
        return this.allowStationDrag ? '點選站點或區域編輯；選取站點後可拖曳調整位置。' : '點選站點或區域編輯。'
      }
      if (this.mode === 'station') return '在地圖上點一下放置站點。'
      if (this.mode === 'path') {
        if (this.pickingStart || !this.pathStart) return '點地圖設定起點（模擬用；導航需以車輛位置為起點）。'
        if (!this.pathStops.length) return '點地圖加入停靠點；點在站點上會對齊站點。'
        return '繼續點擊追加停靠點，最後一點為終點。'
      }
      return '點擊加入頂點，雙擊結束繪製。'
    },
    startTitle() {
      if (this.pickingStart) return '點選地圖設定起點'
      if (!this.pathStart) return '尚未取得車輛位置'
      if (this.pathStart.source === 'VEHICLE') return '車輛目前位置'
      if (this.pathStart.source === 'STATION') return `站點 ${this.pathStart.stationName || this.pathStart.stationId}`
      return '地圖座標（模擬）'
    },
    startDetail() {
      if (this.pickingStart) return '點在站點上會對齊站點；或按「用車輛位置」。'
      if (!this.pathStart) return this.vehiclePoseText
      const position = `(${this.fmt(this.pathStart.x)}, ${this.fmt(this.flipY(this.pathStart.y))}) px`
      if (this.pathStart.source !== 'VEHICLE') return `${position}・只能預覽，不能導航`
      const locating = this.vehiclePosePng?.locatingError ? '・定位異常' : ''
      return `${position}・${this.fmt(this.pathStart.theta)}°${locating}`
    },
    /** SignalR 推播的車輛 SLAM 位姿，以 displayCalibration 換算成 PNG 像素（同後端 SlamToPng）。 */
    vehiclePosePng() {
      const calibration = this.displayCalibration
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
      if (!this.displayCalibration) return '未取得（圖資需設定解析度與原點並儲存）'
      const pose = this.vehiclePosePng
      if (!pose) return '未取得（車輛未連線或無位姿資料）'
      const text = `(${this.fmt(pose.x)}, ${this.fmt(this.flipY(pose.y))}) px，朝向 ${this.fmt(pose.thetaDeg)}°`
      return pose.locatingError ? `${text}（定位異常）` : text
    },
    /** 目前不能用 AGV 位置踩點的原因；可以踩點時為空字串。斷線時 store 會留著最後一次的位置，不可使用。 */
    teachBlockReason() {
      if (!this.hasImage) return '請先載入 PNG 底圖。'
      if (!this.backendConnected || !this.hasReceivedStatus) return '與車載系統未連線，無法取得 AGV 目前位置。'
      if (UIStore.getters.ConnectionState?.RosbridgeServer !== VEHICLE_CONTROL_CONNECTED) {
        return '車控系統未連線，AGV 位置不會更新，無法踩點。'
      }
      if (!this.displayCalibration) return '圖資尚未設定解析度與原點，無法換算 AGV 位置。'
      const pose = this.vehiclePosePng
      if (!pose) return '沒有 AGV 位置資料，無法踩點。'
      if (pose.locatingError) return 'AGV 定位異常，無法踩點。'
      if (pose.x < 0 || pose.y < 0 || pose.x >= this.imageWidth || pose.y >= this.imageHeight) {
        return 'AGV 位置在底圖範圍外，請確認圖資是否正確，以及解析度與原點。'
      }
      return ''
    },
    navigationActive() {
      return NAV_ACTIVE_STATES.includes(this.navStatus?.state)
    },
    navBlockReason() {
      if (this.planning) return '規劃中，請稍候。'
      if (!this.pathResult?.ok) return '請先規劃出完整路徑。'
      if (this.pathStart?.source !== 'VEHICLE') return '起點不是車輛目前位置，只能預覽；按「用車輛位置」後即可導航。'
      const failedReadiness = (this.navStatus?.readiness || []).find((item) => !item.ok)
      if (failedReadiness) return failedReadiness.message || failedReadiness.label
      if (this.dimensionsDirty) return '車體尺寸尚未寫入系統參數（設定 › 車體）。'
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
      return `${this.effectiveVehicleLength} × ${this.pathVehicleWidth} cm・安全 ${this.pathSafetyMargin} cm`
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
    updateTimeDisplay() {
      if (!this.updateTime) return '—'
      const d = new Date(Number(this.updateTime))
      if (Number.isNaN(d.getTime())) return String(this.updateTime)
      return d.toLocaleString()
    }
  },
  watch: {
    /** 選取改變時重畫選取樣式；點擊空白處取消選取也要還原。 */
    selected() {
      this.stationSource?.changed()
      this.areaSource?.changed()
      this.peerLinkSource?.changed()
    },
    stationDragActive(active) {
      this.translateInteraction?.setActive(active)
    },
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
    showStations(visible) {
      this.stationLayer?.setVisible(visible)
      this.peerLinkLayer?.setVisible(visible)
      this.peerArrowLayer?.setVisible(visible)
    },
    showAreas(visible) {
      this.areaLayer?.setVisible(visible)
    },
    showPath(visible) {
      this.pathLayer?.setVisible(visible)
    },
    showVehicle(visible) {
      this.vehicleLayer?.setVisible(visible)
    },
    sideTab(tab) {
      if (tab === 'route') this.startReadinessPolling()
      else this.stopReadinessPolling()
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
      this.schedulePlan()
    }
  },
  async mounted() {
    this.initMap()
    this.onSystemParameterChanged = (param) => this.syncDimensionsFromParameters(param)
    bus.on('ParameterChanged', this.onSystemParameterChanged)
    await this.reloadFromServer()
    await this.loadPathSettings()
    this.renderVehicleOverlay()
    await this.pollNavigationStatus()
  },
  beforeUnmount() {
    bus.off('ParameterChanged', this.onSystemParameterChanged)
    this.stopNavPolling()
    this.stopReadinessPolling()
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
      if (cmd === 'import') this.$refs.jsonInput?.click()
      else if (cmd === 'download') this.downloadActiveMapJson()
      else if (cmd === 'clear') this.clearLocal()
    },
    /** 放棄頁面上的修改，重新載入上次儲存的圖資；有未儲存的修改時先確認。 */
    async restoreLastSaved() {
      if (this.dirty) {
        try {
          await ElMessageBox.confirm('所有未儲存的修改都會消失，且無法復原。確定還原至上次儲存的圖資？', '還原至上次儲存', {
            type: 'warning',
            confirmButtonText: '還原',
            cancelButtonText: '取消'
          })
        } catch {
          return
        }
      }
      await this.reloadFromServer()
    },
    /**
     * 畫面顯示、輸入與匯入 JSON 的像素座標為左上原點（同 MRMP 規格）；編輯器內部、後端與 OL 仍是左下原點。
     * y 用底圖高度翻轉，兩個方向公式相同；沒有底圖時原樣回傳。
     */
    flipY(y) {
      const height = Number(this.imageHeight)
      if (!(height > 0)) return Number(y)
      return Math.round((height - Number(y)) * 1e6) / 1e6
    },
    /**
     * 內部像素座標（左下原點）換算成 SLAM 座標（vehiclePosePng 的反向換算），使用頁面上目前的解析度與原點。
     * 無法換算時回傳 null。
     */
    pixelToSlam(pixelX, pixelY) {
      const resolution = Number(this.resolution)
      if (!(resolution > 0)) return null
      const theta = Number(this.originTheta) || 0
      const cos = Math.cos(theta)
      const sin = Math.sin(theta)
      const x = Number(this.originX) + resolution * (Number(pixelX) * cos - Number(pixelY) * sin)
      const y = Number(this.originY) + resolution * (Number(pixelX) * sin + Number(pixelY) * cos)
      return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null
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
    /**
     * 讀入站點：角度欄位為 yaw（度）；前置點欄位工作站為 interaction_point（字串），互動點為 interaction_point_peers（陣列）。
     * 舊格式的 theta 也接受；兩個前置點欄位不分類型都讀得進來。編輯器內部沿用 theta、interaction_point_peers（陣列）。
     */
    normalizeStation(s) {
      const yaw = s.yaw ?? s.theta
      return {
        id: s.id,
        name: s.name || s.id,
        type: s.type || 'PASSNODE',
        node_x: Number(s.node_x),
        node_y: Number(s.node_y),
        theta: yaw == null ? 0 : Number(yaw),
        gateway: (s.type || 'PASSNODE') === 'WORK_STATION' ? false : s.gateway !== false,
        interaction_point_peers: this.parsePeers(s.interaction_point_peers ?? s.interaction_point)
      }
    },
    /** 前置點可能是字串（工作站 interaction_point）或陣列（互動點 interaction_point_peers），統一轉成陣列。 */
    parsePeers(value) {
      if (Array.isArray(value)) return value.map((p) => String(p ?? '').trim())
      if (value == null) return []
      const single = String(value).trim()
      return single ? [single] : []
    },
    /** 可帶前置點的類型：互動點（interaction_point_peers，必填）、工作站（interaction_point，選填）、通過點（interaction_point_peers，選填）。 */
    stationRequiresPeers(type) {
      return type === 'INTERACTION_POINT' || type === 'WORK_STATION' || type === 'PASSNODE'
    },
    /** gateway 可以是 false 的類型：互動點（可選）、工作站（固定 false）。通過點可帶前置點但固定 true。 */
    stationAllowsGatewayFalse(type) {
      return type === 'INTERACTION_POINT' || type === 'WORK_STATION'
    },
    /**
     * 儲存用的站點內容，欄位順序：id、name、type、node_x、node_y、yaw、gateway、前置點。
     * gateway 一律輸出（工作站固定 false）；前置點：工作站有設才輸出 interaction_point（字串），
     * 互動點一律輸出 interaction_point_peers（陣列），通過點有設才輸出 interaction_point_peers（陣列）。
     */
    serializeStation(s) {
      const type = s.type || 'PASSNODE'
      const out = {
        id: s.id,
        name: s.name,
        type,
        node_x: s.node_x,
        node_y: s.node_y,
        yaw: s.theta ?? 0,
        gateway: type === 'WORK_STATION' ? false : s.gateway !== false
      }
      const peers = s.interaction_point_peers || []
      if (type === 'WORK_STATION') {
        if (peers.length === 1) out.interaction_point = peers[0]
        else if (peers.length > 1) out.interaction_point = [...peers]
      }
      else if (type === 'INTERACTION_POINT') out.interaction_point_peers = [...peers]
      else if (type === 'PASSNODE' && peers.length) out.interaction_point_peers = [...peers]
      return out
    },
    /**
     * 站點 gateway／前置點規則；有問題回傳錯誤訊息。
     * - gateway=false（只能從前置點直線前往）只允許互動點、工作站；工作站固定 false。
     * - 前置點：互動點（interaction_point_peers）必須至少一個；工作站（interaction_point）選填，最多一個；
     *   通過點（interaction_point_peers）選填。內容是其他已存在的站點 ID。
     */
    validateStationRules(stations) {
      const ids = new Set(stations.map((s) => String(s.id)))
      for (const s of stations) {
        const needsPeers = this.stationRequiresPeers(s.type)
        if (s.gateway === false && !this.stationAllowsGatewayFalse(s.type)) {
          return `站點 ${s.id} 的 gateway 為 false（只能從前置點直線前往），類型必須是互動點或工作站。`
        }
        if (!needsPeers) continue
        const label = s.type === 'WORK_STATION' ? '工作站' : s.type === 'PASSNODE' ? '通過點' : '互動點'
        const peers = s.interaction_point_peers || []
        if (!peers.length) {
          if (s.type === 'INTERACTION_POINT') return `互動點 ${s.id} 需要設定前置點（interaction_point_peers）。`
          continue
        }
        if (s.type === 'WORK_STATION' && peers.length > 1) return `工作站 ${s.id} 只能設定一個前置點（interaction_point）。`
        const seen = new Set()
        for (const p of peers) {
          const peer = String(p ?? '').trim()
          if (!peer) return `${label} ${s.id} 的前置點有空白 ID。`
          if (peer === String(s.id)) return `${label} ${s.id} 的前置點不可包含自己。`
          if (!ids.has(peer)) return `${label} ${s.id} 的前置點 ${peer} 不存在。`
          if (seen.has(peer)) return `${label} ${s.id} 的前置點重複：${peer}`
          seen.add(peer)
        }
      }
      return null
    },
    /** 站點改編號或刪除時，同步更新其他站點前置點的引用。 */
    updatePeerReferences(oldId, newId = null) {
      for (const s of this.stations) {
        if (!s.interaction_point_peers?.includes(oldId)) continue
        s.interaction_point_peers = newId
          ? s.interaction_point_peers.map((p) => (p === oldId ? newId : p))
          : s.interaction_point_peers.filter((p) => p !== oldId)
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
    isStationSelected(id) {
      return this.selected?.kind === 'station' && String(this.selected.id) === String(id)
    },
    /** 選取的站點：圓點大小不變，外圍加一圈同色細環，並移到其他站點之上。 */
    stationStyle(feature) {
      const color = this.stationColor(feature.get('type') || 'PASSNODE')
      const selected = this.isStationSelected(feature.get('id'))
      const zIndex = selected ? 1 : 0
      const station = new Style({
        image: new CircleStyle({
          radius: 7,
          fill: new Fill({ color }),
          stroke: new Stroke({ color: '#fff', width: 2 })
        }),
        text: new Text({
          text: feature.get('name') || feature.get('id') || '',
          offsetY: selected ? -20 : -16,
          font: '12px Segoe UI, Microsoft JhengHei, sans-serif',
          fill: new Fill({ color: '#1a2330' }),
          stroke: new Stroke({ color: '#fff', width: 3 })
        }),
        zIndex
      })
      if (!selected) return station
      const ring = new Style({
        image: new CircleStyle({
          radius: 11,
          fill: new Fill({ color: '#fff' }),
          stroke: new Stroke({ color, width: 2 })
        }),
        zIndex
      })
      return [ring, station]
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
      this.peerLinkSource = new VectorSource()
      this.extentBorderSource = new VectorSource()

      // 底圖外框：細實線加外陰影。畫在底圖之下，只露出外側一半，不遮住圖面邊緣的像素。
      const extentBorderLayer = new VectorLayer({
        source: this.extentBorderSource,
        style: [
          new Style({ stroke: new Stroke({ color: 'rgba(27, 36, 48, 0.04)', width: 20, lineJoin: 'round' }) }),
          new Style({ stroke: new Stroke({ color: 'rgba(27, 36, 48, 0.05)', width: 13, lineJoin: 'round' }) }),
          new Style({ stroke: new Stroke({ color: 'rgba(27, 36, 48, 0.07)', width: 7, lineJoin: 'round' }) }),
          new Style({ stroke: new Stroke({ color: '#7c8a99', width: 2.5, lineJoin: 'miter' }) })
        ],
        zIndex: 0.5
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
      // 前置點連線：虛線在站點之下，箭頭在站點之上（避免被站名蓋住）；跟著「站點」圖層一起顯示／隱藏。
      const peerLinkLayer = new VectorLayer({
        source: this.peerLinkSource,
        style: (f, resolution) => this.peerLinkStyle(f, resolution, 'line'),
        zIndex: 2.5,
        visible: this.showStations
      })
      const peerArrowLayer = new VectorLayer({
        source: this.peerLinkSource,
        style: (f, resolution) => this.peerLinkStyle(f, resolution, 'arrow'),
        zIndex: 3.5,
        visible: this.showStations
      })
      this.stationLayer = stationLayer
      this.areaLayer = areaLayer
      this.peerLinkLayer = peerLinkLayer
      this.peerArrowLayer = peerArrowLayer

      this.pathSource = new VectorSource()
      this.pathLayer = new VectorLayer({
        source: this.pathSource,
        style: (f) => this.pathFeatureStyle(f),
        zIndex: 4,
        visible: this.showPath
      })

      this.vehicleSource = new VectorSource()
      this.vehicleLayer = new VectorLayer({
        source: this.vehicleSource,
        style: (f) => this.pathFeatureStyle(f),
        zIndex: 5,
        visible: this.showVehicle
      })

      this.olMap = new Map({
        target: this.$refs.mapHost,
        layers: [extentBorderLayer, areaLayer, peerLinkLayer, stationLayer, peerArrowLayer, this.pathLayer, this.vehicleLayer],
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
        features: this.selectInteraction.getFeatures()
      })
      this.translateInteraction.setActive(this.stationDragActive)
      // 單純點擊也會觸發 translateend，要有實際移動才寫回座標並標記未儲存。
      let stationMoved = false
      this.translateInteraction.on('translatestart', () => {
        stationMoved = false
      })
      // 拖曳站點時前置點連線跟著移動。
      this.translateInteraction.on('translating', () => {
        stationMoved = true
        this.refreshPeerLinks()
      })
      this.translateInteraction.on('translateend', (evt) => {
        if (!stationMoved) return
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
            this.editY = this.flipY(s.node_y)
          }
          this.markDirty()
        })
        this.refreshPeerLinks()
      })

      this.olMap.addInteraction(this.selectInteraction)
      this.olMap.addInteraction(this.translateInteraction)

      this.pointerKey = this.olMap.on('pointermove', (evt) => {
        if (!evt.coordinate) return
        const p = this.fromOl(evt.coordinate)
        this.cursorPixel = p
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
          theta: ((Number(this.defaultTheta) % 360) + 360) % 360,
          gateway: this.defaultStationType !== 'WORK_STATION',
          interaction_point_peers: []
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
    /** 開啟設定抽屜；不指定分頁時沿用上次的分頁。 */
    openSettings(section) {
      if (section) this.settingsSection = section
      this.settingsVisible = true
    },
    /** 右側分頁與工具連動：「路徑導航」對應路徑工具，回到「圖資」時離開路徑工具。 */
    selectSideTab(tab) {
      if (tab === 'route' && this.mode !== 'path') this.setMode('path')
      else if (tab === 'map' && this.mode === 'path') this.setMode('select')
      else this.sideTab = tab
    },
    setLayerVisible(key, visible) {
      this[key] = visible
    },
    filterByKeyword(items) {
      const keyword = this.listFilter.trim().toLowerCase()
      if (!keyword) return items
      return items.filter((item) => `${item.id} ${item.name || ''}`.toLowerCase().includes(keyword))
    },
    clearSelection() {
      this.selected = null
      this.syncSelectHighlight()
    },
    stopTitle(stop) {
      if (stop.source === 'STATION') return `站點 ${stop.stationName || stop.stationId}`
      return `座標 (${this.fmt(stop.x)}, ${this.fmt(this.flipY(stop.y))})`
    },
    setMode(id) {
      this.mode = id
      this.sideTab = id === 'path' ? 'route' : 'map'
      if (id !== 'path') this.pickingStart = false
      if (!this.olMap) return

      if (this.drawInteraction) {
        this.olMap.removeInteraction(this.drawInteraction)
        this.drawInteraction = null
      }

      const selecting = id === 'select'
      this.selectInteraction?.setActive(selecting)
      this.translateInteraction?.setActive(this.stationDragActive)

      if (id === 'path') this.enterPathMode()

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
      this.refreshPeerLinks()
      this.syncSelectHighlight()
    },
    /**
     * 前置點連線：從前置點畫到站點（車子由前置點前往該站點）。
     * 兩站互為前置點時只畫一條、兩端都有箭頭（雙向）；只有一方設定時為單向。
     * 只畫會輸出前置點的類型（互動點、工作站、通過點）；站點位置取地圖上的圓點，拖曳中也會跟著動。
     */
    refreshPeerLinks() {
      if (!this.peerLinkSource) return
      this.peerLinkSource.clear()
      const position = Object.create(null)
      for (const s of this.stations) {
        const id = String(s.id)
        const feature = this.stationSource?.getFeatureById(`station:${id}`)
        position[id] = feature ? feature.getGeometry().getCoordinates() : this.toOl(s.node_x, s.node_y)
      }
      const SEP = '\u0000'
      const directed = new Set()
      for (const s of this.stations) {
        if (!this.stationRequiresPeers(s.type)) continue
        const id = String(s.id)
        for (const p of s.interaction_point_peers || []) {
          const peer = String(p ?? '').trim()
          if (!peer || peer === id || !position[peer]) continue
          directed.add(`${peer}${SEP}${id}`)
        }
      }
      const drawn = new Set()
      for (const key of directed) {
        const [from, to] = key.split(SEP)
        const reverse = `${to}${SEP}${from}`
        if (drawn.has(reverse)) continue
        drawn.add(key)
        this.peerLinkSource.addFeature(
          new Feature({
            geometry: new LineString([position[from], position[to]]),
            kind: 'peer-link',
            from,
            to,
            bidirectional: directed.has(reverse)
          })
        )
      }
    },
    /**
     * 前置點連線樣式：灰色虛線，箭頭指向站點（雙向時兩端都有）；兩端讓出站點圓點，箭頭尖端貼在圓點邊緣。
     * part：'line' 只畫虛線（站點下層），'arrow' 只畫箭頭（站點上層）。
     */
    peerLinkStyle(feature, resolution, part) {
      const [a, b] = feature.getGeometry().getCoordinates()
      const dx = b[0] - a[0]
      const dy = b[1] - a[1]
      const length = Math.hypot(dx, dy)
      if (!length) return null
      const STATION_GAP_PX = 11 // 站點圓點半徑 7＋白邊與間隙
      const SELECTED_STATION_GAP_PX = 14 // 選取時讓開外環
      const ARROW_RADIUS_PX = 6
      const stationGap = (id) => (this.isStationSelected(id) ? SELECTED_STATION_GAP_PX : STATION_GAP_PX)
      const startGap = stationGap(feature.get('from'))
      const endGap = stationGap(feature.get('to'))
      const color = '#6b7280'
      const ux = dx / length
      const uy = dy / length
      const bidirectional = feature.get('bidirectional')
      const arrowOffset = (gapPx) => Math.min((gapPx + ARROW_RADIUS_PX) * resolution, length * 0.45)
      const startOffset = bidirectional ? arrowOffset(startGap) : Math.min(startGap * resolution, length * 0.3)
      const endOffset = arrowOffset(endGap)
      const start = [a[0] + ux * startOffset, a[1] + uy * startOffset]
      const end = [b[0] - ux * endOffset, b[1] - uy * endOffset]
      // OL 的 rotation 以「上方」為 0、順時針為正。
      const arrow = (point, rotation) =>
        new Style({
          geometry: new Point(point),
          image: new RegularShape({
            points: 3,
            radius: ARROW_RADIUS_PX,
            rotation,
            rotateWithView: true,
            fill: new Fill({ color })
          })
        })
      if (part === 'line') {
        return new Style({
          geometry: new LineString([start, end]),
          stroke: new Stroke({ color, width: 1.5, lineDash: [6, 4] })
        })
      }
      const arrows = [arrow(end, Math.atan2(dx, dy))]
      if (bidirectional) arrows.push(arrow(start, Math.atan2(-dx, -dy)))
      return arrows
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
        this.editY = this.flipY(s.node_y)
        this.editGateway = s.gateway !== false
        this.editPeers = [...(s.interaction_point_peers || [])]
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
        const oldId = s.id
        s.id = id
        s.name = String(this.editName || '').trim() || id
        s.type = this.editType
        s.theta = ((Number(this.editTheta) % 360) + 360) % 360
        s.node_x = Number(this.editX)
        s.node_y = this.flipY(this.editY)
        // 工作站固定不可自由導航；互動點可自行設定；其他類型固定可自由導航。
        if (this.editType === 'WORK_STATION') this.editGateway = false
        else if (this.editType !== 'INTERACTION_POINT') this.editGateway = true
        s.gateway = this.editGateway !== false
        // 工作站只能有一個前置點；從互動點改成工作站時只保留第一個。
        if (this.editType === 'WORK_STATION' && (this.editPeers || []).length > 1) this.editPeers = [this.editPeers[0]]
        s.interaction_point_peers = [...(this.editPeers || [])]
        if (oldId !== id) this.updatePeerReferences(oldId, id)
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
    /**
     * 以 SLAM 座標（公尺）移動選取的站點：換算成像素後走 applyEditLive。
     * 原點有旋轉時單改一軸也會同時影響像素 X、Y，因此兩軸一起換算；未修改的軸用完整精度的值。
     */
    applySlamEdit(axis, value) {
      if (!this.slamEditable) return
      if (value === null || value === undefined || !Number.isFinite(Number(value))) {
        this.slamInputKey += 1
        return
      }
      const station = this.stations.find((s) => s.id === this.selected.id)
      const target = { ...this.selectedStationSlam, [axis]: Number(value) }
      const pixel = slamToPixel(this.editorCalibration, target.x, target.y)
      this.editX = Math.round(pixel.x * 1e6) / 1e6
      this.editY = this.flipY(pixel.y)
      this.applyEditLive()

      // 編號空白或重複時 applyEditLive 不會套用，座標欄位要還原。
      if (station.node_x !== this.editX || station.node_y !== this.flipY(this.editY)) {
        this.editX = station.node_x
        this.editY = this.flipY(station.node_y)
        this.slamInputKey += 1
        return
      }
      const outside =
        station.node_x < 0 || station.node_y < 0 || station.node_x >= this.imageWidth || station.node_y >= this.imageHeight
      if (this.hasImage && outside) {
        this.notify(`站點 ${station.id} 的 SLAM 座標超出底圖範圍，請確認座標或解析度與原點。`, 'warning')
      }
    },
    /**
     * 取得 AGV 靜止時的位姿：間隔取樣兩次，確認期間有收到新資料且車子沒有移動。
     * 無法踩點時顯示原因並回傳 null。
     */
    async captureVehiclePose() {
      if (this.teaching) return null
      if (this.teachBlockReason) {
        this.notify(this.teachBlockReason, 'warning')
        return null
      }
      this.teaching = true
      try {
        const before = this.vehiclePosePng
        const statusBefore = AGVStatusStore.state.AGVStatus
        await new Promise((resolve) => setTimeout(resolve, TEACH_SAMPLE_MS))
        if (this.teachBlockReason) {
          this.notify(this.teachBlockReason, 'warning')
          return null
        }
        if (AGVStatusStore.state.AGVStatus === statusBefore) {
          this.notify('沒有收到新的 AGV 位置，請確認連線後再試。', 'warning')
          return null
        }
        const pose = this.vehiclePosePng
        const moved = this.poseDistanceMeters(before, pose)
        if (moved > TEACH_MAX_MOVE_M || this.headingDifferenceDeg(before.thetaDeg, pose.thetaDeg) > TEACH_MAX_TURN_DEG) {
          this.notify('AGV 還在移動，請停穩後再踩點。', 'warning')
          return null
        }
        return {
          x: Math.round(pose.x * 1e6) / 1e6,
          y: Math.round(pose.y * 1e6) / 1e6,
          thetaDeg: (Math.round(pose.thetaDeg * 1e3) / 1e3) % 360
        }
      } finally {
        this.teaching = false
      }
    },
    poseDistanceMeters(a, b) {
      return Math.hypot(a.x - b.x, a.y - b.y) * Number(this.displayCalibration?.resolution)
    },
    headingDifferenceDeg(a, b) {
      return Math.abs(((((Number(a) - Number(b)) % 360) + 540) % 360) - 180)
    },
    /** 以 AGV 目前的位置與角度建立站點；附近已有站點時先詢問要更新或另外新增。 */
    async teachStationAtVehicle() {
      const pose = await this.captureVehiclePose()
      if (!pose) return

      const nearest = this.stations
        .map((s) => ({ station: s, distance: this.poseDistanceMeters({ x: s.node_x, y: s.node_y }, pose) }))
        .sort((a, b) => a.distance - b.distance)[0]
      if (nearest && nearest.distance <= TEACH_NEARBY_M) {
        const { id, name } = nearest.station
        try {
          await ElMessageBox.confirm(
            `AGV 距離站點 ${name || id} 只有 ${(nearest.distance * 100).toFixed(1)} 公分。要把它更新成 AGV 目前的位置與角度，還是另外新增站點？`,
            '附近已有站點',
            {
              type: 'warning',
              confirmButtonText: '更新此站點',
              cancelButtonText: '另外新增',
              distinguishCancelAndClose: true
            }
          )
          this.applyPoseToStation(id, pose)
          return
        } catch (action) {
          if (action !== 'cancel') return
        }
      }

      const id = this.uniqueId('station', this.stations)
      const type = this.lastTaughtStation?.type || this.defaultStationType
      this.stations.push({
        id,
        name: id,
        type,
        node_x: pose.x,
        node_y: pose.y,
        theta: pose.thetaDeg,
        gateway: type !== 'WORK_STATION',
        interaction_point_peers: []
      })
      this.lastTaughtStation = this.stations[this.stations.length - 1]
      this.showTaughtStation(id, `已在 AGV 位置建立${this.stationTypeLabel(type)} ${id}`)
    },
    /** 把選取站點的座標與朝向改成 AGV 目前的位置與角度；編號、類型與前置點不變。 */
    async applyVehiclePoseToSelected() {
      if (this.selected?.kind !== 'station') return
      const id = this.selected.id
      const pose = await this.captureVehiclePose()
      const station = pose && this.stations.find((s) => s.id === id)
      if (!station) return
      const distance = this.poseDistanceMeters({ x: station.node_x, y: station.node_y }, pose)
      try {
        await ElMessageBox.confirm(
          `站點 ${station.name || id} 將移動 ${distance.toFixed(2)} 公尺，朝向由 ${this.fmt(station.theta)}° 改為 ${this.fmt(pose.thetaDeg)}°。編號、類型與前置點不變。`,
          '套用 AGV 位置',
          { type: 'warning', confirmButtonText: '套用', cancelButtonText: '取消' }
        )
      } catch {
        return
      }
      this.applyPoseToStation(id, pose)
    },
    applyPoseToStation(id, pose) {
      const station = this.stations.find((s) => s.id === id)
      if (!station) return
      station.node_x = pose.x
      station.node_y = pose.y
      station.theta = pose.thetaDeg
      this.showTaughtStation(id, `已將站點 ${station.name || id} 更新為 AGV 位置`)
    },
    /** 踩點後標記未儲存、選取該站點並顯示屬性面板。 */
    showTaughtStation(id, message) {
      this.markDirty()
      if (this.mode === 'path') this.setMode('select')
      this.panelCollapsed = false
      this.sideTab = 'map'
      this.listTab = 'station'
      this.refreshStationFeatures()
      this.selectItem('station', id)
      this.notify(`${message}，確認後請按「儲存」。`, 'ok')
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
        const deletedId = this.selected.id
        this.stations = this.stations.filter((x) => x.id !== deletedId)
        this.updatePeerReferences(deletedId)
        this.refreshStationFeatures()
      } else {
        this.areas = this.areas.filter((x) => x.id !== this.selected.id)
        this.refreshAreaFeatures()
      }
      this.selected = null
      this.markDirty()
      this.syncSelectHighlight()
    },
    /**
     * 匯入地圖 JSON（與「下載 active-map.json」相同格式，站點／區域像素座標為左上原點）。
     * JSON 有提供的欄位才會取代目前內容；只改編輯器，按「儲存」才會寫入車上。
     */
    async onJsonSelected(evt) {
      const file = evt.target.files?.[0]
      evt.target.value = ''
      if (!file) return
      let doc
      try {
        const parsed = JSON.parse((await file.text()).replace(/^\uFEFF/, ''))
        // 也接受 { map: {...} } 包一層的格式（例如 API 回應）
        doc = parsed && parsed.map && !parsed.station_info && !parsed.area_info ? parsed.map : parsed
      } catch (e) {
        this.notify(`JSON 解析失敗：${e.message}`, 'error')
        return
      }
      const error = this.validateImportedMap(doc)
      if (error) {
        this.notify(`無法匯入：${error}`, 'error')
        return
      }
      const hasCoordinates = (doc.station_info?.length || 0) + (doc.area_info?.length || 0) > 0
      if (hasCoordinates && !doc.image && !this.hasImage) {
        this.notify('無法匯入：目前沒有底圖，無法換算左上原點的像素座標；請先載入 PNG，或匯入含 image 的 JSON。', 'error')
        return
      }

      const normalizeTheta = (t) => ((Number(t) % 360) + 360) % 360
      // 匯入檔與「下載 active-map.json」同格式：yaw 為弧度，換成度給編輯器；舊格式 theta 仍視為度。
      const yawRadiansToDegrees = (rad) => Math.round(((Number(rad) * 180) / Math.PI) * 1e9) / 1e9
      const stations = Array.isArray(doc.station_info)
        ? doc.station_info.map((s) => {
            const station = this.normalizeStation(s)
            station.theta = normalizeTheta(s.yaw != null ? yawRadiansToDegrees(s.yaw) : station.theta)
            return station
          })
        : null
      const areas = Array.isArray(doc.area_info) ? doc.area_info.map(this.normalizeArea) : null
      const hasOrigin = Array.isArray(doc.origin) && doc.origin.length >= 2
      const lines = []
      if (doc.map_id) lines.push(`地圖編號：${doc.map_id}（目前 ${this.mapId || '未設定'}）`)
      if (stations) lines.push(`站點：${stations.length} 個，取代目前 ${this.stations.length} 個`)
      if (areas) lines.push(`區域：${areas.length} 個，取代目前 ${this.areas.length} 個`)
      if (Number(doc.resolution) > 0) lines.push(`解析度：${doc.resolution} m/px`)
      if (hasOrigin) lines.push(`原點：[${doc.origin.join(', ')}]`)
      lines.push(doc.image ? '底圖：改用 JSON 內的 PNG' : '底圖：沿用目前的 PNG')
      if (hasCoordinates) lines.push('座標：站點／區域以 PNG 左上原點讀入；站點 yaw 以弧度讀入。')
      lines.push('匯入後按「儲存」才會寫入車上。')
      try {
        await ElMessageBox.confirm(h('div', lines.map((line) => h('div', line))), `匯入 ${file.name}`, {
          type: 'warning',
          confirmButtonText: '匯入',
          cancelButtonText: '取消'
        })
      } catch {
        return
      }

      if (doc.map_id) this.mapId = String(doc.map_id)
      if (doc.map_name) this.mapName = String(doc.map_name)
      if (Number(doc.resolution) > 0) this.resolution = Number(doc.resolution)
      if (hasOrigin) {
        this.originX = Number(doc.origin[0])
        this.originY = Number(doc.origin[1])
        this.originTheta = doc.origin.length >= 3 ? Number(doc.origin[2]) : 0
      }
      if (Number(doc.resolution) > 0 && hasOrigin) this.calibrationDefined = true
      if (doc.image || Number(doc.resolution) > 0 || hasOrigin) this.mapPreviewPending = true
      if (stations) this.stations = stations
      if (areas) this.areas = areas
      if (doc.image) {
        try {
          const imageFile = this.base64PngToFile(doc.image, `${doc.map_id || 'map'}.png`)
          this.clearImageObject()
          this.imageObjectUrl = URL.createObjectURL(imageFile)
          this.pendingLocalFile = imageFile
          await this.setBackgroundImage(this.imageObjectUrl)
        } catch (e) {
          this.notify(`JSON 內的底圖無法載入，沿用目前的 PNG：${e.message || e}`, 'warning')
        }
      }
      // JSON 為左上原點，依匯入後的底圖高度換回編輯器內部的左下原點
      if (stations) this.stations.forEach((s) => (s.node_y = this.flipY(s.node_y)))
      if (areas) this.areas.forEach((a) => (a.nodes = a.nodes.map((n) => [n[0], this.flipY(n[1])])))
      this.selected = null
      this.refreshStationFeatures()
      this.refreshAreaFeatures()
      this.pathResult = null
      this.renderPathOverlay()
      this.refreshCostmapLayer()
      this.markDirty()
      this.notify(`已匯入 ${file.name}，確認無誤後請按「儲存」。`, 'ok')
    },
    /** 檢查匯入的地圖 JSON；有問題回傳錯誤訊息，沒問題回傳 null。 */
    validateImportedMap(doc) {
      if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return '內容不是地圖 JSON 物件。'
      if (doc.station_info == null && doc.area_info == null) return '沒有 station_info 或 area_info。'
      if (doc.station_info != null && !Array.isArray(doc.station_info)) return 'station_info 必須是陣列。'
      if (doc.area_info != null && !Array.isArray(doc.area_info)) return 'area_info 必須是陣列。'
      const isNumber = (v) => v !== null && v !== '' && Number.isFinite(Number(v))
      const stationIds = new Set()
      for (const s of doc.station_info || []) {
        const id = String(s?.id ?? '').trim()
        if (!id) return '有站點缺少 id。'
        if (stationIds.has(id)) return `站點 id 重複：${id}`
        stationIds.add(id)
        if (s.type != null && s.type !== '' && !this.stationTypes.includes(s.type)) return `站點 ${id} 的類型不支援：${s.type}`
        if (!isNumber(s.node_x) || !isNumber(s.node_y)) return `站點 ${id} 的座標不是數字。`
        if (s.yaw != null && !isNumber(s.yaw)) return `站點 ${id} 的 yaw 不是數字。`
        if (s.yaw != null && Math.abs(Number(s.yaw)) > 2 * Math.PI + 1e-9) {
          return `站點 ${id} 的 yaw = ${s.yaw} 超出弧度範圍（-2π～2π）；匯入檔的 yaw 必須是弧度，可能是以度為單位的舊檔。`
        }
        if (s.yaw == null && s.theta != null && !isNumber(s.theta)) return `站點 ${id} 的 theta 不是數字。`
        if (s.gateway != null && typeof s.gateway !== 'boolean') return `站點 ${id} 的 gateway 必須是 true 或 false。`
        const isId = (p) => typeof p === 'string' || typeof p === 'number'
        const isIds = (v) => v == null || isId(v) || (Array.isArray(v) && v.every(isId))
        if (!isIds(s.interaction_point)) return `站點 ${id} 的 interaction_point 必須是站點 ID 字串。`
        if (!isIds(s.interaction_point_peers)) return `站點 ${id} 的 interaction_point_peers 必須是站點 ID 陣列。`
      }
      const peerError = this.validateStationRules((doc.station_info || []).map(this.normalizeStation))
      if (peerError) return peerError
      const areaIds = new Set()
      for (const a of doc.area_info || []) {
        const id = String(a?.id ?? '').trim()
        if (!id) return '有區域缺少 id。'
        if (areaIds.has(id)) return `區域 id 重複：${id}`
        areaIds.add(id)
        if (!this.areaTypes.includes(a.type)) return `區域 ${id} 的類型不支援：${a.type}`
        if (!Array.isArray(a.nodes) || a.nodes.length < 3) return `區域 ${id} 至少需要 3 個點。`
        if (!a.nodes.every((n) => Array.isArray(n) && n.length >= 2 && isNumber(n[0]) && isNumber(n[1]))) {
          return `區域 ${id} 的點必須是 [x, y] 數字。`
        }
      }
      if (doc.resolution != null && !(Number(doc.resolution) > 0)) return 'resolution 必須大於 0。'
      if (doc.origin != null) {
        if (!Array.isArray(doc.origin) || doc.origin.length < 2 || doc.origin.length > 3 || !doc.origin.every(isNumber)) {
          return 'origin 必須是 [x, y] 或 [x, y, theta] 數字。'
        }
      }
      return null
    },
    /** Base64（可含 data:image/png;base64, 前綴）→ PNG File。 */
    base64PngToFile(value, name) {
      const base64 = String(value).replace(/^data:[^,]*,/, '').replace(/\s/g, '')
      const binary = atob(base64)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
      return new File([bytes], name, { type: 'image/png' })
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
        this.calibrationDefined = data.map.resolution > 0 && origin.length >= 2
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
        this.calibrationDefined = false
        this.stations = []
        this.areas = []
      }

      this.selected = null
      this.dirty = false
      this.mapPreviewPending = false
      this.rangeCheckRequired = false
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
      const url = URL.createObjectURL(file)
      try {
        const img = await this.loadHtmlImage(url)
        this.openCalibrationDialog({ file, name: file.name, width: img.naturalWidth, height: img.naturalHeight })
      } catch (e) {
        this.notify(e.message || 'PNG 讀取失敗', 'error')
      } finally {
        URL.revokeObjectURL(url)
      }
    },
    /** 更換底圖（image）或只改解析度／原點（null）。 */
    openCalibrationDialog(image) {
      if (this.navigationActive) {
        this.notify('導航執行中，請先停止導航再修改底圖、解析度或原點。', 'warning')
        return
      }
      this.replacementImage = image
      this.calibrationDialogVisible = true
    },
    /**
     * 一次套用新底圖與新的解析度／原點；keep 為 'slam' 時站點與區域維持 SLAM 位置，重算像素與朝向。
     * 只改編輯器，按「儲存」才會寫入車上。
     */
    async applyCalibrationChange({ calibration, keep }) {
      const image = this.replacementImage
      if (image) {
        const url = URL.createObjectURL(image.file)
        try {
          await this.setBackgroundImage(url)
        } catch (e) {
          URL.revokeObjectURL(url)
          this.notify(e.message || 'PNG 讀取失敗', 'error')
          return
        }
        this.clearImageObject()
        this.imageObjectUrl = url
        this.pendingLocalFile = image.file
      }

      const previous = this.editorCalibration
      if (keep === 'slam' && this.calibrationDefined) {
        for (const s of this.stations) {
          const pixel = convertPixel(previous, calibration, s.node_x, s.node_y)
          s.node_x = pixel.x
          s.node_y = pixel.y
          s.theta = convertHeadingDeg(previous, calibration, s.theta ?? 0)
        }
        for (const a of this.areas) {
          a.nodes = a.nodes.map((n) => {
            const pixel = convertPixel(previous, calibration, n[0], n[1])
            return [pixel.x, pixel.y]
          })
        }
      }
      this.resolution = calibration.resolution
      this.originX = calibration.originX
      this.originY = calibration.originY
      this.originTheta = calibration.originTheta
      this.calibrationDefined = true
      this.mapPreviewPending = true
      this.rangeCheckRequired = true
      this.calibrationDialogVisible = false
      this.replacementImage = null

      this.refreshStationFeatures()
      this.refreshAreaFeatures()
      if (this.selected) this.selectItem(this.selected.kind, this.selected.id)
      this.resetPathPlan()
      this.refreshCostmapLayer()
      this.markDirty()
      if (this.outOfRangeItems.length) {
        this.selectSideTab('map')
        this.notify(`有 ${this.outOfRangeItems.length} 個站點或區域超出底圖範圍，請處理後再儲存。`, 'warning')
      } else {
        this.notify('已套用到畫面，確認位置後請按「儲存」。', 'ok')
      }
    },
    /** 底圖座標改變後，既有起點、停靠點與規劃結果的像素都不再適用。 */
    resetPathPlan() {
      clearTimeout(this.planTimer)
      this.planSequence++
      this.planning = false
      this.planningLeg = 0
      this.pathStart = null
      this.pathStops = []
      this.pathResult = null
      this.renderPathOverlay()
    },
    selectOutOfRangeItem(item) {
      this.listTab = item.kind
      this.selectItem(item.kind, item.id)
    },
    async saveAll() {
      if (!this.mapId.trim()) {
        this.openSettings('map')
        this.notify('請先填寫地圖編號。', 'error')
        return
      }
      const peerError = this.validateStationRules(this.stations.map(this.normalizeStation))
      if (peerError) {
        this.notify(`無法儲存：${peerError}`, 'error')
        return
      }
      if (this.outOfRangeItems.length) {
        this.selectSideTab('map')
        this.notify(`無法儲存：有 ${this.outOfRangeItems.length} 個站點或區域超出底圖範圍，請調整或刪除。`, 'error')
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
          station_info: this.stations.map(this.serializeStation)
        }
        const result = await MrmpMapAPI.Save(payloadMap, imageBase64)
        if (!result?.ok) {
          this.notify(result?.description || result?.message || '儲存失敗', 'error')
          return
        }
        this.updateTime = result.map?.update_time || payloadMap.update_time
        this.pendingLocalFile = null
        this.dirty = false
        this.mapPreviewPending = false
        this.rangeCheckRequired = false
        if (result.backup_path) {
          ElMessage.success({ message: `圖資已儲存；原圖資已備份至 ${result.backup_path}`, duration: 10000, showClose: true })
        } else {
          this.notify(result.description || '已儲存。', 'ok')
        }
        this.refreshCostmapLayer()
        await this.loadPathSettings()
        this.renderVehicleOverlay()
        if (this.mode === 'path' && !this.pathStart) await this.useVehicleAsStart({ silent: true })
        this.schedulePlan()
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
    async goHome() {
      if (this.dirty) {
        try {
          await ElMessageBox.confirm('圖資有未儲存的變更，確定回到主頁？', '尚未儲存', {
            type: 'warning',
            confirmButtonText: '回到主頁',
            cancelButtonText: '取消'
          })
        } catch {
          return
        }
      }
      await this.$router.push(getV3ReturnPath() ?? '/')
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
    /** 進入路徑工具：起點未設定時預設用車輛目前位置（取不到時改為點地圖）。 */
    async enterPathMode() {
      await this.pollNavigationStatus()
      if (!this.pathStart && !this.navigationActive) await this.useVehicleAsStart({ silent: true })
      else await this.loadPathSettings()
      this.renderPathOverlay()
    },
    pickStartOnMap() {
      if (this.blockedByNavigation()) return
      if (this.mode !== 'path') this.setMode('path')
      this.pickingStart = true
    },
    /** 導航執行中鎖住規劃相關操作，避免畫面路徑與車上執行的路徑不一致。 */
    blockedByNavigation() {
      if (!this.navigationActive) return false
      this.notify('導航執行中，請先停止導航再修改路徑。', 'warning')
      return true
    },
    /** 車上仍是舊底圖或舊校正時不能規劃：後端回傳的像素對不上畫面。 */
    blockedByMapPreview(silent = false) {
      if (!this.mapPreviewPending) return false
      if (!silent) this.notify('底圖或解析度、原點尚未儲存，請先儲存再規劃路徑。', 'warning')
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
          this.renderPathOverlay()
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
      if (!pose) return
      const resolution = this.displayCalibration.resolution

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
      const arrow = this.headingArrow(pose.x, pose.y, pose.thetaDeg, this.headingArrowLength(bodyLengthPx))
      addFeature(new LineString(arrow), 'vehicle-heading')
      addFeature(new Point(arrow[1]), 'vehicle-heading-tip', { headingDeg: pose.thetaDeg })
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
    /** 停在「路徑導航」分頁時定期更新導航前置條件；導航中已由 navPollTimer 輪詢。 */
    startReadinessPolling() {
      if (this.readinessPollTimer) return
      this.readinessPollTimer = setInterval(() => {
        if (!this.navigationActive) this.pollNavigationStatus()
      }, READINESS_POLL_INTERVAL_MS)
    },
    stopReadinessPolling() {
      clearInterval(this.readinessPollTimer)
      this.readinessPollTimer = null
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
      this.pathSafetyMargin = settings.safetyMarginCm
      this.pathUnknownAsObstacle = settings.unknownAsObstacle
      this.pathAllowReverse = settings.allowReverse !== false
      this.pathSettingsLoaded = true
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
    /** 起點設為車輛目前位置；silent 時取不到位置不提示，改讓使用者點地圖設定起點。 */
    async useVehicleAsStart({ silent = false } = {}) {
      if (this.blockedByNavigation() || this.blockedByMapPreview(silent)) return
      this.loadingVehiclePose = true
      try {
        const settings = await this.loadPathSettings()
        const pose = settings?.vehiclePose
        if (!pose) {
          if (!silent) this.notify('取不到車輛位置：需車輛已定位，且圖資已設定原點並儲存。', 'warning')
          if (!this.pathStart) this.pickingStart = true
          return
        }
        this.pickingStart = false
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
      if (this.blockedByNavigation() || this.blockedByMapPreview()) return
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

      if (this.pickingStart || !this.pathStart) {
        this.pickingStart = false
        this.pathStart = endpoint
        this.pathStartHeadingEnabled = endpoint.source === 'STATION'
        this.pathStartHeading = endpoint.theta ?? 0
        this.onStopsChanged(true)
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
    /** 清除停靠點與結果；起點回到車輛目前位置。 */
    clearPath() {
      if (this.blockedByNavigation()) return
      clearTimeout(this.planTimer)
      this.planSequence++
      this.pathStops = []
      this.pathResult = null
      this.planning = false
      this.planningLeg = 0
      if (this.pathStart?.source !== 'VEHICLE') this.pathStart = null
      this.renderPathOverlay()
      this.useVehicleAsStart({ silent: true })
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
    /** 規劃參數已存檔生效：同步安全距離／未知區／倒車，並重新預覽與規劃。 */
    onPlanningOptionsSaved(options) {
      if (!options) return
      this.pathSafetyMargin = options.SafetyMarginCm
      this.pathUnknownAsObstacle = !!options.UnknownAsObstacle
      this.pathAllowReverse = options.AllowReverse !== false
      this.onPlanningParameterChanged()
    },
    onPlanningParameterChanged() {
      this.renderVehicleOverlay()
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
      if (!this.pathStart || !this.pathStops.length || this.navigationActive || this.mapPreviewPending) return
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
      if (!this.showCostmap || !this.hasImage || this.mapPreviewPending) return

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
    /** 朝向線畫到車頭（車長一半）；箭頭以固定螢幕大小另外畫，避免小車在低解析度圖資上線條比車身還長。 */
    headingArrowLength(bodyLengthPx) {
      return bodyLengthPx > 0 ? bodyLengthPx / 2 : 4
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

      const arrowLength = this.headingArrowLength(lengthPx)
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
          const arrow = this.headingArrow(endpoint.x, endpoint.y, heading, arrowLength)
          this.addPathFeature(new LineString(arrow), 'heading', { headingDeg: heading })
          this.addPathFeature(new Point(arrow[1]), 'heading-tip', { headingDeg: heading })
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
    /** 朝向箭頭：OL 的 rotation 以「上方」為 0、順時針為正；地圖朝向以 +X 為 0、逆時針為正。 */
    headingTipStyle(headingDeg, color) {
      return new Style({
        image: new RegularShape({
          points: 3,
          radius: 5,
          rotation: Math.PI / 2 - (Number(headingDeg) * Math.PI) / 180,
          rotateWithView: true,
          fill: new Fill({ color }),
          stroke: new Stroke({ color: '#ffffff', width: 1 })
        })
      })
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
        case 'heading-tip':
          return this.headingTipStyle(feature.get('headingDeg'), '#1f2937')
        case 'vehicle-heading-tip':
          return this.headingTipStyle(feature.get('headingDeg'), feature.get('locatingError') ? '#6b7280' : '#7c3aed')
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
  --line: #d5dde5;
  --line-strong: #c0cad5;
  --ink: #1b2430;
  --muted: #5d6b7a;
  --surface: #eef2f6;
  --panel: #ffffff;
  --accent: #0e7490;
  --accent-soft: #e6f4f7;
  --warn: #b45309;
  --warn-soft: #fff7e6;
  --danger: #dc2626;
  height: 100%;
  display: grid;
  grid-template-rows: auto 1fr;
  background: var(--surface);
  color: var(--ink);
  font-family: 'Segoe UI', 'Microsoft JhengHei', sans-serif;
  text-align: left;
}

.btn-icon {
  margin-right: 6px;
}

.unit {
  color: var(--muted);
  font-size: 12px;
}

.muted-line {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.5;
}

.empty-hint {
  margin: 8px 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.6;
}

.notice {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin: 0 0 10px;
  padding: 8px 10px;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1.5;
  &.warn {
    background: var(--warn-soft);
    color: var(--warn);
    border: 1px solid #f5d9a8;
  }
}

.out-of-range-item {
  display: block;
  padding: 2px 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  text-decoration: underline;
  cursor: pointer;
}

/* ---------- 頂列 ---------- */
.topbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  justify-content: space-between;
  align-items: center;
  padding: 8px 14px;
  background: var(--panel);
  border-bottom: 1px solid var(--line);
}

.topbar-identity {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  h1 {
    margin: 0;
    font-size: 16px;
    font-weight: 650;
    white-space: nowrap;
  }
}

.home-btn {
  height: 30px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  border: 1px solid var(--line);
  border-radius: 4px;
  background: var(--panel);
  color: var(--ink);
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
  &:hover {
    color: var(--accent);
    border-color: var(--accent);
    background: var(--accent-soft);
  }
}

.map-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: min(46vw, 460px);
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 15px;
  background: #f6f8fa;
  color: var(--ink);
  font-size: 13px;
  cursor: pointer;
  &:hover {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
}

.map-chip-name {
  font-weight: 600;
  white-space: nowrap;
}

.map-chip-meta {
  color: var(--muted);
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.chip-warn {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-left: 4px;
  border-radius: 50%;
  background: var(--danger);
  flex: none;
}

.save-state {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  white-space: nowrap;
  &.saved {
    color: #15803d;
  }
  &.unsaved {
    color: var(--warn);
    i {
      font-size: 8px;
    }
  }
}

.topbar-actions {
  display: flex;
  gap: 8px;
  align-items: center;
  .el-button + .el-button {
    margin-left: 0;
  }
}

.file-btn {
  height: 32px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 14px;
  border: 1px solid var(--line-strong);
  border-radius: 4px;
  background: var(--panel);
  color: var(--ink);
  font-size: 14px;
  cursor: pointer;
  input {
    display: none;
  }
  &:hover {
    color: var(--accent);
    border-color: var(--accent);
  }
}

:deep(.danger-item) {
  color: var(--danger);
}

/* ---------- 主區 ---------- */
.editor-main {
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr 360px;
  &.panel-collapsed {
    grid-template-columns: 1fr 28px;
  }
}

.stage-wrap {
  min-height: 0;
  position: relative;
  background: #cfd6de;
  overflow: hidden;

  :deep(.ol-zoom) {
    top: auto;
    left: auto;
    right: 12px;
    bottom: 52px;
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

.empty-icon {
  display: block;
  margin-bottom: 8px;
  font-size: 36px;
  color: var(--accent);
}

.tool-rail {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 4px;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 10px;
  box-shadow: 0 4px 14px rgba(27, 36, 48, 0.12);
}

.tool-btn {
  width: 52px;
  height: 50px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--muted);
  font-size: 11px;
  cursor: pointer;
  i {
    font-size: 18px;
  }
  &:hover {
    background: #f1f5f9;
    color: var(--ink);
  }
  &.active {
    background: var(--accent);
    color: #fff;
  }
}

.teach-btn {
  position: relative;
  margin-top: 9px;
  color: var(--accent);
  &::before {
    content: '';
    position: absolute;
    top: -6px;
    left: 6px;
    right: 6px;
    border-top: 1px solid var(--line);
  }
  &.blocked {
    color: var(--muted);
    opacity: 0.5;
  }
}

.tool-hint {
  position: absolute;
  top: 12px;
  left: 82px;
  z-index: 3;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  max-width: calc(100% - 100px);
  padding: 6px 12px;
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid var(--line);
  border-radius: 8px;
  box-shadow: 0 4px 14px rgba(27, 36, 48, 0.1);
  p {
    margin: 0;
    font-size: 12px;
    color: var(--ink);
  }
}

.tool-options {
  display: flex;
  align-items: center;
  gap: 6px;
  .el-input-number {
    width: 96px;
  }
}

.drag-toggle {
  font-size: 12px;
  cursor: pointer;
}

.tool-select {
  width: 130px;
}

.map-corner {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 6px;
}

.coords {
  display: grid;
  gap: 1px;
  padding: 3px 8px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.9);
  color: var(--muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.coords-slam {
  color: var(--ink);
  font-weight: 600;
}

.corner-btn {
  height: 30px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--panel);
  color: var(--ink);
  font-size: 12px;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(27, 36, 48, 0.1);
  &:hover {
    color: var(--accent);
    border-color: var(--accent);
  }
}

.layer-menu {
  display: grid;
  gap: 8px;
  text-align: left;
}

.layer-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  cursor: pointer;
}

.legend-block {
  display: grid;
  gap: 4px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--muted);
}

.swatch {
  width: 14px;
  height: 10px;
  border-radius: 2px;
  border: 1px solid rgba(0, 0, 0, 0.15);
  flex: none;
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex: none;
}

/* ---------- 右側面板 ---------- */
.side-panel {
  position: relative;
  min-height: 0;
  display: flex;
  background: var(--panel);
  border-left: 1px solid var(--line);
}

.panel-toggle {
  position: absolute;
  top: 50%;
  left: -14px;
  z-index: 5;
  width: 14px;
  height: 48px;
  padding: 0;
  border: 1px solid var(--line);
  border-right: 0;
  border-radius: 6px 0 0 6px;
  background: var(--panel);
  color: var(--muted);
  font-size: 10px;
  cursor: pointer;
  transform: translateY(-50%);
  &:hover {
    color: var(--accent);
  }
}

.side-panel.collapsed .panel-toggle {
  left: 0;
  width: 28px;
  border-radius: 0;
  border: 0;
}

.panel-inner {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.side-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-bottom: 1px solid var(--line);
  flex: none;
}

.side-tab {
  position: relative;
  height: 42px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--muted);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  &:hover {
    color: var(--ink);
  }
  &.active {
    color: var(--accent);
    border-bottom-color: var(--accent);
  }
}

.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #16a34a;
  box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.2);
}

.panel-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 14px;
}

.list-switch {
  display: flex;
  margin-bottom: 10px;
  :deep(.el-radio-button) {
    flex: 1;
  }
  :deep(.el-radio-button__inner) {
    width: 100%;
  }
}

.list-search {
  margin-bottom: 8px;
}

.inspector {
  margin-bottom: 12px;
  padding: 10px 12px;
  border: 1px solid var(--accent);
  border-radius: 8px;
  background: var(--accent-soft);
}

.inspector-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  strong {
    font-size: 13px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .el-button + .el-button {
    margin-left: 0;
  }
}

.form-grid {
  display: grid;
  grid-template-columns: 64px 1fr;
  gap: 6px 8px;
  align-items: center;
  label {
    font-size: 12px;
    color: var(--muted);
  }
  :deep(.el-input-number),
  :deep(.el-select) {
    width: 100%;
  }
  &.wide {
    grid-template-columns: 150px 1fr;
  }
}

.switch-row {
  display: flex;
  align-items: center;
  gap: 8px;
  small {
    color: var(--muted);
  }
}
.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.slam-hint {
  grid-column: 1 / -1;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.45;
}

.item-list {
  display: grid;
  gap: 2px;
}

.item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 7px 8px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--ink);
  text-align: left;
  cursor: pointer;
  &:hover {
    background: #f4f7fa;
  }
  &.selected {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
}

.item-main {
  display: grid;
  min-width: 0;
  strong {
    font-size: 13px;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  small {
    color: var(--muted);
    font-size: 11px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

/* ---------- 路徑導航 ---------- */
.step {
  padding: 4px 0 14px;
  & + .step {
    padding-top: 12px;
    border-top: 1px solid var(--line);
  }
}

.step-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.step-no {
  width: 20px;
  height: 20px;
  display: inline-grid;
  place-items: center;
  border-radius: 50%;
  background: var(--ink);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  flex: none;
}

.step-title {
  flex: 1;
  font-size: 14px;
  font-weight: 650;
}

.footprint-chip {
  max-width: 170px;
  padding: 2px 8px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #f6f8fa;
  color: var(--muted);
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  &:hover {
    color: var(--accent);
    border-color: var(--accent);
  }
}

.route-point {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 6px 4px 6px 0;
  &:not(:last-of-type)::after {
    content: '';
    position: absolute;
    left: 10px;
    top: 30px;
    bottom: -6px;
    border-left: 2px dotted var(--line-strong);
  }
  &.failed .point-title {
    color: var(--danger);
  }
  &.picking {
    border-radius: 6px;
    background: var(--warn-soft);
  }
}

.point-badge {
  width: 22px;
  height: 22px;
  display: inline-grid;
  place-items: center;
  border-radius: 50%;
  color: #fff;
  font-size: 11px;
  font-style: normal;
  font-weight: 700;
  flex: none;
  &.start {
    background: #16a34a;
  }
  &.via {
    background: #2563eb;
  }
  &.goal {
    background: var(--danger);
  }
}

.point-main {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 2px;
  small {
    color: var(--muted);
    font-size: 11px;
    &.warn {
      color: var(--warn);
    }
  }
}

.point-title {
  font-size: 13px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.point-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 6px 32px;
  .el-input-number {
    width: 100px;
  }
  &.inline {
    margin: 0;
    min-height: 24px;
  }
}

.point-actions {
  display: inline-flex;
  flex: none;
  .el-button {
    padding: 4px;
  }
  .el-button + .el-button {
    margin-left: 0;
  }
}

.inline-switch {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  font-size: 12px;
  cursor: pointer;
}

.result-line {
  padding: 10px 12px;
  border-radius: 8px;
  background: #f6f8fa;
  color: var(--muted);
  font-size: 13px;
  &.busy {
    color: var(--accent);
  }
}

.spin {
  display: inline-block;
  margin-right: 4px;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.result-summary {
  border-radius: 8px;
  &.ok {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    padding: 10px 4px;
    background: #ecfdf3;
    border: 1px solid #bbf7d0;
  }
  &.fail {
    display: flex;
    gap: 10px;
    padding: 10px 12px;
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #991b1b;
    > i {
      font-size: 18px;
    }
    strong {
      font-size: 13px;
    }
    p {
      margin: 2px 0;
      font-size: 12px;
      line-height: 1.5;
    }
    small {
      color: var(--muted);
      font-size: 11px;
    }
  }
}

.metric {
  display: grid;
  justify-items: center;
  b {
    font-size: 17px;
    font-variant-numeric: tabular-nums;
  }
  span {
    color: var(--muted);
    font-size: 11px;
  }
  & + .metric {
    border-left: 1px solid #d1fadf;
  }
}

.result-warnings {
  margin: 8px 0 0;
  padding-left: 18px;
  color: var(--warn);
  font-size: 12px;
  line-height: 1.5;
}

.legend-dash {
  display: inline-block;
  width: 18px;
  margin-right: 6px;
  vertical-align: middle;
  border-top: 3px dashed #ea580c;
}

.result-detail {
  margin-top: 8px;
  border-top: 0;
  :deep(.el-collapse-item__header) {
    height: 32px;
    font-size: 12px;
    color: var(--muted);
  }
  :deep(.el-collapse-item__content) {
    padding-bottom: 8px;
  }
}

.detail-list {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 12px;
  margin: 0 0 8px;
  font-size: 12px;
  dt {
    color: var(--muted);
  }
  dd {
    margin: 0;
  }
}

.waypoint-table-wrap {
  max-height: 220px;
  margin-bottom: 8px;
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: 6px;
}

.waypoint-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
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
  .stop-point td {
    background: #eff6ff;
  }
  .reverse-cell {
    color: #ea580c;
  }
}

.stop-badge {
  margin-left: 4px;
  padding: 0 4px;
  border-radius: 3px;
  background: #2563eb;
  color: #fff;
  font-size: 10px;
}

.nav-message {
  margin: 0 0 6px;
  font-size: 13px;
}

.nav-legs {
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 4px;
  li {
    display: flex;
    justify-content: space-between;
    padding: 4px 8px;
    border-radius: 4px;
    background: #f6f8fa;
    font-size: 12px;
    small {
      color: var(--muted);
    }
  }
  .leg-running {
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }
  .leg-succeeded small {
    color: #15803d;
  }
  .leg-failed {
    background: #fef2f2;
    color: var(--danger);
  }
}

.action-bar {
  flex: none;
  padding: 10px 14px 12px;
  border-top: 1px solid var(--line);
  background: var(--panel);
  box-shadow: 0 -4px 12px rgba(27, 36, 48, 0.05);
}

.action-note {
  margin: 0 0 8px;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.5;
}

.action-row {
  display: flex;
  gap: 8px;
  .el-button + .el-button {
    margin-left: 0;
  }
}

.action-main {
  flex: 1;
  width: 100%;
}

/* ---------- 設定抽屜 ---------- */
.settings-tabs {
  :deep(.el-tabs__header) {
    margin-bottom: 12px;
  }
}

.tab-label {
  display: inline-flex;
  align-items: center;
}

.drawer-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
  .muted-line {
    flex: 1 1 100%;
  }
  .el-button + .el-button {
    margin-left: 0;
  }
}

.vehicle-settings {
  text-align: left;
}

.vehicle-source {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--muted);
}

@media (max-width: 1100px) {
  .editor-main {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(48vh, 1fr) auto;
    &.panel-collapsed {
      grid-template-columns: 1fr;
    }
  }
  .side-panel {
    border-left: 0;
    border-top: 1px solid var(--line);
    max-height: 46vh;
    flex-direction: column;
  }
  .side-panel.collapsed {
    max-height: 28px;
  }
  .panel-toggle,
  .side-panel.collapsed .panel-toggle {
    position: static;
    width: 100%;
    height: 28px;
    border: 0;
    border-bottom: 1px solid var(--line);
    border-radius: 0;
    transform: none;
  }
  .map-chip-meta {
    display: none;
  }
}
</style>

<style lang="scss">
/* 設定抽屜不遮罩：讓地圖在抽屜開啟時仍可操作 */
.mrmp-settings-overlay {
  pointer-events: none;
  .el-drawer {
    pointer-events: auto;
  }
}
</style>
