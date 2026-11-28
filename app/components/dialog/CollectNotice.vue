<script setup lang="ts">
import { BaseButton, Close } from '@/base'
import { onMounted, watch } from 'vue'
import { APP_NAME, Host } from '@/core/config/env.ts'
import { isMobile } from '@/core/utils'

let showNotice = $ref(false)
let show = $ref(false)
let num = $ref(3)
let timer = -1

const model = defineModel({ default: false })

function isTouchScreen() {
  if (typeof window === 'undefined') return true
  return (
    isMobile() ||
    window.innerWidth < 1024 ||
    'ontouchstart' in window ||
    (typeof navigator !== 'undefined' && ((navigator.maxTouchPoints || 0) > 0 || ((navigator as any).msMaxTouchPoints || 0) > 0)) ||
    (typeof window.matchMedia === 'function' && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches))
  )
}

function toggleNotice() {
  showNotice = true
  localStorage.setItem('showConflictNotice', '1')
  localStorage.setItem('tw_collect_notice_closed', '1')
  timer = window.setInterval(() => {
    num--
    if (num <= 0) close()
  }, 1000)
}

function close() {
  if (timer !== -1) {
    clearInterval(timer)
  }
  show = false
  model.value = false
  localStorage.setItem('showConflictNotice', '1')
  localStorage.setItem('tw_collect_notice_closed', '1')
}

watch(
  model,
  n => {
    if (isTouchScreen()) {
      show = false
      model.value = false
      return
    }
    if (n && !localStorage.getItem('showConflictNotice') && !localStorage.getItem('tw_collect_notice_closed')) {
      setTimeout(() => {
        if (!isTouchScreen()) {
          show = true
        }
      }, 300)
    }
  },
  { immediate: true }
)

onMounted(() => {
  if (isTouchScreen()) {
    show = false
    model.value = false
  }
})
</script>

<template>
  <transition name="right">
    <div class="CollectNotice card shadow-lg" v-if="show">
      <div class="notice">
        坚持练习，提高外语能力。将
        <span class="active font-bold">「{{ APP_NAME }}」</span>
        保存为书签，永不迷失！
      </div>
      <div class="collect">
        <div class="href-wrapper">
          <div class="round">
            <div class="text-base font-mono">{{ Host }}</div>
            <IconMdiStarOutline />
          </div>
          <div class="right">
            👈
            <IconMdiStar />
            点亮它!
          </div>
        </div>
      </div>
      <div class="text-sm text-gray-500 font-medium">
        快捷键：Ctrl / Command + D 快速收藏
      </div>
      <BaseButton size="large" @click="toggleNotice" v-if="!showNotice">我已收藏</BaseButton>
      <div class="close-wrapper">
        <span v-show="showNotice"
          ><span class="active font-bold">{{ num }}s</span> 后自动关闭</span
        >
        <Close @click="close" title="关闭" />
      </div>
    </div>
  </transition>
</template>

<style scoped lang="scss">
.right-enter-active,
.right-leave-active {
  transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

.right-enter-from,
.right-leave-to {
  transform: translateX(120%);
  opacity: 0;
}

@media (max-width: 1024px), (pointer: coarse), (hover: none) {
  .CollectNotice {
    display: none !important;
    visibility: hidden !important;
    pointer-events: none !important;
  }
}

.CollectNotice {
  position: fixed;
  right: 1.5rem;
  top: 4.5rem;
  z-index: 2000;
  font-size: 0.95rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 1.25rem 1.5rem;
  width: min(24rem, 90vw);
  gap: 0.85rem;
  line-height: 1.5;
  border-radius: 1rem;
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.18), 0 0 0 1px rgba(99, 102, 241, 0.15);
  background: var(--color-card-bg, #ffffff);
  border: 1px solid var(--color-item-border, rgba(255, 255, 255, 0.1));

  .notice {
    margin-top: 1.5rem;
    text-align: center;
    color: var(--color-font-1);
  }

  .active {
    color: var(--color-select-bg, #6366f1);
  }

  .collect {
    display: flex;
    flex-direction: column;
    align-items: center;

    .href-wrapper {
      display: flex;
      font-size: 0.95rem;
      align-items: center;
      gap: 0.6rem;

      .round {
        border-radius: 9999px;
        padding: 0.45rem 1rem;
        gap: 1rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: var(--color-primary, #6366f1);
        color: #ffffff;
      }

      .star {
        color: #fbbf24;
      }

      .right {
        display: flex;
        align-items: center;
        color: var(--color-font-2);
        font-weight: 500;
      }
    }
  }

  .close-wrapper {
    right: 1.2rem;
    top: 1.2rem;
    position: absolute;
    font-size: 0.85rem;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 0.6rem;
  }
}
</style>
