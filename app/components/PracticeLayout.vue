<script setup lang="ts">
import { useSettingStore } from '@/core/stores/setting'

const settingStore = useSettingStore()
defineProps<{
  panelLeft: string
}>()
</script>

<template>
  <div class="flex justify-center relative" :class="!settingStore.showToolbar && 'footer-hide'">
    <div class="wrap" id="PracticeArea">
      <slot name="practice"></slot>
    </div>
    <ClientOnly>
      <Teleport to="body">
        <div
          class="panel-wrap"
          :style="{ left: panelLeft }"
          :class="{ 'has-panel': settingStore.showPanel }"
          @click.self="settingStore.showPanel = false"
        >
          <slot name="panel"></slot>
        </div>
      </Teleport>
    </ClientOnly>
    <div class="footer-wrap">
      <slot name="footer"></slot>
    </div>
  </div>
</template>

<style scoped lang="scss">
.wrap {
  transition: all var(--anim-time);
}

.footer-hide {
  .footer-wrap {
    bottom: -6rem;
  }
}

.footer-wrap {
  position: fixed;
  bottom: calc(env(safe-area-inset-bottom, 0px));
  transition: all var(--anim-time);
  z-index: 999;
}

.panel-wrap {
  position: fixed;
  top: 0.8rem;
  z-index: 1;
  height: calc(100vh - 1.8rem);
}

@media (max-width: 1439px) {
  .panel-wrap {
    position: fixed;
    top: 0;
    left: 0 !important;
    right: 0 !important;
    bottom: 0;
    width: 100vw;
    height: 100vh;
    height: 100dvh;
    z-index: 2500;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: calc(var(--mobile-nav-height, 94px) + 0.75rem) 1rem calc(env(safe-area-inset-bottom, 0px) + 1.25rem);
    box-sizing: border-box;
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transition: opacity 0.25s cubic-bezier(0.16, 1, 0.3, 1), visibility 0.25s;

    &.has-panel {
      opacity: 1;
      visibility: visible;
      background: rgba(0, 0, 0, 0.65);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      pointer-events: auto;
    }
  }
}

@media (max-width: 1024px) {
  .wrap {
    min-height: calc(100vh - 10rem);
    height: auto;
    width: 100%;
    max-width: 800px;
    padding: 2.25rem 1.25rem 7rem;
    box-sizing: border-box;
  }

  .footer-wrap {
    bottom: calc(0.5rem + env(safe-area-inset-bottom, 0px));
    left: 0.5rem;
    right: 0.5rem;
    width: auto;
  }
}

@media (max-width: 768px) {
  .wrap {
    min-height: calc(100vh - 10rem);
    height: auto;
    width: 100vw;
    padding: 1.75rem 1rem 7rem;
    box-sizing: border-box;
  }

  .footer-hide {
    .wrap {
      height: calc(100vh - 2rem) !important;
    }

    .footer-wrap {
      bottom: calc(-8rem + env(safe-area-inset-bottom, 0px));
    }
  }

  .footer-wrap {
    bottom: calc(0.5rem + env(safe-area-inset-bottom, 0px));
    left: 0.5rem;
    right: 0.5rem;
    width: auto;
  }
}

// 超小屏幕适配
@media (max-width: 480px) {
  .wrap {
    height: auto;
    min-height: calc(100vh - 6rem);
    padding: 1.25rem 0.75rem 6.5rem;
  }

  .footer-hide {
    .wrap {
      height: calc(100vh - 1.5rem) !important;
    }

    .footer-wrap {
      bottom: calc(-7rem + env(safe-area-inset-bottom, 0px));
    }
  }

  .footer-wrap {
    bottom: calc(0.3rem + env(safe-area-inset-bottom, 0px));
    left: 0.3rem;
    right: 0.3rem;
  }

  .panel-wrap {
    padding: 0.5rem;
    left: 0 !important;
    right: 0 !important;
  }
}
</style>
