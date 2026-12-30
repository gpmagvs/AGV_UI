import { AGVStatusStore, DIOStore, RDTestDataStore, UIStore, SystemSettingsStore, SystemMsgStore, SaftyPLCStore, NotificationStore, RobotStore } from "./store";
import { ROS_STORE } from "./store/ros_store";
import param from "./gpm_param";
import MapAPI from './api/MapAPI'
import bus from "./event-bus";
import * as signalR from "@microsoft/signalr";
// ElLoading.service({
//     lock: true,
//     text: 'Loading',
//     background: 'rgba(0, 0, 0, 0.7)',
// })
var HubConnection = null;

/** 單次連線最多等待時間。瀏覽器與 SignalR 預設會等一分鐘以上，網路不穩時會一直停在「連線中」 */
var CONNECT_TIMEOUT = 5000;
/** 首次連線或重建連線失敗後，隔多久再試 */
var START_RETRY_DELAY = 3000;
var startTimer = null;

/** 逾時未連上就放棄，讓 SignalR 進行下一次重試 */
class TimeoutWebSocket extends WebSocket {
    constructor(url, protocols) {
        super(url, protocols);
        const timer = setTimeout(() => this.close(), CONNECT_TIMEOUT);
        this.addEventListener('open', () => clearTimeout(timer));
        this.addEventListener('close', () => clearTimeout(timer));
    }
}

/** 連線狀態（connecting / connected / disconnected）；頁面隱藏時也要發，否則回到頁面會停在舊狀態 */
function emitHubState(state) {
    bus.emit('hub-state', state);
}

function scheduleStart(delay) {
    clearTimeout(startTimer);
    startTimer = setTimeout(StartHubConnection, delay);
}

// 记录上次页面隐藏日志的时间戳
var lastHiddenLogTime = 0;
var HIDDEN_LOG_INTERVAL = 3000;

// 页面隐藏状态管理
var pageHiddenStartTime = null; // 頁面隱藏開始時間
var hiddenCheckTimer = null; // 檢查隱藏時間的定時器
var HIDDEN_DISCONNECT_DELAY = 10000; // 10秒
var isDisconnectedByHidden = false; // 標記是否因隱藏而斷開連接

// 檢測頁面是否處於隱藏狀態
function isPageHidden() {
    if (typeof document === 'undefined') {
        return false; // 在非瀏覽器環境中，假設頁面可見
    }
    return document.hidden || document.visibilityState === 'hidden';
}

// 記錄頁面隱藏狀態的日誌（間隔需大於3秒）
function logPageHiddenIfNeeded() {
    if (isPageHidden()) {
        var now = Date.now();
        if (now - lastHiddenLogTime > HIDDEN_LOG_INTERVAL) {
            console.log('[AGVDataFetchWorker] 頁面處於隱藏狀態，已跳過數據存儲和事件發送');
            lastHiddenLogTime = now;
        }
    }
}

// 銷毀連接
function destroyConnection() {
    if (HubConnection) {
        try {
            isDisconnectedByHidden = true;
            HubConnection.stop().then(() => {
                console.log('[AGVDataFetchWorker] 因頁面隱藏超過10秒，已斷開連接');
                HubConnection = null;
            }).catch(err => {
                console.error('[AGVDataFetchWorker] 斷開連接時出錯:', err);
                HubConnection = null;
            });
        } catch (error) {
            console.error('[AGVDataFetchWorker] 銷毀連接時出錯:', error);
            HubConnection = null;
        }
    }
}

// 處理頁面可見性變化
function handleVisibilityChange() {
    if (isPageHidden()) {
        // 頁面隱藏
        pageHiddenStartTime = Date.now();
        console.log('[AGVDataFetchWorker] 頁面已隱藏，將在10秒後斷開連接');

        // 清除之前的定时器
        if (hiddenCheckTimer) {
            clearTimeout(hiddenCheckTimer);
        }

        // 設置定時器，10秒後斷開連接
        hiddenCheckTimer = setTimeout(() => {
            if (isPageHidden() && HubConnection) {
                destroyConnection();
            }
        }, HIDDEN_DISCONNECT_DELAY);
    } else {
        // 頁面顯示
        if (pageHiddenStartTime !== null) {
            var hiddenDuration = Date.now() - pageHiddenStartTime;
            console.log(`[AGVDataFetchWorker] 頁面已重新顯示（隱藏時長: ${Math.round(hiddenDuration / 1000)}秒）`);
            pageHiddenStartTime = null;
        }

        // 清除定時器
        if (hiddenCheckTimer) {
            clearTimeout(hiddenCheckTimer);
            hiddenCheckTimer = null;
        }

        // 如果連接因隱藏而斷開，重新建立連接
        if (isDisconnectedByHidden && !HubConnection) {
            console.log('[AGVDataFetchWorker] 重新建立連接...');
            isDisconnectedByHidden = false;
            emitHubState('connecting');
            StartHubConnection();
        }
    }
}

// 封裝的 bus.emit 方法，頁面隱藏時不執行
function safeEmit(event, ...args) {
    if (!isPageHidden()) {
        bus.emit(event, ...args);
    } else {
        logPageHiddenIfNeeded();
    }
}

function generateRandomUserID(length) {
    var result = '';
    var characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    var charactersLength = characters.length;
    for (var i = 0; i < length; i++) {
        result += characters.charAt(Math.floor(Math.random() * charactersLength));
    }
    return result;
}
var user_id = generateRandomUserID(8);

function StoreData(data) {
    // 頁面隱藏時不執行數據存儲
    if (isPageHidden()) {
        logPageHiddenIfNeeded();
        return;
    }
    try {
        var ConnectionData = data.ConnectionStatesVM;
        var VMSData = data.VMSStatesVM;
        var testData = data.RDTestData;

        if (VMSData)
            AGVStatusStore.commit('updateStatus', VMSData)
        if (ConnectionData)
            UIStore.commit("StoreConnectionState", ConnectionData);
        if (testData)
            RDTestDataStore.commit('SetData', testData)
    } catch (error) {

    }

}
function StoreDIOData(DIOTableData) {
    // 頁面隱藏時不執行數據存儲
    if (isPageHidden()) {
        logPageHiddenIfNeeded();
        return;
    }
    try {
        DIOStore.commit('updateStatus', DIOTableData);
    } catch (error) {
        console.error(error);
    }
}
function StartHubConnection() {
    clearTimeout(startTimer);
    HubConnection = new signalR.HubConnectionBuilder()
        // 直接用 WebSocket：少一次 negotiate 往返，也不會在失敗時改試較慢的傳輸方式
        .withUrl(`${param.backend_host}/FrontendHub`, {
            transport: signalR.HttpTransportType.WebSockets,
            skipNegotiation: true,
            WebSocket: TimeoutWebSocket
        })
        .withAutomaticReconnect([0, 1000, 2000, 3000])
        .build();
    HubConnection.on('ReceiveData', (user, data) => {
        StoreData(data);
        var postData = {
            type: 'data',
            payload: data
        }
        channel.postMessage(postData)
    })

    HubConnection.on('DIOStatus', (DIOTableData) => {
        StoreDIOData(DIOTableData);
    })
    HubConnection.on('SaftyPLCStatus', (data) => {
        try {
            SaftyPLCStore.commit('updateStatus', data);
        } catch (error) {
            console.error(error);
        }
    })
    HubConnection.on('RobotStatus', (data) => {
        try {
            RobotStore.commit('updateStatus', data);
        } catch (error) {
            console.error(error);
        }
    })
    HubConnection.on('ModuleInformation', moduleInformation => {
        ROS_STORE.commit('update_module_info', moduleInformation)
    })
    HubConnection.on('ReceiveCurrentMotorValue', (motorValue) => {
        // 頁面隱藏時不寫入，避免背景高頻推播造成多餘渲染
        if (isPageHidden()) {
            logPageHiddenIfNeeded();
            return;
        }
        try {
            ROS_STORE.commit('update_current_motor_value', motorValue)
        } catch (error) {
            console.error(error);
        }
    })
    HubConnection.on('VehicleError', message => {
        safeEmit('VehicleError', message)
    })
    HubConnection.on('DiskUsageError', message => {
        safeEmit('DiskUsageError', message)
    })
    HubConnection.on('AGV-Notify-Message', (obj) => {
        safeEmit('AGV-Notify-Message-Recieved', obj)
    })
    HubConnection.on('close-notify-dialog', (code) => {
        safeEmit('close-notify-dialog', code)

    })
    HubConnection.on('BackendExceptionMessage', (obj = { message: '', stacktrace: '' }) => {
        safeEmit('BackendExceptionMessage', obj)
    })
    HubConnection.on('DebugMessage', (message) => {
        safeEmit('DebugMessage', message)
    })
    HubConnection.on('ManualCheckCargoStatus', (obj) => {
        safeEmit('ManualCheckCargoStatus', obj)
    })
    HubConnection.on('ParameterChanged', (param) => {
        SystemSettingsStore.commit('setSettings', param)
        safeEmit('ParameterChanged', param)
    })
    HubConnection.on('ReChargeCircuitChanged', (isOpened) => {
        safeEmit('ReChargeCircuitChanged', isOpened)
    })
    HubConnection.on('CargoStatus', obj => {
        safeEmit('CargoStatusChanged', obj)
    })
    HubConnection.on('DiskStatus', obj => {
        SystemMsgStore.dispatch('UpdateDiskStatus', obj)
    })
    //CheckCargoStatus
    HubConnection.on('CheckCargoStatus', tag => {
        safeEmit('CheckCargoStatusWhenUnloadFail', tag);
    })

    HubConnection.on('CurrentRobotSpeedCommand', cmdStr => {
        AGVStatusStore.commit('setCurrentRobotSpeedCommand', cmdStr)
    })

    HubConnection.onreconnecting(() => {
        console.warn('reconnecting');
        safeEmit('hub-reconnecting');
        emitHubState('connecting');
    })

    HubConnection.on('maintain-mode-status', data => {
        AGVStatusStore.commit('setMaintainModeStatus', data)
    })

    // 提示訊息：直接寫入 store（不受頁面隱藏影響），以 MsgID 去重
    HubConnection.on('NotificationAdded', (item) => {
        try {
            NotificationStore.commit('upsert', item);
        } catch (error) {
            console.error(error);
        }
    })
    HubConnection.on('NotificationStateChanged', (evt) => {
        try {
            NotificationStore.commit('applyStateChanged', evt);
        } catch (error) {
            console.error(error);
        }
    })
    // 舊版後端相容（只有字串推播）；新版後端時 store 會忽略
    HubConnection.on('Notification', message => {
        try {
            NotificationStore.commit('legacyMessage', message);
        } catch (error) {
            console.error(error);
        }
    })

    HubConnection.onreconnected(() => {
        emitHubState('connected');
        NotificationStore.dispatch('fetch');
    })

    HubConnection.onclose(() => {
        console.log('SignalR  Disconnect');
        safeEmit('ws_disconnect', undefined);
        emitHubState('disconnected');
        // 如果不是因隱藏而斷開，則自動重連
        if (!isDisconnectedByHidden) {
            scheduleStart(1000);
        }
    })
    try {
        HubConnection.start()
            .then(() => {
                console.info('SignalR Connected!');
                isDisconnectedByHidden = false; // 重置標誌
                NotificationStore.dispatch('fetch'); // 補拉提示訊息（重新整理 / 重連後仍可顯示）
                safeEmit('hub-connected');
                emitHubState('connected');
            })
            .catch(er => {
                console.log('SignalR Connection Error');
                // 連線失敗不會觸發 onclose，要在這裡回報
                emitHubState('disconnected');
                scheduleStart(START_RETRY_DELAY);
            });
    } catch {
    }
}

export async function Start() {
    StartHubConnection();
    ensureMapDataLoaded();

    // 監聽頁面可見性變化
    if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', handleVisibilityChange);
    }
}

async function ensureMapDataLoaded() {
    const maxRetry = 15;
    const retryIntervalMs = 2000;

    for (let attempt = 1; attempt <= maxRetry; attempt++) {
        try {
            const map = await MapAPI.GetMapFromServer();
            if (map && map.Points != undefined) {
                console.info(`[AGVDataFetchWorker] 圖資載入成功 (attempt ${attempt})`);
                return map;
            }
        } catch (error) {
            console.warn(`[AGVDataFetchWorker] 圖資載入失敗 (attempt ${attempt}/${maxRetry})`, error);
        }

        if (attempt < maxRetry) {
            await new Promise((resolve) => setTimeout(resolve, retryIntervalMs));
        }
    }

    console.error('[AGVDataFetchWorker] 圖資載入重試耗盡，後端可能尚未就緒');
    return undefined;
}


