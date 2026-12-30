import { createStore } from 'vuex'
import { Login } from '@/api/UserAPI';
import UserInfo from '@/ViewModels/UserInfo.js'
import VMSData from '@/ViewModels/VMSData';
import clsSensorStatus from '@/ViewModels/clsSensorStatus';
import { ClearAlarm, GetWorkstationsData, WorkStationModbusIOTest, MapAPI, DIO } from '@/api/VMSAPI.js'
import bus from '@/event-bus';
import { ROS_STORE } from './ros_store';
import SystemSettings from '@/ViewModels/SystemSettings'
import { SystemAPI } from '@/api/VMSAPI';
import _ from 'lodash'
import { NotificationAPI, IsNotificationListResponse } from '@/api/NotificationAPI'
import {
  MAIN_TAB,
  OPERATOR_TAB,
  MAIN_TAB_STORAGE_KEY,
  OPERATOR_TAB_STORAGE_KEY,
  loadStoredTabId,
  saveStoredTabId,
  clearLegacyTabStorage
} from '@/constants/tabPages'

clearLegacyTabStorage()

export const store = createStore({
  state: {
  },
  getters: {
  },
  mutations: {
  },
  actions: {
  },
  modules: {
  }
})
export const CamStore = createStore({
  state: {
    h264Data: undefined
  },
  getters: {
  },
  mutations: {
    setH264(state, data) {
      state.h264Data = data;
    }
  },
  actions: {
  },
  modules: {
  }
})
export const UIStore = createStore({
  state: {
    UI_Version: "01.25.0",
    PreviousControllRoute: 'move',
    mainTabId: loadStoredTabId(MAIN_TAB_STORAGE_KEY, MAIN_TAB.STATUS),
    operatorTabId: loadStoredTabId(OPERATOR_TAB_STORAGE_KEY, OPERATOR_TAB.MOVE_CONTROL),
    ConnectionStateData: {
      RosbridgeServer: 2,
      WAGO: 2,
      VMS: 2,
    },
    SwalShowing: {
      id: undefined,
      instance: undefined
    }
  },
  getters: {
    CurrentUIVersion: state => {
      return state.UI_Version;
    },
    PreviousControllRoute: state => {
      return state.PreviousControllRoute;
    },
    mainTabId: state => state.mainTabId,
    operatorTabId: state => state.operatorTabId,
    ConnectionState: state => state.ConnectionStateData
  },
  mutations: {
    SetPreviousControllerRoute(state, route) {
      state.PreviousControllRoute = route;
    },
    SetMainTabId(state, tabId) {
      if (!tabId) return
      state.mainTabId = tabId
      saveStoredTabId(MAIN_TAB_STORAGE_KEY, tabId)
    },
    SetOperatorTabId(state, tabId) {
      if (!tabId) return
      state.operatorTabId = tabId
      saveStoredTabId(OPERATOR_TAB_STORAGE_KEY, tabId)
    },
    StoreConnectionState(state, payload) {
      state.ConnectionStateData = payload;
    },
    SetSwalShowing(state, swal = {}) {
      state.SwalShowing = swal;
    },
    ClearSwalShowing(state) {
      state.SwalShowing = undefined;
    }
  },
  actions: {
    async GetConnectionState({ commit }) {
      var ret = await SystemAPI.GetConnectionState();
      commit('StoreConnectionState', ret);
    },
    /**
     * 以語意化 page id 導航主分頁／操作子分頁。
     * @param {{ main?: string, operator?: string }} payload
     */
    navigateTabPage({ commit }, payload = {}) {
      const { main, operator } = payload
      if (main) {
        commit('SetMainTabId', main)
      }
      if (operator) {
        commit('SetOperatorTabId', operator)
      }
    }
  }
})

export const RDTestDataStore = createStore({
  state: {
    TestData: {
      move_test: {
        duration: 0,
        state: 0
      }
    }
  },
  getters: {
    testData: state => {
      return state.TestData;
    }
  },
  mutations: {
    SetData(state, data) {
      state.TestData = data;
    }
  },
  actions: {

  }
})

/**系統訊息STORE */
export const SystemMsgStore = createStore({
  state: {
    SysMessages: {
      ReportIndex: -1,
      Messages: []
    },
    DiskStatus: {
      Name: "",
      DriverType: "",
      TotalSizeOfDriver: 0,
      TotalAvailableSpace: 0,
      Used: 0
    }
  },
  getters: {
    SysMessages: state => {
      return state.SysMessages.Messages;
    },
    ReportIndex: state => {
      return state.SysMessages.ReportIndex
    },
    LastReportIndex: state => {
      var index = localStorage.getItem('sys_msg_report_index');
      if (index)
        return parseInt(index)
      else
        return -1;
    }
  },
  mutations: {
    updateStatus(state, data) {
      if (state.SysMessages.ReportIndex != data.ReportIndex) {
        localStorage.setItem('sys_msg_report_index', data.ReportIndex + '')
      }
      state.SysMessages = data
    },
    updateDiskStatus(state, data) {
      state.DiskStatus = data
    }
  },
  actions: {
    Update({ commit }, data) {
      commit('updateStatus', data)
    },
    UpdateDiskStatus({ commit }, data) {
      commit('updateDiskStatus', data)
    }
  }
})

/**AGV狀態STORE */
export const AGVStatusStore = createStore({
  state: {
    AGVStatus: new VMSData(),
    SensorStatus: {
      LaserFront: new clsSensorStatus('前方雷射', 0, 155),
      LaserBack: new clsSensorStatus('後方雷射', 0, -155, 'bottom'),
      LaserRight: new clsSensorStatus('右方雷射', 80, -125, 'right-bottom'),
      LaserLeft: new clsSensorStatus('左方雷射', -80, -125, 'left-bottom'),
      Bumper: new clsSensorStatus('Bumper', 70, 155, 'right-top'),
      Bumper_back: new clsSensorStatus('Bumper', 70, -155, 'right-bottom'),
      RightWheel: new clsSensorStatus('右輪馬達', 40, 30, 'right'),
      LeftWheel: new clsSensorStatus('左輪馬達', -35, 30, 'left'),
      VerticalWheel: new clsSensorStatus('垂直軸馬達', -35, -85, 'left'),
      Battery: new clsSensorStatus('電池', 15, -85, 'right', 30),
      ForkFrontendObstacle: new clsSensorStatus('牙叉障礙物', -40, 120, 'left-bottom'),
      // VerticalBelt: new clsSensorStatus('垂直軸馬達皮帶', 30, -85, 'right-top'),
      // ForkArmPosition: new clsSensorStatus('牙叉伸縮位置', 40, 120, 'right-bottom'),
      // SickLidar: new clsSensorStatus('Sick'),
    },
    maintainStatus: {
      IsMaintainMode: false,
      TagSet: -1,
      Coordination: {
        X: 0,
        Y: 0,
        Theta: 0
      }
    },
    CurrentRobotSpeedCommand: 'Stop'
  },
  getters: {
    AGVStatus: state => {
      return state.AGVStatus;
    },
    OrderInfo: state => {
      return state.AGVStatus.OrderInfo;
    },
    AMCAGVSensorState: state => {
      return state.AGVStatus.AMCAGVSensorState
    },
    IsOnline: state => {
      return state.AGVStatus.OnlineMode == 1;
    },
    IsAuto: state => {
      return state.AGVStatus.AutoMode == 1;
    },
    IsAGVInitializing: state => {
      return state.AGVStatus.SubState == 'Initializing'
    },
    InitializingStatusText: state => {
      return state.AGVStatus.InitializingStatusText;
    },
    AGVName: state => {
      return state.AGVStatus.CarName;
    },
    AlarmCodes: state => {
      return state.AGVStatus.AlarmCodes.filter(alarm => alarm.Code != 0);
    },
    AlarmGroup: state => {
      return state.AGVStatus.AlarmsGroup;
    },
    /**是否為巡檢AGV */
    IsInspectionAGV: state => {
      return state.AGVStatus.Agv_Type == 2;
    },
    /**是否為通用底車 */
    IsUniversalAGV: state => {
      return state.AGVStatus.Agv_Type == 2330;
    },
    IsSupportShiftMove: state => {
      const _supportShiftAgvType = [2, 2330];
      return _supportShiftAgvType.includes(state.AGVStatus.Agv_Type);
    },
    /**是否為Fork AGV */
    IsForkAGV: state => {
      return state.AGVStatus.Agv_Type == 0;
    },
    /**是否可伸縮牙叉 */
    IsForkExtenable: state => state.AGVStatus.IsForkExtenable,
    CurrentPose: state => {
      return state.AGVStatus.Pose;
    },
    CurrentAngle: state => {
      return state.AGVStatus.Angle;
    },
    BatteryStatus: (state, getters) => {
      return state.AGVStatus.BatteryStatus
    },
    Battery1Status: (state, getters) => {
      try {
        return getters.BatteryStatus.filter(bat => bat.BatteryID == 1)[0]
      } catch (error) {
        return undefined
      }
    },
    Battery2Status: (state, getters) => {
      try {
        return getters.BatteryStatus.filter(bat => bat.BatteryID == 2)[0]
      } catch (error) {
        return undefined
      }
    },
    Bat1Lockable: (state, getters) => {
      if (!getters.Battery1Status)
        return true;
      var bat_lock_sensor_info = getters.Battery1Status.SensorInfo;
      return bat_lock_sensor_info.IsUnlockSensorON || (!bat_lock_sensor_info.IsUnlockSensorON && !bat_lock_sensor_info.IsLockSensorON);

    },
    Bat1UnLockable: (state, getters) => {
      if (!getters.Battery1Status)
        return true;
      var bat_lock_sensor_info = getters.Battery1Status.SensorInfo;
      return bat_lock_sensor_info.IsLockSensorON || (!bat_lock_sensor_info.IsUnlockSensorON && !bat_lock_sensor_info.IsLockSensorON);

    },
    Bat2Lockable: (state, getters) => {
      if (!getters.Battery2Status)
        return true;
      var bat_lock_sensor_info = getters.Battery2Status.SensorInfo;
      return bat_lock_sensor_info.IsUnlockSensorON || (!bat_lock_sensor_info.IsUnlockSensorON && !bat_lock_sensor_info.IsLockSensorON);
    },
    Bat2UnLockable: (state, getters) => {
      if (!getters.Battery2Status)
        return true;
      var bat_lock_sensor_info = getters.Battery2Status.SensorInfo;
      return bat_lock_sensor_info.IsLockSensorON || (!bat_lock_sensor_info.IsUnlockSensorON && !bat_lock_sensor_info.IsLockSensorON);
    },
    ForkHeight: state => {
      return state.AGVStatus.ZAxisDriverState.position
    },
    AGV_Sensors_States: state => {
      if (DIOStore.getters.DIOStates.Inputs == undefined) {
        return {}
      }
      var agv_status = state.AGVStatus
      //aim : 整合DIO狀態給出AGV周邊設備狀態
      state.SensorStatus.LaserFront.active = !DIOStore.getters.IsLaserFrontByass;
      state.SensorStatus.LaserFront.status = DIOStore.getters.IsLaserFrontAlarm ? 2 : (DIOStore.getters.IsLaserFrontWarning ? 1 : 0);
      state.SensorStatus.LaserBack.active = !DIOStore.getters.IsLaserBackByass;
      state.SensorStatus.LaserBack.status = DIOStore.getters.IsLaserBackAlarm ? 2 : (DIOStore.getters.IsLaserBackWarning ? 1 : 0);


      state.SensorStatus.LaserRight.active = !DIOStore.getters.IsLaserRightByass;
      state.SensorStatus.LaserRight.status = DIOStore.getters.IsLaserRightAlarm ? 2 : 0;

      state.SensorStatus.LaserLeft.active = !DIOStore.getters.IsLaserLeftByass;
      state.SensorStatus.LaserLeft.status = DIOStore.getters.IsLaserLeftAlarm ? 2 : 0;


      state.SensorStatus.Bumper.status = DIOStore.getters.IsBumperTrigger ? 2 : 0;
      state.SensorStatus.Bumper_back.status = DIOStore.getters.IsBumperTrigger ? 2 : 0;
      //Drivers
      state.SensorStatus.RightWheel.status = DIOStore.getters.IsRightMotorAlarm ? 2 : 0;

      state.SensorStatus.LeftWheel.status = DIOStore.getters.IsLeftMotorAlarm ? 2 : 0;

      state.SensorStatus.VerticalWheel.status = DIOStore.getters.IsVerticalMotorAlarm ? 2 : 0;
      // state.SensorStatus.VerticalBelt.status = DIOStore.getters.IsVerticalBeltAlarm ? 2 : 0;
      state.SensorStatus.ForkFrontendObstacle.status = !DIOStore.getters.IsForkFronendObstacle ? 2 : 0;
      // state.SensorStatus.ForkArmPosition.status = !DIOStore.getters.Fork_ARM_States.IsArmAtHomePose ? 1 : 0;


      var isForkAGV = state.AGVStatus.Agv_Type == 0;

      state.SensorStatus.VerticalWheel.visible = isForkAGV
      state.SensorStatus.ForkFrontendObstacle.visible = isForkAGV
      // state.SensorStatus.VerticalBelt.visible = isForkAGV
      // state.SensorStatus.ForkArmPosition.visible = isForkAGV

      // state.SensorStatus.LaserFront.always_show_info =
      //   state.SensorStatus.LaserBack.always_show_info =
      //   state.SensorStatus.LaserRight.always_show_info =
      //   state.SensorStatus.LaserLeft.always_show_info =


      var Module_Information = ROS_STORE.getters.Module_Information
      if (Module_Information.Wheel_Driver) {
        var Wheel_DriverStates = Module_Information.Wheel_Driver.driversState;
        if (Wheel_DriverStates) {
          var LeftWheelDriver = Wheel_DriverStates[0];
          var RightWheelDriver = Wheel_DriverStates[1];
          var VerticalDriver = Module_Information.Action_Driver;
          var Battery = Module_Information.Battery
          state.SensorStatus.VerticalWheel.module_data = `電壓:${VerticalDriver.voltage / 100.0}V,電流:${VerticalDriver.outCurrent}mA,異常碼:${VerticalDriver.errorCode}`
          state.SensorStatus.RightWheel.module_data = `電壓:${RightWheelDriver.voltage / 100.0}V,電流:${RightWheelDriver.outCurrent}mA,異常碼:${RightWheelDriver.errorCode}`
          state.SensorStatus.LeftWheel.module_data = `電壓:${LeftWheelDriver.voltage / 100.0}V,電流:${LeftWheelDriver.outCurrent}mA,異常碼:${LeftWheelDriver.errorCode}`
          state.SensorStatus.Battery.module_data = `電量:${Battery.batteryLevel}%,放電電流:${Battery.dischargeCurrent}mA,充電電流:${Battery.chargeCurrent}mA,異常碼:${Battery.errorCode}`

        }
      }


      state.SensorStatus.Battery.always_show_info =
        state.SensorStatus.VerticalWheel.always_show_info =
        state.SensorStatus.RightWheel.always_show_info =
        state.SensorStatus.LeftWheel.always_show_info = true

      return state.SensorStatus;
    },
    CurrentTag: state => {
      return state.AGVStatus.BCR_State_MoveBase.tagID
    },
    /**AGV是否在進行EQ(TR_REQ ON) */
    IsHandshaking: (state) => {
      var signals = state.AGVStatus.HandShakeSignals
      if (signals)
        return signals.AGV.AGV_TR_REQ;
      else
        return false;
    },
    Handshake_Signals: state => {
      var signals = state.AGVStatus.HandShakeSignals
      if (signals)
        return state.AGVStatus.HandShakeSignals
      else {
        return {
          AGV: {
            AGV_BUSY: false,
            AGV_COMPT: false,
            AGV_READY: false,
            AGV_TR_REQ: false,
            AGV_VALID: false,
          },
          EQ: {
            EQ_BUSY: false,
            EQ_L_REQ: false,
            EQ_READY: false,
            EQ_U_REQ: false,
            EQ_GO: false,
          }
        }
      }
    },
    CurrentLaserMode: state => {
      return state.AGVStatus.Current_LASER_MODE
    },
    HSTimers: state => {
      return state.AGVStatus.HandShakeTimers
    },
    SysLoading: state => {
      return state.AGVStatus.SysLoading
    },
    BatteryCount: state => {
      return state.AGVStatus.BatteryStatus.length;
    },
    MapUseState: state => {
      return {
        AGV_Name: state.AGVStatus.CarName,
        Current_Tag: state.AGVStatus.Tag,
        Rotation: state.AGVStatus.Angle,
        State: state.AGVStatus.MainState,
        IsOnline: state.AGVStatus.OnlineMode == 1,
        Coordination: [state.AGVStatus.Pose.position.x, state.AGVStatus.Pose.position.y],
        CargoExist: state.AGVStatus.CargoExist,
        CargoID: state.AGVStatus.CST_Data,
      }
    },
    AGV_Naving_Tags: state => {
      return state.AGVStatus.NavInfo.PathPlan;
    },
    IMUMaxMinRecord: state => {
      return state.AGVStatus.IMUMaxMinValRecord
    }


  },
  mutations: {
    updateStatus(state, data) {
      state.AGVStatus = data
      //將一些數據存在 localstorage, 未來可以從 localstorage 中恢復
      localStorage.setItem('agv_basic_info', JSON.stringify({
        appVersion: data.APPVersion,
        agvType: data.Agv_Type,
        agvName: data.CarName
      }));
    },
    setMaintainModeStatus(state, data) {
      state.maintainStatus = data;
    },
    setCurrentRobotSpeedCommand(state, data) {
      state.CurrentRobotSpeedCommand = data;
    }
  },
  actions: {
    async clear_alarm_with_code({ commit, getters, state }, code) {
      await ClearAlarm(code);
    },
    restoreAgvBasicInfo({ state }) {
      var info = localStorage.getItem('agv_basic_info');
      if (info) {
        const data = JSON.parse(info)
        state.AGVStatus.APPVersion = data.appVersion
        state.AGVStatus.Agv_Type = data.agvType
        state.AGVStatus.CarName = data.agvName
      }
    }
  }
})

/**系統參數STORE */
export const SystemSettingsStore = createStore({
  state: {
    Settings: new SystemSettings(),
    IsSettingsLoaded: false
  },
  getters: {
    Settings: state => {
      return state.Settings
    },
    IsSettingsLoaded: state => {
      return state.IsSettingsLoaded
    },
    IsCstIDReadable: state => {
      return state.Settings.HasTrayCstReader || state.Settings.HasRackCstReader;
    }
  },
  mutations: {
    setSettings(state, settings) {
      // let _settingObj = new SystemSettings();
      // _.merge(_settingObj, settings)
      // state.Settings = _settingObj
      state.Settings = settings;
      state.IsSettingsLoaded = true;
    },
    setIsSettingsLoaded(state, value) {
      state.IsSettingsLoaded = value;
    }
  },
  actions: {
    async downloadSettings({ commit }) {
      commit('setIsSettingsLoaded', false);
      const settings = await SystemAPI.GetSettings();
      if (settings) {
        commit('setSettings', settings);
        commit('setIsSettingsLoaded', true);
      }
    }
  }
})
/**用戶狀態STORE */
const DEFAULT_USER_STATE = {
  UserName: 'OPERATOR',
  Role: 0
}

function loadPersistedUser() {
  try {
    const raw = localStorage.getItem('user')
    if (!raw) {
      return { ...DEFAULT_USER_STATE }
    }
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_USER_STATE }
    }
    if (parsed.UserName == null || parsed.Role == null) {
      return { ...DEFAULT_USER_STATE }
    }
    const role = Number(parsed.Role)
    if (Number.isNaN(role)) {
      return { ...DEFAULT_USER_STATE }
    }
    return {
      UserName: String(parsed.UserName),
      Role: role
    }
  } catch (error) {
    console.warn('[UserStore] 讀取 localStorage 用戶狀態失敗:', error)
    return { ...DEFAULT_USER_STATE }
  }
}

export const UserStore = createStore({
  state: {
    UserState: loadPersistedUser()
  },
  getters: {
    CurrentUserName: state => {
      if (state.UserState.UserName)
        return state.UserState.UserName;
      else
        return 'OPERATOR'
    },
    IsVisitor: state => {
      return state.UserState.Role == 0;
    },
    IsGodUser: state => {
      return state.UserState.Role == 3;
    },
    IsDevUser: state => {
      return state.UserState.Role == 2;
    },
    IsEngUser: state => {
      return state.UserState.Role == 1;
    },
    CurrentUserRole: state => {
      return state.UserState.Role;
    },
    IsUserLogin: state => {
      return state.UserState.Role != null && state.UserState.Role != 0;
    },
    Operationable: (state, getters) => {
      if (getters.IsGodUser)
        return true;
      return (getters.IsUserLogin && !AGVStatusStore.getters.IsAuto && !AGVStatusStore.getters.IsOnline)
    }

  },
  mutations: {
    setUser(state, user_info) {
      const normalizedUser = {
        UserName: user_info?.UserName ?? DEFAULT_USER_STATE.UserName,
        Role: user_info?.Role ?? DEFAULT_USER_STATE.Role
      }
      state.UserState = normalizedUser
      localStorage.setItem('user', JSON.stringify(normalizedUser))
    }
  },
  actions: {
    async Login({ commit }, login_info) {
      var response_data = await Login(login_info)
      if (response_data != undefined) {
        var _UserInfo = new UserInfo(response_data.UserName, response_data.Role);
        commit('setUser', _UserInfo)
      }
      else {
        commit('setUser', DEFAULT_USER_STATE)
      }

      return response_data;
    },
    Logout({ commit }) {
      commit('setUser', { ...DEFAULT_USER_STATE })
    }
  }
})


/**DIO狀態STORE */
export const DIOStore = createStore({
  state: {
    DIOStates: {
      Inputs: [],
      Outputs: []
    }
  },
  getters: {
    DIOStates: state => {
      return state.DIOStates;
    },
    IsResetButtonPressing: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Address === 'X000B'); //Panel_Reset_PB
      return input?.State ?? false;
    },
    IsE84UseEmu: state => {
      if (state.DIOStates.IsE84HsUseEmulator == undefined)
        return false;
      return state.DIOStates.IsE84HsUseEmulator
    },
    E84_AGV: state => {
      if (state.DIOStates.Outputs == undefined) {
        return [0, 0, 0, 0, 0, 0, 0, 0]
      }
      let outputs = [];
      var agv_e84_address = ['Y0020', 'Y0021', 'Y0022', 'Y0023', 'Y0024', 'Y0025', 'Y0026', 'Y0027']
      for (let index = 0; index < agv_e84_address.length; index++) {
        var address = agv_e84_address[index];
        var register_state = state.DIOStates.Outputs.find(reg => reg.Address + '' == address + '')
        outputs.push(register_state.State ? 1 : 0)
      }
      return outputs
    },
    DemoMiniAGVBatteryStatus: state => {

      var bat1_exist_1 = state.DIOStates.Inputs.find(reg => reg.Address + '' == 'X0017').State;
      var bat1_exist_2 = state.DIOStates.Inputs.find(reg => reg.Address + '' == 'X0018').State;

      var bat2_exist_1 = state.DIOStates.Inputs.find(reg => reg.Address + '' == 'X0010').State;
      var bat2_exist_2 = state.DIOStates.Inputs.find(reg => reg.Address + '' == 'X0011').State;

      var bat1Installed = !bat1_exist_1 && bat1_exist_2;
      var bat2Installed = !bat2_exist_1 && bat2_exist_2;

      var bat1Installing = bat1_exist_1 && bat1_exist_2;
      var bat2Installing = bat2_exist_1 && bat2_exist_2;

      var bat1Removed = bat1_exist_1 && !bat1_exist_2;
      var bat2Removed = bat2_exist_1 && !bat2_exist_2;

      var GetState = (isInstalled, isInstalling, IsRemoved) => {
        if (isInstalled)
          return 'installed';
        else if (isInstalling)
          return 'installing';
        else if (IsRemoved)
          return 'removed';
      }
      return {
        battery1: GetState(bat1Installed, bat1Installing, bat1Removed),
        battery2: GetState(bat2Installed, bat2Installing, bat2Removed),
      }

    },
    E84_EQ: state => {

      let outputs = [];
      if (state.DIOStates.IsE84HsUseEmulator) {
        if (state.DIOStates.Outputs == undefined) {
          return [0, 0, 0, 0, 0, 0, 0, 0]
        }
        var eq_e84_address = ['Y0000', 'Y0001', 'Y0002', 'Y0003', 'Y0004', 'Y0005', 'Y0006', 'Y0007']
        for (let index = 0; index < eq_e84_address.length; index++) {
          var address = eq_e84_address[index];
          var register_state = state.DIOStates.Outputs.find(reg => reg.Address + '' == address + '')
          outputs.push(register_state.State ? 1 : 0)
        }
      }
      else {
        if (state.DIOStates.Inputs == undefined) {
          return [0, 0, 0, 0, 0, 0, 0, 0]
        }
        var eq_e84_address = ['X0020', 'X0021', 'X0022', 'X0023', 'X0024', 'X0025', 'X0026', 'X0027']
        for (let index = 0; index < eq_e84_address.length; index++) {
          var address = eq_e84_address[index];
          var register_state = state.DIOStates.Inputs.find(reg => reg.Address + '' == address + '')
          outputs.push(register_state.State ? 1 : 0)
        }
      }

      return outputs
    },
    Fork_ARM_States: state => {

      if (state.DIOStates.Inputs == undefined) {
        return {
          IsArmAtHomePose: false,
          IsArmAtEndPose: true
        }
      }
      var Inputs = state.DIOStates.Inputs;
      var IsArmAtHomePose = !Inputs.find(reg => reg.Address == 'X0001').State
      var IsArmAtEndPose = !Inputs.find(reg => reg.Address == 'X0000').State

      return {
        IsArmAtHomePose: IsArmAtHomePose,
        IsArmAtEndPose: IsArmAtEndPose
      }
    },
    IsLaserFrontAlarm: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Address === 'X0032');
      return input?.State === false;
    },

    IsLaserFrontWarning: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const inputs = state.DIOStates.Inputs;
      const region1 = inputs.find(reg => reg.Address === 'X0030')?.State === false;
      const region2 = inputs.find(reg => reg.Address === 'X0031')?.State === false;
      const region3 = inputs.find(reg => reg.Address === 'X0032')?.State === false;
      return (region1 || region2) && !region3;
    },

    IsLaserBackAlarm: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Address === 'X0036');
      return input?.State === false;
    },

    IsLaserBackWarning: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const inputs = state.DIOStates.Inputs;
      const region1 = inputs.find(reg => reg.Address === 'X0034')?.State === false;
      const region2 = inputs.find(reg => reg.Address === 'X0035')?.State === false;
      const region3 = inputs.find(reg => reg.Address === 'X0036')?.State === false;
      return (region1 || region2) && !region3;
    },

    IsLaserRightAlarm: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Address === 'X000F');
      return input?.State === false;
    },

    IsLaserLeftAlarm: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Address === 'X000E');
      return input?.State === false;
    },

    IsLaserFrontByass: state => {
      if (!state.DIOStates?.Outputs) {
        return false;
      }
      const output = state.DIOStates.Outputs.find(reg => reg.Name === 'Front_LsrBypass');
      return output?.State ?? false;
    },
    IsLaserBackByass: state => {
      if (!state.DIOStates?.Outputs) {
        return false;
      }
      const output = state.DIOStates.Outputs.find(reg => reg.Name === 'Back_LsrBypass');
      return output?.State ?? false;
    },
    IsLaserLeftByass: state => {
      if (!state.DIOStates?.Outputs) {
        return false;
      }
      const output = state.DIOStates.Outputs.find(reg => reg.Name === 'Left_LsrBypass');
      return output?.State ?? false;
    },
    IsLaserRightByass: state => {
      if (!state.DIOStates?.Outputs) {
        return false;
      }
      const output = state.DIOStates.Outputs.find(reg => reg.Name === 'Right_LsrBypass');
      return output?.State ?? false;
    },
    IsBumperTrigger: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Address === 'X000A');
      return input?.State === false;
    },
    IsRightMotorAlarm: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Address === 'X0015');
      return input?.State === false;
    },

    IsLeftMotorAlarm: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Address === 'X0017');
      return input?.State === false;
    },

    IsVerticalMotorAlarm: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Address === 'X0019');
      return input?.State === false;
    },
    IsVerticalBeltAlarm: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Address === 'X002C');
      return input?.State === false;
    },
    IsForkFronendObstacle: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Address === 'X0011');
      return input?.State === false;
    },
    IsBrakeSwitchRelease: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const inputs = state.DIOStates.Inputs;
      const switch_off = inputs.find(reg => reg.Name === 'Horizon_Motor_Switch')?.State === false;
      return switch_off;
    },
    Vertical_Hardware_limit_bypass: state => {
      if (!state.DIOStates?.Outputs) {
        return false;
      }
      const output = state.DIOStates.Outputs.find(reg => reg.Name === "Vertical_Hardware_limit_bypass");
      return output?.State ?? false;
    },
    Vertical_Under_Pressing_Sensor_Bypass: state => {
      if (!state.DIOStates?.Outputs) {
        return false;
      }
      const output = state.DIOStates.Outputs.find(reg => reg.Name === "Fork_Under_Pressing_SensorBypass");
      return output?.State ?? false;
    },
    ZAxisUplimitSensorState: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Name === "Vertical_Up_Hardware_limit");
      return !input?.State;
    },
    ZAxisDownlimitSensorState: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Name === "Vertical_Down_Hardware_limit");
      return !input?.State;
    },
    ZAxisHomePoseSensorState: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Name === "Vertical_Home_Pos");
      return input?.State;
    },
    ForkHorizonExtendSensorState: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Name === "Fork_Extend_Exist_Sensor");
      return !input?.State;
    },
    ForkHorizonShortedSensorState: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Name === "Fork_Short_Exist_Sensor");
      return !input?.State;
    },
    ForkHorizonHomePoseSensorState: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Name === "Fork_Home_Pose");
      return input?.State;
    },
    /** 伸出減速 sensor（A 接點，ON=觸發） */
    ForkHorizonExtendSlowdownSensorState: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Name === "Fork_Extended_Slowdown_Sensor");
      return !!input?.State;
    },
    /** 縮回減速 sensor（A 接點，ON=觸發） */
    ForkHorizonRetractSlowdownSensorState: state => {
      if (!state.DIOStates?.Inputs) {
        return false;
      }
      const input = state.DIOStates.Inputs.find(reg => reg.Name === "Fork_Retract_Slowdown_Sensor");
      return !!input?.State;
    },
    IsBatExchangeHandshaking: state => {
      if (!state.DIOStates?.Outputs) {
        return false;
      }
      const AGV_CS_0 = state.DIOStates.Outputs.find(reg => reg.Name === "AGV_CS_0");
      const AGV_CS_1 = state.DIOStates.Outputs.find(reg => reg.Name === "AGV_CS_1");
      return AGV_CS_0?.State || AGV_CS_1?.State;
    },
    IsPinFloatOuputON: state => {
      if (!state.DIOStates?.Outputs) {
        return false;
      }
      const output = state.DIOStates.Outputs.find(reg => reg.Name === "Fork_Floating");
      return output?.State ?? false;
    }
  },
  mutations: {
    updateStatus(state, data) {
      state.DIOStates = data
    }
  },
  actions: {
    async ControlHardwareLimiSensor({ commit, state }, active) {
      var vhlb = state.DIOStates.Outputs.find(reg => reg.Name == "Vertical_Hardware_limit_bypass");
      var address = vhlb.Address;
      DIO.DO_State_Change(address, active);
    },
    async ControlUnderPressingSensorBypass({ commit, state }, active) {
      var vhlb = state.DIOStates.Outputs.find(reg => reg.Name == "Fork_Under_Pressing_SensorBypass");
      var address = vhlb.Address;
      DIO.DO_State_Change(address, active);
    }
  }
})

/** Safety PLC Result 狀態（未上報車款維持 undefined，UI 不顯示） */
export const SaftyPLCStore = createStore({
  state: {
    Status: undefined
  },
  getters: {
    Status: state => state.Status,
    Signals: state => state.Status?.Signals ?? [],
    Connected: state => state.Status?.Connected ?? false,
    IsSimulator: state => state.Status?.IsSimulator ?? false,
    DeviceStatus: state => state.Status?.DeviceStatus ?? '',
    HasStatus: state => state.Status != null
  },
  mutations: {
    updateStatus(state, data) {
      state.Status = data ?? undefined
    }
  }
})

/** 車載共享的機器手臂狀態（SignalR: RobotStatus） */
export const RobotStore = createStore({
  state: {
    Status: undefined
  },
  getters: {
    Status: state => state.Status,
    HasRobot: state => !!(state.Status?.HasRobot ?? state.Status?.hasRobot)
  },
  mutations: {
    updateStatus(state, data) {
      state.Status = data ?? undefined
    }
  }
})

export var ForkTeachStore = createStore({
  state: {
    HasAnyChanged: false
  },
  getters: {
    IsAnyChanged: state => {
      return state.HasAnyChanged;
    }
  },
  mutations: {
    setIsAnyChanged(state, HasAnyChanged) {
      state.HasAnyChanged = HasAnyChanged;
    },
  }
})


export var WorkstationStore = createStore({
  state: {
    Workstations: {}
  },
  getters: {
    Workstations: state => {
      return state.Workstations;
    }
  },
  mutations: {
    setIsAnyChanged(state, HasAnyChanged) {
      state.HasAnyChanged = HasAnyChanged;
    },
    store(state, data) {
      state.Workstations = data;
    }
  },
  actions: {
    GetWorkStationData({ commit }) {
      GetWorkstationsData().then(workstation_data => {
        commit('store', workstation_data);
      })
    },
    ModbusIOTestStart({ commit }, tag) {
      return WorkStationModbusIOTest(tag).then(dat => {
        return dat
      })
    }
  }
})

export var map_store = createStore({
  state: {
    MapData: {}
  },
  getters: {
    GetMapData: state => {
      return state.MapData;
    }
  },
  mutations: {
    SetMapData(state, data) {
      if (!data || data.Points == undefined) {
        console.warn('SetMapData skipped: invalid map data');
        return;
      }
      var keys = Object.keys(data.Points);
      keys.forEach(key => {
        var point = data.Points[key];
        if (point && (point.X > 500 || point.Y > 500)) {
          console.log(`Point[${point.Graph.Display}] remove because coordination too large .(${point.X},${point.Y})`);
          delete data.Points[key]
        }
      });

      state.MapData = data;

      console.log('map stored', state.MapData)
    }
  },
  actions: {
    async ReloadMapFromAGVS({ commit }, currentMapName) {
      var res = await MapAPI.ReloadMapFromAGVS(currentMapName);
      console.log(res)

      if (!res || !res.confirm) {

      } else {
        commit("SetMapData", res.map)
      }

      return res;
    }
  }
})

/**
 * 車控提示訊息（Notification API）
 * Items 欄位與後端 NotificationMessage 完全一致：MsgID, Title, Message, Source, ReceivedTime, IsRead, ReadTime
 * - 頁面載入 / SignalR 連線、重連時以 fetch 從後端補拉
 * - SignalR NotificationAdded 推播以 MsgID 去重合併
 * - NotificationStateChanged（Read / ReadAll / Clear）同步多個分頁
 */
const NOTIFICATION_STATE_ACTIONS = { Read: 'Read', ReadAll: 'ReadAll', Clear: 'Clear' }
/** 補拉失敗（非「不支援」）時的重試間隔（ms） */
export const NOTIFICATION_FETCH_RETRY_DELAYS = [2000, 5000, 10000]
let _notificationRetryTimer = null

/** 判斷補拉錯誤是否代表後端不支援 api/Notification（舊版車控） */
function _isNotificationUnsupportedError(error) {
  if (error?.unsupported)
    return true
  const status = error?.response?.status
  return status === 404 || status === 405
}

function _notificationTime(item) {
  const t = new Date(item?.ReceivedTime).getTime()
  return isNaN(t) ? 0 : t
}

function _sortAndTrimNotifications(state) {
  state.Items.sort((a, b) => _notificationTime(b) - _notificationTime(a))
  const cap = state.Capacity > 0 ? state.Capacity : 100
  if (state.Items.length > cap)
    state.Items.splice(cap)
}

function _upsertNotification(state, item) {
  if (!item || !item.MsgID)
    return
  const idx = state.Items.findIndex(m => m.MsgID === item.MsgID)
  if (idx >= 0) {
    // 已讀狀態只會由未讀變已讀，避免舊資料把已讀蓋回未讀
    const old = state.Items[idx]
    const merged = { ...old, ...item }
    if (old.IsRead && !item.IsRead) {
      merged.IsRead = true
      merged.ReadTime = old.ReadTime
    }
    state.Items.splice(idx, 1, merged)
  } else {
    state.Items.push({ ...item })
  }
}

function _applyNotificationStateChanged(state, evt) {
  if (!evt)
    return
  const ids = new Set(Array.isArray(evt.MsgIDs) ? evt.MsgIDs : [])
  if (evt.Action === NOTIFICATION_STATE_ACTIONS.Clear) {
    state.Items = state.Items.filter(m => !ids.has(m.MsgID))
    return
  }
  if (evt.Action === NOTIFICATION_STATE_ACTIONS.Read || evt.Action === NOTIFICATION_STATE_ACTIONS.ReadAll) {
    state.Items.forEach(m => {
      if (ids.has(m.MsgID) && !m.IsRead) {
        m.IsRead = true
        m.ReadTime = evt.Time ?? new Date().toISOString()
      }
    })
  }
}

export const NotificationStore = createStore({
  state: {
    Items: [],
    Capacity: 100,
    /** null: 尚未確認；true: 後端支援 api/Notification；false: 舊版後端（只有字串推播） */
    ServerSupported: null,
    HistoryVisible: false,
    fetching: false,
    /** 每次 fetchStart 遞增；只有最新一次的回應會被套用 */
    fetchSeq: 0,
    pendingDuringFetch: []
  },
  getters: {
    Items: state => state.Items,
    UnreadItems: state => state.Items.filter(m => !m.IsRead),
    UnreadCount: state => state.Items.filter(m => !m.IsRead).length,
    /** 最新一筆未讀（提示條顯示用） */
    LatestUnread: state => state.Items.find(m => !m.IsRead),
    HistoryVisible: state => state.HistoryVisible,
    ServerSupported: state => state.ServerSupported
  },
  mutations: {
    /** 開始補拉；已在補拉中時不清空 pendingDuringFetch（重疊的補拉共用） */
    fetchStart(state) {
      state.fetchSeq += 1
      if (!state.fetching)
        state.pendingDuringFetch = []
      state.fetching = true
    },
    /** payload: { seq, notSupported }；非最新 seq 的失敗忽略 */
    fetchFail(state, payload = {}) {
      const { seq, notSupported = false } = payload
      if (seq !== undefined && seq !== state.fetchSeq)
        return
      state.fetching = false
      state.pendingDuringFetch = []
      if (notSupported)
        state.ServerSupported = false
    },
    /**
     * payload: { seq, resp }。以後端清單為準，再套用 fetch 期間收到的推播。
     * 非最新 seq 的回應忽略；格式不符時視為後端不支援。
     */
    setList(state, payload = {}) {
      const { seq, resp } = payload
      if (seq !== undefined && seq !== state.fetchSeq)
        return
      if (!IsNotificationListResponse(resp)) {
        state.fetching = false
        state.pendingDuringFetch = []
        state.ServerSupported = false
        return
      }
      const pending = state.pendingDuringFetch
      state.fetching = false
      state.pendingDuringFetch = []
      state.ServerSupported = true
      if (resp && resp.Capacity > 0)
        state.Capacity = resp.Capacity
      state.Items = resp.Items.filter(m => m && m.MsgID).map(m => ({ ...m }))
      pending.forEach(p => {
        if (p.type === 'added')
          _upsertNotification(state, p.payload)
        else if (p.type === 'state')
          _applyNotificationStateChanged(state, p.payload)
      })
      _sortAndTrimNotifications(state)
    },
    /** SignalR NotificationAdded */
    upsert(state, item) {
      if (!item || !item.MsgID)
        return
      state.ServerSupported = true
      if (state.fetching)
        state.pendingDuringFetch.push({ type: 'added', payload: item })
      _upsertNotification(state, item)
      _sortAndTrimNotifications(state)
    },
    /** SignalR NotificationStateChanged */
    applyStateChanged(state, evt) {
      if (state.fetching)
        state.pendingDuringFetch.push({ type: 'state', payload: evt })
      _applyNotificationStateChanged(state, evt)
    },
    markReadLocal(state, msgID) {
      _applyNotificationStateChanged(state, { Action: NOTIFICATION_STATE_ACTIONS.Read, MsgIDs: [msgID] })
    },
    markAllReadLocal(state) {
      _applyNotificationStateChanged(state, { Action: NOTIFICATION_STATE_ACTIONS.ReadAll, MsgIDs: state.Items.map(m => m.MsgID) })
    },
    clearLocal(state) {
      state.Items = []
    },
    setHistoryVisible(state, visible) {
      state.HistoryVisible = !!visible
    },
    /**
     * 舊版後端相容：只有字串推播（SignalR "Notification"），空字串代表清除。
     * 新版後端會先送 NotificationAdded（upsert 會把 ServerSupported 設為 true），之後的同內容字串推播即被忽略；
     * 尚未確認（null，例如補拉失敗重試中）時也接受，避免舊版車控的提示被吃掉。
     */
    legacyMessage(state, message) {
      if (state.ServerSupported === true)
        return
      const text = typeof message === 'string' ? message : String(message ?? '')
      if (!text.trim()) {
        _applyNotificationStateChanged(state, { Action: NOTIFICATION_STATE_ACTIONS.ReadAll, MsgIDs: state.Items.map(m => m.MsgID) })
        return
      }
      _upsertNotification(state, {
        MsgID: `local-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        Title: '',
        Message: text,
        Source: 'Host',
        ReceivedTime: new Date().toISOString(),
        IsRead: false,
        ReadTime: null
      })
      _sortAndTrimNotifications(state)
    }
  },
  actions: {
    /**
     * 補拉清單。payload.attempt 為重試次數（內部使用）。
     * 回應非 JSON / 非 { Items: [] } / 404 / 405 → 視為舊版後端（不重試）；
     * 其他失敗依 NOTIFICATION_FETCH_RETRY_DELAYS（2s / 5s / 10s）重試。
     */
    async fetch({ commit, state, dispatch }, payload = {}) {
      const attempt = payload?.attempt ?? 0
      if (_notificationRetryTimer) {
        clearTimeout(_notificationRetryTimer)
        _notificationRetryTimer = null
      }
      commit('fetchStart')
      const seq = state.fetchSeq
      let resp
      try {
        resp = await NotificationAPI.List(false)
      } catch (error) {
        const notSupported = _isNotificationUnsupportedError(error)
        const isLatest = seq === state.fetchSeq
        commit('fetchFail', { seq, notSupported })
        console.warn('[NotificationStore] 取得提示訊息清單失敗', error?.message ?? error)
        if (isLatest && !notSupported && attempt < NOTIFICATION_FETCH_RETRY_DELAYS.length) {
          const delay = NOTIFICATION_FETCH_RETRY_DELAYS[attempt]
          _notificationRetryTimer = setTimeout(() => {
            _notificationRetryTimer = null
            dispatch('fetch', { attempt: attempt + 1 })
          }, delay)
        }
        return
      }
      if (!IsNotificationListResponse(resp)) {
        commit('fetchFail', { seq, notSupported: true })
        console.warn('[NotificationStore] 提示訊息清單格式不符，視為舊版後端')
        return
      }
      commit('setList', { seq, resp })
    },
    async markRead({ commit, state, dispatch }, msgID) {
      if (!msgID)
        return
      commit('markReadLocal', msgID)
      if (state.ServerSupported !== true || String(msgID).startsWith('local-'))
        return
      try {
        await NotificationAPI.Read(msgID)
      } catch (error) {
        console.warn('[NotificationStore] 標記已讀失敗，重新同步', error?.message ?? error)
        dispatch('fetch')
      }
    },
    async markAllRead({ commit, state, dispatch }) {
      commit('markAllReadLocal')
      if (state.ServerSupported !== true)
        return
      try {
        await NotificationAPI.ReadAll()
      } catch (error) {
        console.warn('[NotificationStore] 全部已讀失敗，重新同步', error?.message ?? error)
        dispatch('fetch')
      }
    },
    async clearAll({ commit, state, dispatch }) {
      commit('clearLocal')
      if (state.ServerSupported !== true)
        return
      try {
        await NotificationAPI.Clear()
      } catch (error) {
        console.warn('[NotificationStore] 清除訊息失敗，重新同步', error?.message ?? error)
        dispatch('fetch')
      }
    }
  }
})
