import {
  createRouter,
  createWebHistory
} from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import HomeViewV2 from '@/views/Version2/HomeView.vue'
import Admin from '@/views/Admin.vue'
import MainStatuShow from '@/components/Version2/MainStatuShow.vue'
import { UIStore } from '@/store'
import { V3_ROUTE } from '@/constants/v3Pages'
import { canUseEngineerView } from '@/composables/v3/useEngineerAccess'
import AgvOverview from '@/components/AGVStatusOverview.vue';
const routes = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    children: [
      {
        path: '',
        name: 'overview',
        component: AgvOverview
      },
      {
        path: 'io',
        name: 'io-table',
        component: () => import('@/components/Version2/DIOViewer.vue')
      },
      {
        path: 'alarm',
        name: 'alarm',
        component: () => import('@/components/AlarmWarningTable.vue')
      },
      {
        path: 'controller',
        name: 'controller',
        component: () => import('@/components/Admin/Controller.vue'),
        children: [
          {
            path: 'move',
            name: 'move-control',
            component: () => import('@/components/Controller/MoveController.vue')
          },
          {
            path: 'fork',
            name: 'fork-control',
            component: () => import('@/components/Controller/ForkController.vue')
          },
          {
            path: 'robot',
            name: 'robot-control',
            component: () => import('@/components/Operator/RobotControl.vue')
          }
        ]
      }
    ]
  },
  {
    path: '/v2',
    name: 'home-v2',
    component: HomeViewV2,
    children: [
      {
        path: '',
        name: 'v2-overview',
        component: AgvOverview,
      },
      {
        path: 'IOTable',
        component: () => import('../components/Version2/DIOViewer.vue'),
      },
      {
        path: 'Alarm',
        component: () => import('../components/AlarmWarningTable.vue'),
      },
      {
        path: 'controller',
        component: () => import('../components/Admin/Controller.vue'),
        children: [
          {
            path: 'move',
            component: () => import('../components/Controller/MoveController.vue')
          },
          {
            path: 'fork',
            component: () => import('../components/Controller/ForkController.vue')
          },
          {
            path: 'robot',
            component: () => import('../components/Operator/RobotControl.vue')
          }
        ]
      },
      {
        path: 'rd_test',
        component: () =>
          import(/* webpackChunkName: "about" */ '../views/RDTestView.vue'),
      },
    ]
  },
  {
    path: '/v3',
    name: V3_ROUTE.ROOT,
    component: () => import('@/views/v3/V3Shell.vue'),
    children: [
      {
        path: '',
        name: V3_ROUTE.OPERATOR,
        component: () => import('@/views/v3/V3OperatorView.vue')
      },
      {
        path: 'alarm',
        name: V3_ROUTE.ALARM,
        component: () => import('@/views/v3/V3AlarmView.vue')
      },
      {
        path: 'operation/:group?/:section?',
        name: V3_ROUTE.OPERATION,
        component: () => import('@/views/v3/V3SectionView.vue')
      },
      {
        path: 'engineer/:group?/:section?',
        name: V3_ROUTE.ENGINEER,
        component: () => import('@/views/v3/V3SectionView.vue'),
        beforeEnter: () => canUseEngineerView() || { name: V3_ROUTE.OPERATOR }
      }
    ]
  },
  {
    path: '/admin',
    name: 'admin',
    component: Admin,
    children: [
      {
        path: 'controller',
        name: 'admin-controller',
        component: () => import('@/components/Admin/Controller.vue')
      }
    ]
  },
  {
    path: '/rd_test',
    name: 'rd-test',
    component: () => import('@/views/RDTestView.vue')
  },
  {
    path: '/idle',
    name: 'idle',
    component: () => import('@/views/IdleView.vue')
  },
  {
    path: '/playground',
    name: 'playground',
    component: () => import('@/views/Playground.vue')
  },
  {
    path: '/alarmTableEdit',
    name: 'alarmTableEdit',
    component: () => import('@/views/AlarmTableEditView.vue')
  },
  {
    path: '/tsmc',
    name: 'tsmc-hmi',
    component: () => import('@/views/TSMC/TsmcHmiView.vue')
  },
  {
    path: '/mrmp-map',
    name: 'mrmp-map-editor',
    component: () => import('@/views/MrmpMapEditorView.vue')
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
