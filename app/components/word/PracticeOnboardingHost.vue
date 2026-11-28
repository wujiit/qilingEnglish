<script setup lang="ts">
/**
 * PracticeOnboardingHost — 引导 + 通知宿主组件
 *
 * 负责：
 * - NewbieGuide（全新 1:1 聚光卡片式交互新手引导）
 * - ConflictNotice（首次输入法冲突提示）
 * - CollectNotice（收藏引导弹窗）
 * - ConflictNotice2（无法输入？弹窗）
 */
import { ref, computed } from 'vue'
import { watchOnce } from '@vueuse/core'
import CollectNotice from '@/components/dialog/CollectNotice.vue'
import ConflictNotice2 from '@/components/dialog/ConflictNotice2.vue'
import NewbieGuide, { type GuideStep } from '@/components/common/NewbieGuide.vue'
import { useRoute } from 'vue-router'
import { useSettingStore } from '@/core/stores/setting.ts'
import { _nextTick, isMobile, sleep } from '@/core/utils'

interface IProps {
  /** 是否已加载完数据，有了 words 之后再初始化引导 */
  ready: boolean
  /** 词典 ID，保留给后续引导扩展 */
  dictId: string
}

const props = defineProps<IProps>()
void props.dictId

const route = useRoute()
const settingStore = useSettingStore()

const showCollectNotice = ref(false)
const showConflictNotice2 = ref(false)
const showNewbieGuide = ref(false)

function openConflictNotice2() {
  showConflictNotice2.value = true
}

function openNewbieGuide() {
  showNewbieGuide.value = true
}

defineExpose({
  openConflictNotice2,
  openNewbieGuide,
})

// Web端 6 步深度新手引导步骤 (与参考图 1:1 精确排版)
const guideSteps: GuideStep[] = [
  {
    target: '#word',
    tag: '学习指引',
    title: '无需点击输入框，直接击键跟打',
    desc: '页面无传统输入框，按下键盘对应字母即可敲打练习！若击键无反应，请轻按 Shift 键将输入法切换为【纯英文状态】。',
    radius: 18,
    padding: 12,
    placement: 'bottom',
  },
  {
    target: '#toolbar-icons',
    tag: '核心模式',
    title: '智能跟打与听音默写随心切换',
    desc: '底部工具栏支持在【跟打】与【默写盲打】间自由切换（快捷键 Ctrl+I）；支持纯词专注模式，按 Enter 自动流转。',
    radius: 16,
    padding: 8,
    placement: 'top',
  },
  {
    target: '#word',
    tag: '原声朗读',
    title: '真人原声点读与例句伴读',
    desc: '纯正真人美音 / 英音发音支持（快捷键 Ctrl+P 随时重播）；双语真实例句同步伴读，深化语境肌肉记忆。',
    radius: 18,
    padding: 12,
    placement: 'bottom',
  },
  {
    target: '#toolbar-icons',
    tag: '快捷操作',
    title: '全键盘快捷键生态',
    desc: '全键盘极速操作：Ctrl+Z 切换中文释义，Ctrl+Q 切换主题配色，Ctrl+L 展开侧边单词本，打字效率倍增！',
    radius: 16,
    padding: 8,
    placement: 'top',
  },
  {
    target: '#toolbar-icons',
    tag: '数据漫游',
    title: '全端云漫游 · 与微信小程序互通',
    desc: '登录记词猫账号后，您的背词进度、错词本与打卡天数云端实时同步，随时在微信小程序无缝继续刷词！',
    radius: 16,
    padding: 8,
    placement: 'top',
  },
]

// 首次加载时仅在纯桌面端 (>= 1024px 且非触屏) 且未关闭过时显示收藏提示
function isTouchOrMobileDevice() {
  if (typeof window === 'undefined') return true
  return (
    isMobile() ||
    window.innerWidth < 1024 ||
    'ontouchstart' in window ||
    (typeof navigator !== 'undefined' && ((navigator.maxTouchPoints || 0) > 0 || ((navigator as any).msMaxTouchPoints || 0) > 0)) ||
    (typeof window.matchMedia === 'function' && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches))
  )
}

if (!route.query.guide) {
  if (typeof window !== 'undefined') {
    const isDismissed = localStorage.getItem('tw_collect_notice_closed') || localStorage.getItem('showConflictNotice')
    if (!isTouchOrMobileDevice() && !isDismissed) {
      setTimeout(() => {
        if (!isTouchOrMobileDevice() && !localStorage.getItem('tw_collect_notice_closed')) {
          showCollectNotice.value = true
        }
      }, 15000)
    }
  }
}

// 新手引导自动初始化逻辑
watchOnce(
  () => props.ready,
  ready => {
    if (!ready) return
    _nextTick(async () => {
      if (typeof window === 'undefined') return
      const guided = localStorage.getItem('tw_newbie_guide_web') || localStorage.getItem('tour-guide')
      if (settingStore.first && !guided) {
        await sleep(400)
        showNewbieGuide.value = true
      }
    }, 500)
  }
)

function onGuideFinish() {
  settingStore.first = false
  localStorage.setItem('tw_newbie_guide_web', '1')
  localStorage.setItem('tour-guide', '1')
  setTimeout(() => {
    if (!isTouchOrMobileDevice() && !localStorage.getItem('tw_collect_notice_closed')) {
      showCollectNotice.value = true
    }
  }, 12000)
}

function onGuideSkip() {
  localStorage.setItem('tw_newbie_guide_web', '1')
}
</script>

<template>
  <CollectNotice v-model="showCollectNotice" />
  <ConflictNotice2 v-model="showConflictNotice2" />

  <!-- 1:1 聚光卡片式交互新人指引 -->
  <NewbieGuide
    v-model:visible="showNewbieGuide"
    :steps="guideSteps"
    storage-key="tw_newbie_guide_web"
    finish-text="开启打字背词 ›"
    @finish="onGuideFinish"
    @skip="onGuideSkip"
  />
</template>
