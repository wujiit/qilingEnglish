<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue?: string
    disabled?: boolean
    disabledTip?: string
  }>(),
  {
    disabled: false,
    disabledTip: '',
  }
)

const emit = defineEmits<{
  'update:modelValue': [token: string]
  success: [token: string]
  fail: [msg: string]
}>()

const trackRef = ref<HTMLDivElement | null>(null)
const isDragging = ref(false)
const isSuccess = ref(false)
const isLoading = ref(false)
const dragX = ref(0)
const maxDrag = ref(0)
const startTime = ref(0)

// 挑战签名数据
const challenge = ref<{
  nonce: string
  timestamp: number
  signature: string
} | null>(null)

// 初始化获取挑战签名
async function initChallenge() {
  isSuccess.value = false
  dragX.value = 0
  emit('update:modelValue', '')
  try {
    const res = await fetch('/api/security/captcha-challenge')
    if (res.ok) {
      const data = await res.json()
      if (data.code === 200) {
        challenge.value = data.data
      }
    }
  } catch (e) {
    console.warn('获取安全验证挑战异常:', e)
  }
}

function updateMaxDrag() {
  if (trackRef.value) {
    // 轨道内宽 - 滑块宽度(36px) - 左右内边距(8px) = 44px
    maxDrag.value = Math.max(0, trackRef.value.clientWidth - 44)
  }
}

// 鼠标/手势按下
let startClientX = 0
function onStart(e: MouseEvent | TouchEvent) {
  if (props.disabled) {
    emit('fail', props.disabledTip || '请先填写完整信息后解锁验证')
    return
  }
  if (isSuccess.value || isLoading.value) return
  isDragging.value = true
  startTime.value = Date.now()
  startClientX = 'touches' in e ? e.touches[0].clientX : e.clientX
  updateMaxDrag()

  window.addEventListener('mousemove', onMove, { passive: false })
  window.addEventListener('mouseup', onEnd)
  window.addEventListener('touchmove', onMove, { passive: false })
  window.addEventListener('touchend', onEnd)
}

// 拖拽中
function onMove(e: MouseEvent | TouchEvent) {
  if (!isDragging.value) return
  if (e.cancelable) e.preventDefault()

  const currentClientX = 'touches' in e ? e.touches[0].clientX : e.clientX
  const deltaX = currentClientX - startClientX
  dragX.value = Math.min(maxDrag.value, Math.max(0, deltaX))
}

// 释放拖拽
async function onEnd() {
  if (!isDragging.value) return
  isDragging.value = false

  window.removeEventListener('mousemove', onMove)
  window.removeEventListener('mouseup', onEnd)
  window.removeEventListener('touchmove', onMove)
  window.removeEventListener('touchend', onEnd)

  // 判定是否拖动到最右端（允许 6px 容差）
  if (dragX.value >= maxDrag.value - 6) {
    dragX.value = maxDrag.value
    await handleVerify()
  } else {
    // 未拖到底，弹性复位（复位时触发统一平滑过渡动画）
    dragX.value = 0
  }
}

// 向后端提交验证并换取业务凭证
async function handleVerify() {
  if (!challenge.value) {
    await initChallenge()
  }

  const duration = Date.now() - startTime.value
  isLoading.value = true

  try {
    const res = await fetch('/api/security/captcha-verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nonce: challenge.value?.nonce,
        timestamp: challenge.value?.timestamp,
        signature: challenge.value?.signature,
        duration: Math.max(100, duration),
      }),
    })

    const data = await res.json()
    if (res.ok && data.code === 200 && data.data?.captcha_token) {
      isSuccess.value = true
      emit('update:modelValue', data.data.captcha_token)
      emit('success', data.data.captcha_token)
    } else {
      reset(data.message || '验证失败，请重新尝试')
    }
  } catch (err: any) {
    reset('网络异常，请重试')
  } finally {
    isLoading.value = false
  }
}

// 重置验证码
function reset(failMsg?: string) {
  isSuccess.value = false
  dragX.value = 0
  emit('update:modelValue', '')
  if (failMsg) {
    emit('fail', failMsg)
  }
  initChallenge()
}

defineExpose({
  reset,
  isVerified: () => isSuccess.value,
})

onMounted(() => {
  initChallenge()
  window.addEventListener('resize', updateMaxDrag)
})

onUnmounted(() => {
  window.removeEventListener('resize', updateMaxDrag)
  window.removeEventListener('mousemove', onMove)
  window.removeEventListener('mouseup', onEnd)
  window.removeEventListener('touchmove', onMove)
  window.removeEventListener('touchend', onEnd)
})
</script>

<template>
  <div
    ref="trackRef"
    class="relative w-full h-11 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 select-none overflow-hidden flex items-center box-border"
    :class="[
      props.disabled ? 'opacity-85 cursor-not-allowed bg-slate-50 dark:bg-slate-850' : '',
      isSuccess ? 'border-emerald-500/80 bg-emerald-50/70 dark:bg-emerald-950/25' : '',
      isDragging ? 'shadow-inner' : '',
    ]"
    @click="props.disabled && onStart($event)"
  >
    <!-- 背景进度填充条 (拖拽时 transition: none 彻底消除任何滞后，宽度严密对齐滑块中心绝不超前) -->
    <div
      v-if="!props.disabled"
      class="absolute left-0 top-0 bottom-0 pointer-events-none rounded-l-xl z-1"
      :class="isSuccess ? 'bg-emerald-500/25' : 'bg-gradient-to-r from-indigo-500/20 to-purple-500/25'"
      :style="{
        width: isSuccess ? '100%' : `${dragX > 0 ? dragX + 22 : 0}px`,
        transition: isDragging ? 'none' : 'width 0.25s cubic-bezier(0.25, 1, 0.5, 1)',
      }"
    ></div>

    <!-- 居中提示文案 -->
    <div
      class="absolute inset-0 flex items-center justify-center text-xs font-medium tracking-wide transition-opacity duration-200 pointer-events-none select-none pl-10 pr-4 text-center z-2"
      :class="[
        props.disabled ? 'text-slate-400 dark:text-slate-500' : '',
        isSuccess ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-500 dark:text-slate-400',
        isDragging && dragX > 30 ? 'opacity-20' : 'opacity-100',
      ]"
    >
      <span v-if="props.disabled" class="truncate text-[11px] sm:text-xs text-slate-400 dark:text-slate-500">
        {{ props.disabledTip || '请先填写完整信息后解锁验证' }}
      </span>
      <span v-else-if="isLoading" class="flex items-center gap-1.5 animate-pulse text-indigo-600 dark:text-indigo-400">
        <svg class="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
        </svg>
        <span>安全核验中...</span>
      </span>
      <span v-else-if="isSuccess" class="flex items-center gap-1.5">
        <svg class="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
        </svg>
        <span>{{ $t('captcha_verified') }}</span>
      </span>
      <span v-else class="flex items-center gap-1.5">
        <span>{{ $t('captcha_slide_to_verify') }}</span>
      </span>
    </div>

    <!-- 紧凑内嵌式滑动手柄按钮 (拖拽中 transition: none 纯跟手 0 延迟；释放时 0.25s 与蒙版完全同速平滑回弹) -->
    <div
      class="absolute top-1 bottom-1 left-1 w-9 rounded-lg flex items-center justify-center shadow-sm z-10 box-border border"
      :class="[
        props.disabled
          ? 'cursor-not-allowed bg-slate-200 dark:bg-slate-750 text-slate-400 border-slate-300 dark:border-slate-700 shadow-none'
          : 'cursor-grab active:cursor-grabbing',
        isSuccess
          ? 'bg-emerald-500 text-white border-emerald-400 shadow-emerald-500/30 cursor-default'
          : !props.disabled
          ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 hover:shadow-md border-slate-200 dark:border-slate-600'
          : '',
        isDragging ? 'shadow-md !bg-indigo-600 !text-white !border-indigo-500' : '',
      ]"
      :style="{
        transform: `translateX(${dragX}px)`,
        transition: isDragging ? 'none' : 'transform 0.25s cubic-bezier(0.25, 1, 0.5, 1)',
      }"
      @mousedown.prevent="onStart"
      @touchstart.prevent="onStart"
    >
      <!-- 手柄矢量图标 -->
      <svg v-if="props.disabled" class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
      </svg>
      <svg v-else-if="isLoading" class="w-4 h-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
      </svg>
      <svg v-else-if="isSuccess" class="w-4 h-4 text-white" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
      </svg>
      <svg v-else class="w-4 h-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
      </svg>
    </div>
  </div>
</template>
