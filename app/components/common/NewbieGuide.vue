<script setup lang="ts">
/**
 * 记词猫 · Web端新人交互式学习指引组件 (NewbieGuide)
 * 采用原生纯净科技感与高雅双层浮动卡片设计，支持深浅模式、全键盘热键与沉浸式聚光
 */
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'

export interface GuideStep {
  target?: string // CSS selector, 如 '#word', '#toolbar-icons'
  title: string
  desc: string
  tag?: string
  padding?: number
  radius?: number
  placement?: 'auto' | 'top' | 'bottom'
}

interface IProps {
  visible: boolean
  steps: GuideStep[]
  storageKey?: string
  finishText?: string
  nextText?: string
}

const props = withDefaults(defineProps<IProps>(), {
  visible: false,
  steps: () => [],
  storageKey: 'tw_newbie_guide_web',
  finishText: '开启学习 ›',
  nextText: '下一步 ›',
})

const emit = defineEmits<{
  'update:visible': [val: boolean]
  finish: []
  skip: []
  stepchange: [index: number]
}>()

const currentIndex = ref(0)
const neverShowAgain = ref(false)
const hasTarget = ref(false)

const spotlightTop = ref(0)
const spotlightLeft = ref(0)
const spotlightWidth = ref(0)
const spotlightHeight = ref(0)
const spotlightRadius = ref(16)

const cardTop = ref(100)
const cardLeft = ref(16)

const currentStep = computed(() => {
  if (!props.steps || props.steps.length === 0) return null
  return props.steps[currentIndex.value] || props.steps[0]
})

function updatePosition() {
  if (typeof window === 'undefined') return
  if (!props.visible || !currentStep.value) return

  const step = currentStep.value
  const winW = window.innerWidth
  const winH = window.innerHeight
  const cardWidth = Math.min(winW - 40, 440)
  const cardEstimatedHeight = 230

  if (!step.target) {
    hasTarget.value = false
    cardTop.value = Math.max(20, (winH - cardEstimatedHeight) / 2)
    cardLeft.value = (winW - cardWidth) / 2
    return
  }

  const el = document.querySelector(step.target) as HTMLElement | null
  if (!el) {
    hasTarget.value = false
    cardTop.value = Math.max(20, (winH - cardEstimatedHeight) / 2)
    cardLeft.value = (winW - cardWidth) / 2
    return
  }

  const rect = el.getBoundingClientRect()
  if (rect.width === 0 && rect.height === 0) {
    hasTarget.value = false
    cardTop.value = Math.max(20, (winH - cardEstimatedHeight) / 2)
    cardLeft.value = (winW - cardWidth) / 2
    return
  }

  const padding = typeof step.padding === 'number' ? step.padding : 10
  const radius = typeof step.radius === 'number' ? step.radius : 16

  const sLeft = Math.max(0, rect.left - padding)
  const sTop = Math.max(0, rect.top - padding)
  const sWidth = rect.width + padding * 2
  const sHeight = rect.height + padding * 2

  hasTarget.value = true
  spotlightLeft.value = Math.round(sLeft)
  spotlightTop.value = Math.round(sTop)
  spotlightWidth.value = Math.round(sWidth)
  spotlightHeight.value = Math.round(sHeight)
  spotlightRadius.value = radius

  // 卡片居中放置于目标元素附近
  let cLeft = rect.left + rect.width / 2 - cardWidth / 2
  if (cLeft < 20) cLeft = 20
  if (cLeft + cardWidth > winW - 20) cLeft = winW - cardWidth - 20
  cardLeft.value = Math.round(cLeft)

  // 纵向避让与上下排版探测
  const spaceBelow = winH - rect.bottom
  const spaceAbove = rect.top

  if (step.placement === 'top') {
    cardTop.value = Math.round(Math.max(20, rect.top - padding - cardEstimatedHeight - 16))
  } else if (step.placement === 'bottom') {
    cardTop.value = Math.round(Math.min(winH - cardEstimatedHeight - 20, rect.bottom + padding + 16))
  } else {
    if (spaceBelow >= cardEstimatedHeight + 30) {
      cardTop.value = Math.round(rect.bottom + padding + 16)
    } else if (spaceAbove >= cardEstimatedHeight + 30) {
      cardTop.value = Math.round(Math.max(20, rect.top - padding - cardEstimatedHeight - 16))
    } else {
      cardTop.value = spaceBelow > spaceAbove
        ? Math.round(rect.bottom + padding + 12)
        : Math.round(Math.max(20, rect.top - padding - cardEstimatedHeight - 12))
    }
  }
}

function onNext() {
  if (currentIndex.value < props.steps.length - 1) {
    currentIndex.value++
    nextTick(() => {
      updatePosition()
      emit('stepchange', currentIndex.value)
    })
  } else {
    onFinish()
  }
}

function onPrev() {
  if (currentIndex.value > 0) {
    currentIndex.value--
    nextTick(() => {
      updatePosition()
      emit('stepchange', currentIndex.value)
    })
  }
}

function onSkip() {
  if (neverShowAgain.value && props.storageKey) {
    localStorage.setItem(props.storageKey, '1')
  }
  emit('update:visible', false)
  emit('skip')
}

function onFinish() {
  if (props.storageKey) {
    localStorage.setItem(props.storageKey, '1')
  }
  emit('update:visible', false)
  emit('finish')
}

function toggleNeverShow() {
  neverShowAgain.value = !neverShowAgain.value
}

// 键盘快捷键监听：Enter / 右箭头下一步，左箭头上一步，Esc 跳过
function handleKeyDown(e: KeyboardEvent) {
  if (!props.visible) return

  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    onSkip()
  } else if (e.key === 'Enter') {
    e.preventDefault()
    e.stopPropagation()
    onNext()
  } else if (e.key === 'ArrowLeft') {
    if (currentIndex.value > 0) {
      e.preventDefault()
      e.stopPropagation()
      onPrev()
    }
  } else if (e.key === 'ArrowRight') {
    e.preventDefault()
    e.stopPropagation()
    onNext()
  }
}

watch(
  () => props.visible,
  val => {
    if (val) {
      currentIndex.value = 0
      nextTick(() => {
        setTimeout(updatePosition, 100)
      })
    }
  }
)

watch(
  () => currentIndex.value,
  () => {
    if (props.visible) {
      nextTick(() => {
        setTimeout(updatePosition, 60)
      })
    }
  }
)

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', updatePosition)
    window.addEventListener('keydown', handleKeyDown, true)
  }
})

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', updatePosition)
    window.removeEventListener('keydown', handleKeyDown, true)
  }
})
</script>

<template>
  <Teleport to="body">
    <Transition name="guide-fade">
      <div v-if="visible" class="newbie-guide-overlay" @click.self="onNext">
        <!-- 聚焦高亮聚光框 (带纯净深色遮罩与清新环境光) -->
        <div
          class="spotlight-frame"
          :class="hasTarget ? 'spotlight-visible' : 'spotlight-hidden'"
          :style="{
            top: `${spotlightTop}px`,
            left: `${spotlightLeft}px`,
            width: `${spotlightWidth}px`,
            height: `${spotlightHeight}px`,
            borderRadius: `${spotlightRadius}px`,
          }"
        >
          <div class="spotlight-inner-border"></div>
        </div>

        <!-- 浮动指引卡片 -->
        <div
          v-if="currentStep"
          class="guide-tooltip-card anim-slide-in"
          :style="{
            top: `${cardTop}px`,
            left: `${cardLeft}px`,
          }"
          @click.stop
        >
          <!-- 卡片顶栏：高质感药丸步骤胶囊 + 跳过按钮 -->
          <div class="gtc-header">
            <div class="gtc-badge">
              <span class="gtc-badge-dot"></span>
              <span class="gtc-badge-text">{{ currentStep.tag || '新手导引' }}</span>
              <span class="gtc-badge-sep">/</span>
              <span class="gtc-badge-counter">{{ currentIndex + 1 }} of {{ steps.length }}</span>
            </div>
            <button class="gtc-skip-btn" @click="onSkip">
              跳过指引
            </button>
          </div>

          <!-- 卡片主标题 -->
          <div class="gtc-title">
            {{ currentStep.title }}
          </div>

          <!-- 卡片详细说明 -->
          <div class="gtc-desc">
            {{ currentStep.desc }}
          </div>

          <!-- 不再显示选择框 -->
          <div class="gtc-checkbox-row" @click="toggleNeverShow">
            <div class="gtc-checkbox" :class="{ checked: neverShowAgain }">
              <span v-if="neverShowAgain" class="gtc-check-icon">✓</span>
            </div>
            <span class="gtc-checkbox-label">不再显示（本机已掌握）</span>
          </div>

          <!-- 底部操作按钮组 (支持上一步与下一步) -->
          <div class="gtc-action-row">
            <button
              v-if="currentIndex > 0"
              class="gtc-prev-btn"
              @click="onPrev"
            >
              上一步
            </button>
            <button
              class="gtc-next-btn"
              :class="{ 'gtc-btn-full': currentIndex === 0 }"
              @click="onNext"
            >
              <span>{{ currentIndex === steps.length - 1 ? (finishText || '开启学习 ›') : (nextText || '下一步 ›') }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped lang="scss">
.newbie-guide-overlay {
  position: fixed;
  inset: 0;
  z-index: 999999;
  overflow: hidden;
  user-select: none;
}

/* 聚光透视高亮框 (清新白光与科技微光，彻底告别土褐色) */
.spotlight-frame {
  position: fixed;
  box-sizing: border-box;
  pointer-events: none;
  box-shadow: 0 0 0 9999px rgba(15, 23, 42, 0.68),
              0 0 0 3px rgba(255, 255, 255, 0.98),
              0 0 28px rgba(79, 70, 229, 0.38);
  transition: top 0.32s cubic-bezier(0.25, 1, 0.5, 1),
              left 0.32s cubic-bezier(0.25, 1, 0.5, 1),
              width 0.32s cubic-bezier(0.25, 1, 0.5, 1),
              height 0.32s cubic-bezier(0.25, 1, 0.5, 1),
              border-radius 0.25s ease;
}

.spotlight-inner-border {
  position: absolute;
  inset: -3px;
  border: 1.5px solid rgba(255, 255, 255, 0.85);
  border-radius: inherit;
  box-sizing: border-box;
  animation: pulseGlow 2.4s infinite ease-in-out;
}

@keyframes pulseGlow {
  0%, 100% {
    opacity: 0.5;
    transform: scale(0.995);
  }
  50% {
    opacity: 1;
    transform: scale(1.006);
  }
}

.spotlight-hidden {
  opacity: 0;
}

.spotlight-visible {
  opacity: 1;
}

/* 浮动指引卡片：现代轻盈白卡、精致微边框与层次投影 */
.guide-tooltip-card {
  position: fixed;
  width: calc(100vw - 40px);
  max-width: 440px;
  box-sizing: border-box;
  background: #ffffff;
  border-radius: 20px;
  border: 1px solid rgba(226, 232, 240, 0.88);
  padding: 24px 22px 20px 22px;
  box-shadow: 0 24px 50px -10px rgba(15, 23, 42, 0.22),
              0 8px 16px -4px rgba(15, 23, 42, 0.08);
  transition: top 0.32s cubic-bezier(0.25, 1, 0.5, 1),
              left 0.32s cubic-bezier(0.25, 1, 0.5, 1);
  z-index: 1000000;
  text-align: left;
}

:global(html.dark) .guide-tooltip-card {
  background: #1e293b;
  border-color: rgba(51, 65, 85, 0.9);
  box-shadow: 0 24px 50px -10px rgba(0, 0, 0, 0.5),
              0 8px 16px -4px rgba(0, 0, 0, 0.3);
}

.anim-slide-in {
  animation: cardFadeIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes cardFadeIn {
  0% {
    opacity: 0;
    transform: translateY(12px) scale(0.97);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

/* 卡片顶栏 */
.gtc-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
}

/* 步骤药丸徽章 (现代清新轻底胶囊) */
.gtc-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #eef2ff;
  border: 1px solid #c7d2fe;
  border-radius: 9999px;
  padding: 3px 12px;
}

:global(html.dark) .gtc-badge {
  background: rgba(49, 46, 129, 0.5);
  border-color: rgba(99, 102, 241, 0.4);
}

.gtc-badge-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #4f46e5;
  box-shadow: 0 0 6px rgba(79, 70, 229, 0.6);
}

:global(html.dark) .gtc-badge-dot {
  background: #818cf8;
}

.gtc-badge-text {
  font-size: 11px;
  font-weight: 700;
  color: #3730a3;
  letter-spacing: 0.2px;
}

:global(html.dark) .gtc-badge-text {
  color: #c7d2fe;
}

.gtc-badge-sep {
  font-size: 11px;
  color: #a5b4fc;
}

.gtc-badge-counter {
  font-size: 11px;
  font-weight: 800;
  color: #4f46e5;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}

:global(html.dark) .gtc-badge-counter {
  color: #a5b4fc;
}

.gtc-skip-btn {
  font-size: 13px;
  color: #94a3b8;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 9999px;
  background: transparent;
  border: none;
  cursor: pointer;
  transition: all 0.18s ease;

  &:hover {
    background: #f1f5f9;
    color: #475569;
  }
}

:global(html.dark) .gtc-skip-btn {
  color: #94a3b8;

  &:hover {
    background: #334155;
    color: #f1f5f9;
  }
}

/* 主标题 */
.gtc-title {
  font-size: 18px;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.38;
  margin-bottom: 10px;
  letter-spacing: 0.2px;
}

:global(html.dark) .gtc-title {
  color: #f8fafc;
}

/* 详细说明 */
.gtc-desc {
  font-size: 13.5px;
  color: #475569;
  line-height: 1.65;
  margin-bottom: 16px;
  word-break: break-word;
}

:global(html.dark) .gtc-desc {
  color: #cbd5e1;
}

/* 不再显示选择框 */
.gtc-checkbox-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 18px;
  cursor: pointer;
  user-select: none;
}

.gtc-checkbox {
  width: 18px;
  height: 18px;
  border-radius: 5px;
  border: 1.5px solid #cbd5e1;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  background: #ffffff;
  transition: all 0.18s ease;

  &.checked {
    background: #4f46e5;
    border-color: #4f46e5;
    box-shadow: 0 1px 4px rgba(79, 70, 229, 0.35);
  }
}

:global(html.dark) .gtc-checkbox {
  background: #1e293b;
  border-color: #475569;

  &.checked {
    background: #6366f1;
    border-color: #6366f1;
  }
}

.gtc-check-icon {
  font-size: 11px;
  color: #ffffff;
  font-weight: 900;
  line-height: 1;
}

.gtc-checkbox-label {
  font-size: 12.5px;
  color: #64748b;
}

:global(html.dark) .gtc-checkbox-label {
  color: #94a3b8;
}

/* 底部操作按钮组 */
.gtc-action-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.gtc-prev-btn {
  height: 42px;
  padding: 0 18px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 9999px;
  cursor: pointer;
  color: #64748b;
  font-size: 13.5px;
  font-weight: 600;
  transition: all 0.15s ease;

  &:hover {
    background: #f1f5f9;
    color: #334155;
  }
}

:global(html.dark) .gtc-prev-btn {
  background: #334155;
  border-color: #475569;
  color: #cbd5e1;

  &:hover {
    background: #475569;
    color: #ffffff;
  }
}

.gtc-next-btn {
  flex: 1;
  height: 42px;
  background: linear-gradient(135deg, #4f46e5 0%, #4338ca 100%);
  border-radius: 9999px;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 18px -2px rgba(79, 70, 229, 0.42);
  color: #ffffff;
  font-size: 14.5px;
  font-weight: 700;
  letter-spacing: 0.5px;
  transition: transform 0.15s ease, opacity 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    transform: translateY(-1px);
    box-shadow: 0 8px 22px -2px rgba(79, 70, 229, 0.5);
  }

  &:active {
    transform: scale(0.98);
    opacity: 0.92;
  }
}

.gtc-btn-full {
  width: 100%;
  height: 44px;
}

.guide-fade-enter-active,
.guide-fade-leave-active {
  transition: opacity 0.25s ease;
}

.guide-fade-enter-from,
.guide-fade-leave-to {
  opacity: 0;
}
</style>
