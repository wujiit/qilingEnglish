<script setup lang="ts">
import { BaseIcon, ToastComponent } from '@/base'
import Logo from '@/components/Logo.vue'
import IeDialog from '@/components/dialog/IeDialog.vue'
import useTheme from '@/core/hooks/theme.ts'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import { useSettingStore } from '@/core/stores/setting.ts'
import { ShortcutKey } from '@/core/types/enum.ts'
import { onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import 'vue-virtual-scroller/dist/vue-virtual-scroller.css'
import { useInit } from '@/core/composables/useInit.ts'
import { useI18n } from 'vue-i18n'
import { Supabase } from '@/core/utils/supabase.ts'
import MiniProgram from '@/components/MiniProgram.vue'
import WordCollectPopover from '@/components/word/WordCollectPopover.vue'
import { useUserStore } from '@/core/stores/user'
import { useAccountSync } from '@/core/composables/useAccountSync'
import AuthModal from '@/components/dialog/AuthModal.vue'
import WordSearchModal from '@/components/word/WordSearchModal.vue'
import { openWordSearch } from '@/core/hooks/useWordSearch'
import { useSystemSettings } from '@/core/composables/useSystemSettings'

const router = useRouter()
const { toggleTheme, getTheme, setTheme } = useTheme()
const runtimeStore = useRuntimeStore()
const settingStore = useSettingStore()
const userStore = useUserStore()
const showUserMenu = ref(false)
const userDropdownRef = ref<HTMLElement | null>(null)

function toggleUserMenu() {
  showUserMenu.value = !showUserMenu.value
}

function handleGlobalClick(e: MouseEvent) {
  if (userDropdownRef.value && !userDropdownRef.value.contains(e.target as Node)) {
    showUserMenu.value = false
  }
}

onMounted(() => {
  document.addEventListener('click', handleGlobalClick)
})

onUnmounted(() => {
  document.removeEventListener('click', handleGlobalClick)
})
const accountSync = useAccountSync()
const { settings: systemSettings, fetchSettings: fetchSystemSettings } = useSystemSettings()
let expand = $ref(true)
const init = useInit()

function toggleExpand(n: boolean) {
  expand = n
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--aside-width', n ? '14rem' : '4.5rem')
  }
}

watch(
  [() => settingStore.load, () => settingStore.sideExpand],
  ([loaded, sideExpand]) => {
    if (loaded) {
      toggleExpand(sideExpand !== false)
      setTheme(settingStore.theme)
    }
  },
  { immediate: true }
)

watch(
  () => settingStore.theme,
  n => {
    setTheme(n)
  }
)

const { locales, setLocale } = useI18n()
const route = useRoute()

const activeNavMenuItems = computed(() => {
  const items = systemSettings.value.site_navigation || []
  return items
    .filter(item => {
      if (item.enabled === false) return false
      if (item.id === 'dictionary' && !systemSettings.value.ecdict_search_enabled) return false
      return true
    })
    .sort((a, b) => (a.sort || 0) - (b.sort || 0))
})

function isNavActive(url: string) {
  if (!url) return false
  if (url === '/') return route.path === '/'
  return route.path === url || route.path.startsWith(url + '/') || route.path.startsWith(url + '?')
}

function handleNavClick(item: { url: string; target?: string }) {
  if (!item.url) return
  if (item.url.startsWith('http')) {
    if (item.target === '_self') {
      window.location.href = item.url
    } else {
      window.open(item.url, '_blank')
    }
    return
  }
  router.push(item.url)
}

const showIcon = computed(() => {
  const p = route.path || ''
  const baseRoutes = [
    '/',
    '/words',
    '/phonics',
    '/articles',
    '/grammar',
    '/dictionary',
    '/setting',
    '/help',
    '/doc',
    '/feedback',
    '/user',
    '/dict-list',
    '/book-list',
    '/dict',
    '/about',
    '/terms',
    '/privacy',
    '/copyright',
    '/contact',
  ]
  const navRoutes = (systemSettings.value.site_navigation || [])
    .map(item => item.url)
    .filter(url => url && url.startsWith('/'))
  const allRoutes = [...baseRoutes, ...navRoutes]
  return allRoutes.some(item => p === item || p.startsWith(item + '/') || p.startsWith(item + '?'))
})

const showFooter = computed(() => {
  return !route.path?.includes('/practice') && !route.path?.includes('/typing')
})

const userDisplayName = computed(() => {
  const name = userStore.userInfo?.nickname || userStore.userInfo?.username || '用户'
  return name.replace(/学员/g, '用户')
})

const userInitial = computed(() => {
  return (userDisplayName.value[0] || '用').toUpperCase()
})

const systemBeian = ref({
  site_name: '记词猫',
  icp_beian: '渝ICP备19015770号-3',
  icp_beian_url: 'https://beian.miit.gov.cn/',
  police_beian: '渝公网安备 50024002000094号',
  police_beian_code: '50024002000094',
  police_beian_url: 'http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=50024002000094',
})

const announcement = ref<{ enabled: boolean; content: string; type: string } | null>(null)
const announcementDismissed = ref(false)

async function fetchAnnouncement() {
  try {
    const res = await fetch('/api/system/settings')
    if (res.ok) {
      const data = await res.json()
      if (data.code === 200 && data.data) {
        if (data.data.web_registration_enabled !== undefined) {
          userStore.webRegistrationEnabled = data.data.web_registration_enabled !== false
        }
        if (data.data.resource_base_url !== undefined) {
          setResourceBaseUrl(data.data.resource_base_url || '')
        }
        if (data.data.icp_beian) systemBeian.value.icp_beian = data.data.icp_beian
        if (data.data.icp_beian_url) systemBeian.value.icp_beian_url = data.data.icp_beian_url
        if (data.data.police_beian) systemBeian.value.police_beian = data.data.police_beian
        if (data.data.police_beian_code) systemBeian.value.police_beian_code = data.data.police_beian_code
        if (data.data.police_beian_url) systemBeian.value.police_beian_url = data.data.police_beian_url
        if (data.data.site_name) systemBeian.value.site_name = data.data.site_name
        if (data.data?.announcement_enabled && data.data?.announcement_content) {
          announcement.value = {
            enabled: true,
            content: data.data.announcement_content,
            type: data.data.announcement_type || 'info',
          }
          const dismissed = localStorage.getItem('tw_dismissed_announcement')
          if (dismissed === data.data.announcement_content) {
            announcementDismissed.value = true
          }
        }
      }
    }
  } catch (e) {
    // 静默降级
  }
}

function dismissAnnouncement() {
  announcementDismissed.value = true
  if (announcement.value?.content) {
    localStorage.setItem('tw_dismissed_announcement', announcement.value.content)
  }
}

onMounted(() => {
  toggleExpand(settingStore.sideExpand !== false)
  init()
  fetchAnnouncement()
  fetchSystemSettings()
  window.umami?.track('sync', { check: Supabase.check() })
})

function onMouseEnter() {
  if (typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    if (!settingStore.sideExpand) {
      toggleExpand(true)
    }
  }
}

function onMouseLeave() {
  if (typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    if (!settingStore.sideExpand) {
      toggleExpand(false)
    }
  }
}
</script>

<template>
  <div class="layout anim">
    <!--    第一个aside 占位用-->
    <div class="aside space"></div>
    <div class="aside fixed" :class="!expand && 'hidden-span'" @mouseenter="onMouseEnter" @mouseleave="onMouseLeave">
      <div class="top p-4">
        <div class="flex justify-between items-center mb-3">
          <Logo v-if="expand" />
          <div
            v-else
            class="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-sm shadow-sm mx-auto select-none"
            title="记词猫"
          >
            {{ (systemSettings.site_name || '记')[0] }}
          </div>
          <BaseIcon
            v-if="expand"
            class="transform-scale-80 border border-1 border-solid border-gray"
            @click="settingStore.sideExpand = !settingStore.sideExpand"
          >
            <IconFluentPin24Filled
              v-if="settingStore.sideExpand"
              class="flex-shrink-0 -transform-rotate-45 color-gray"
            />
            <IconFluentPin20Regular v-else class="flex-shrink-0 -transform-rotate-45" />
          </BaseIcon>
        </div>
        <NuxtLink
          v-for="item in activeNavMenuItems"
          :key="item.id"
          :to="item.url"
          :target="item.target || '_self'"
          class="row"
        >
          <template v-if="item.icon === 'words' || item.id === 'words'">
            <IconFluentTextUnderlineDouble20Regular />
          </template>
          <template v-else-if="item.icon === 'phonics' || item.id === 'phonics'">
            <IconFluentSpeaker20Regular />
          </template>
          <template v-else-if="item.icon === 'articles' || item.id === 'articles'">
            <IconFluentBookLetter20Regular />
          </template>
          <template v-else-if="item.icon === 'grammar' || item.id === 'grammar'">
            <IconFluentDiagram20Regular />
          </template>
          <template v-else-if="item.icon === 'dictionary' || item.id === 'dictionary'">
            <IconFluentSearch20Regular />
          </template>
          <template v-else-if="item.icon === 'feedback' || item.id === 'feedback'">
            <IconFluentCommentEdit20Regular />
          </template>
          <template v-else-if="item.icon === 'doc' || item.id === 'doc'">
            <IconFluentDocument20Regular />
          </template>
          <template v-else-if="item.icon === 'help' || item.id === 'help'">
            <IconFluentQuestionCircle20Regular />
          </template>
          <template v-else-if="item.icon === 'user' || item.id === 'user'">
            <IconFluentPerson20Regular />
          </template>
          <template v-else-if="item.icon === 'home' || item.id === 'home'">
            <IconFluentHome20Regular />
          </template>
          <template v-else>
            <IconFluentDocument20Regular />
          </template>

          <span>{{ item.name }}</span>
          <span
            v-if="item.badge"
            class="ml-auto px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white leading-none scale-90"
          >
            {{ item.badge }}
          </span>
        </NuxtLink>
      </div>
      <div class="px-4 pb-2 border-0 border-t-1 border-solid border-[var(--color-line)]">
        <NuxtLink to="/setting" class="row">
          <IconFluentSettings20Regular />
          <span>{{ $t('setting') }}</span>
          
        </NuxtLink>
      </div>
    </div>

    <!-- 移动端顶部菜单栏 (全套适配手机与触屏) -->
    <div class="mobile-top-nav">
      <!-- 移动端顶部快捷操作栏：品牌 + 查词 + 主题 + 用户 -->
      <div class="flex items-center justify-between px-3 pt-2 pb-1.5 border-0 border-b border-solid border-[var(--color-item-border)] bg-[var(--color-second)]">
        <div class="flex items-center gap-1.5 cursor-pointer select-none" @click="router.push('/')">
          <Logo class="transform-scale-85 origin-left" />
        </div>
        <div class="flex items-center gap-2">
          <!-- 移动端查词 -->
          <button
            v-if="systemSettings.ecdict_search_enabled"
            type="button"
            class="w-7 h-7 rounded-full center bg-[var(--color-fourth)] text-[var(--color-main-text)] border-none cursor-pointer transition active:scale-95"
            title="词典查询"
            @click="openWordSearch()"
          >
            <IconFluentSearch20Regular class="w-4 h-4 text-indigo-500" />
          </button>

          <!-- 移动端主题切换 -->
          <button
            type="button"
            class="w-7 h-7 rounded-full center bg-[var(--color-fourth)] text-[var(--color-main-text)] border-none cursor-pointer transition active:scale-95"
            :title="$t('toggle_theme')"
            @click="toggleTheme"
          >
            <IconFluentWeatherMoon16Regular v-if="getTheme() === 'light'" class="w-4 h-4" />
            <IconFluentWeatherSunny16Regular v-else class="w-4 h-4 text-amber-400" />
          </button>

          <!-- 移动端登录/用户头像 -->
          <button
            v-if="!userStore.isLoggedIn"
            type="button"
            class="px-2.5 py-1 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold border-none cursor-pointer shadow-xs active:scale-95"
            @click="userStore.openLogin()"
          >
            {{ $t('login') }}
          </button>
          <div
            v-else
            class="w-7 h-7 rounded-full bg-indigo-600 text-white center text-xs font-bold cursor-pointer shadow-xs active:scale-95"
            @click="router.push('/user')"
          >
            {{ ((userStore.userInfo?.nickname || userStore.userInfo?.username || '用').replace(/学员/g, '用户'))[0].toUpperCase() }}
          </div>
        </div>
      </div>

      <!-- 移动端主导航标签 (后台全动态驱动) -->
      <div class="nav-items">
        <div class="nav-item" @click="router.push('/')" :class="{ active: route.path === '/' }">
          <IconFluentHome20Regular />
          <span>{{ $t('home_page') }}</span>
        </div>
        <div
          v-for="item in activeNavMenuItems"
          :key="item.id"
          class="nav-item"
          :class="{ active: isNavActive(item.url) }"
          @click="handleNavClick(item)"
        >
          <template v-if="item.icon === 'words' || item.id === 'words'">
            <IconFluentTextUnderlineDouble20Regular />
          </template>
          <template v-else-if="item.icon === 'phonics' || item.id === 'phonics'">
            <IconFluentSpeaker20Regular />
          </template>
          <template v-else-if="item.icon === 'articles' || item.id === 'articles'">
            <IconFluentBookLetter20Regular />
          </template>
          <template v-else-if="item.icon === 'grammar' || item.id === 'grammar'">
            <IconFluentDiagram20Regular />
          </template>
          <template v-else-if="item.icon === 'dictionary' || item.id === 'dictionary'">
            <IconFluentSearch20Regular />
          </template>
          <template v-else-if="item.icon === 'feedback' || item.id === 'feedback'">
            <IconFluentCommentEdit20Regular />
          </template>
          <template v-else-if="item.icon === 'doc' || item.id === 'doc'">
            <IconFluentDocument20Regular />
          </template>
          <template v-else-if="item.icon === 'help' || item.id === 'help'">
            <IconFluentQuestionCircle20Regular />
          </template>
          <template v-else-if="item.icon === 'user' || item.id === 'user'">
            <IconFluentPerson20Regular />
          </template>
          <template v-else>
            <IconFluentDocument20Regular />
          </template>

          <span>{{ item.name }}</span>
          <span
            v-if="item.badge"
            class="ml-0.5 px-1 py-0.2 rounded-full text-[9px] font-bold bg-rose-500 text-white leading-none scale-85"
          >
            {{ item.badge }}
          </span>
        </div>
        <div class="nav-item" @click="router.push('/setting')" :class="{ active: route.path === '/setting' }">
          <IconFluentSettings20Regular />
          <span>{{ $t('setting') }}</span>
        </div>
      </div>
    </div>

    <IeDialog />

    <div class="flex-1 relative main-content overflow-x-hidden flex flex-col min-h-screen">
      <!-- 全站置顶横幅公告 -->
      <div
        v-if="announcement && announcement.enabled && !announcementDismissed"
        :class="[
          'px-4 py-2 text-xs flex items-center justify-between transition-all z-30 sticky top-0 backdrop-blur-md border-b',
          announcement.type === 'warning'
            ? 'bg-amber-500/15 border-amber-500/30 text-amber-900 dark:text-amber-200'
            : announcement.type === 'success'
            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
            : 'bg-indigo-500/15 border-indigo-500/30 text-indigo-900 dark:text-indigo-200'
        ]"
      >
        <div class="flex items-center gap-2 max-w-4xl mx-auto flex-1 pr-4">
          <span class="text-sm shrink-0">📢</span>
          <span class="leading-normal">{{ announcement.content }}</span>
        </div>
        <button
          @click="dismissAnnouncement"
          class="text-slate-400 hover:text-slate-700 dark:hover:text-white text-xs px-2 py-0.5 rounded cursor-pointer shrink-0 border-none bg-transparent"
          title="关闭本条公告"
        >
          ✕
        </button>
      </div>
      
            <!-- 桌面端与平板全局顶栏（常驻文档流，独立 scoped 样式，小屏/窄屏自适应） -->
      <header v-if="showIcon" class="desktop-top-header">
        <!-- 词典速查 / 搜索按钮 -->
        <button
          v-if="systemSettings.ecdict_search_enabled"
          type="button"
          class="search-btn-header"
          title="词典查词 (Ctrl+K)"
          @click="openWordSearch()"
        >
          <IconFluentSearch20Regular class="w-4 h-4 text-indigo-500 shrink-0" />
          <span>查词</span>
          <span class="ctrl-k-badge hidden sm:inline">Ctrl K</span>
        </button>

        <!-- 用户登录 / 状态 -->
        <template v-if="!userStore.isLoggedIn">
          <button
            type="button"
            class="login-btn-header"
            @click="userStore.openLogin()"
          >
            <IconFluentPerson20Regular class="w-4 h-4 shrink-0" />
            <span>{{ $t('login') }}</span>
          </button>
        </template>
        <template v-else>
          <div class="relative shrink-0" ref="userDropdownRef">
            <button
              type="button"
              class="user-btn-header"
              @click.stop="toggleUserMenu"
            >
              <span class="user-avatar-badge">
                {{ userInitial }}
              </span>
              <span class="max-w-[70px] truncate">{{ userDisplayName }}</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" :class="showUserMenu ? 'rotate-180' : ''" class="transition-transform duration-200 shrink-0">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            <!-- Dropdown -->
            <div
              v-if="showUserMenu"
              class="absolute right-0 top-full mt-2 w-48 p-1.5 rounded-2xl bg-[var(--color-second,#fff)] border border-solid border-[var(--color-item-border,#e2e8f0)] shadow-2xl overflow-hidden z-50 transition-all duration-150"
            >
              <div class="px-3 py-2 text-[11px] text-slate-400 border-0 border-b border-solid border-[var(--color-item-border)] mb-1 truncate font-mono">
                已登录: {{ userStore.userInfo?.username }}
              </div>
              <NuxtLink
                to="/user"
                class="w-full box-border flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-main-text)] hover:bg-indigo-500/10 hover:text-indigo-600 rounded-xl no-underline transition-colors"
                @click="showUserMenu = false"
              >
                <IconFluentPerson20Regular class="w-4 h-4 text-indigo-500 shrink-0" />
                <span>个人用户中心</span>
              </NuxtLink>
              <a
                v-if="userStore.userInfo?.role === 'admin'"
                href="/admin"
                target="_blank"
                class="w-full box-border flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-main-text)] hover:bg-indigo-500/10 hover:text-indigo-600 rounded-xl no-underline transition-colors"
                @click="showUserMenu = false"
              >
                <IconFluentSettings20Regular class="w-4 h-4 text-indigo-500 shrink-0" />
                <span>后台管理中心</span>
              </a>
              <div class="border-0 border-t border-solid border-[var(--color-item-border)] my-1"></div>
              <button
                type="button"
                class="w-full box-border flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl cursor-pointer border-none bg-transparent transition-colors text-left"
                @click="userStore.logout(); showUserMenu = false"
              >
                <svg class="w-4 h-4 text-rose-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
                <span>退出登录</span>
              </button>
            </div>
          </div>
        </template>

        <MiniProgram v-if="settingStore.load && !settingStore.first" />

        <div class="relative group">
          <BaseIcon>
            <IconPhTranslate />
          </BaseIcon>
          <div
            class="space-y-2 pt-2 absolute z-2 right-0 opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all duration-150 pointer-events-none group-hover:pointer-events-auto"
          >
            <div class="card mb-2 py-4 px-6 space-y-3">
              <div v-for="locale in locales" @click="setLocale(locale.code)" class="w-full cp break-keep black-link">
                {{ locale.name }}
              </div>
            </div>
          </div>
        </div>

        <BaseIcon
          :title="`${$t('toggle_theme')}(${settingStore.shortcutKeyMap[ShortcutKey.ToggleTheme]})`"
          @click="toggleTheme"
        >
          <IconFluentWeatherMoon16Regular v-if="getTheme() === 'light'" />
          <IconFluentWeatherSunny16Regular v-else />
        </BaseIcon>
      </header>

      <!--      <slot></slot>-->
      <router-view class="flex-1"></router-view>

      <!-- 全站底部备案与服务信息 -->
      <AppFooter v-if="showFooter" />
    </div>
    <WordCollectPopover />
    <AuthModal />
    <WordSearchModal />
  </div>
</template>

<style scoped lang="scss">
.layout {
  width: 100%;
  height: 100%;
  display: flex;
  background: var(--color-primary);
}

.aside {
  background: var(--color-second);
  height: 100vh;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-shadow: rgb(0 0 0 / 3%) 0px 0px 12px 0px;
  width: var(--aside-width);
  transition: all 0.3s;
  z-index: 2;
  overflow: hidden;

  &.fixed {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    height: 100vh;
    z-index: 100;
  }

  &.hidden-span {
    span {
      opacity: 0;
    }
  }
  .row {
    @apply cp rounded-md text p-2 my-2 flex items-center gap-2 relative shrink-0 hover:bg-fourth;
    transition: all 0.5s;
    color: var(--color-main-text);

    &.router-link-active {
      background: var(--color-fourth);
    }

    svg {
      @apply shrink-0 text-lg;
    }
    span {
      @apply shrink-0;
    }
  }
}

// 移动端顶部菜单栏 (全套适配手机与小屏触屏)
.mobile-top-nav {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  background: var(--color-second);
  border-bottom: 1px solid var(--color-item-border);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
  z-index: 1000;
  transition: all 0.25s ease;
  backdrop-filter: blur(12px);

  .nav-items {
    display: flex;
    justify-content: space-around;
    padding: 0.25rem 0.5rem;

    .nav-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 0.2rem 0.35rem;
      cursor: pointer;
      transition: all 0.2s;
      min-height: 40px;
      min-width: 44px;
      justify-content: center;
      position: relative;
      border-radius: 0.5rem;

      svg {
        font-size: 1.2rem;
        margin-bottom: 0.1rem;
        color: var(--color-main-text);
        opacity: 0.85;
      }

      span {
        font-size: 0.72rem;
        font-weight: 500;
        color: var(--color-main-text);
        text-align: center;
        white-space: nowrap;
      }

      &.active {
        background: rgba(99, 102, 241, 0.08);

        svg,
        span {
          color: var(--color-select-bg, #6366f1);
          font-weight: 700;
          opacity: 1;
        }
      }

      &:active {
        transform: scale(0.95);
      }
    }
  }
}

.main-content {
  // 移动端与竖屏平板时为主内容区域添加充足顶部内边距，确保绝不被顶部固定菜单栏遮挡，且预留 28px+ 呼吸空间
  @media (max-width: 768px) {
    padding-top: calc(var(--mobile-nav-height, 94px) + 1.75rem) !important;
  }
}

// 移动端隐藏左侧菜单栏
@media (max-width: 768px) {
  .aside {
    display: none;
  }

  .aside.space {
    display: none;
  }

  .main-content {
    width: 100%;
    margin-left: 0;
  }
}

// 仅触屏平板专属优化 (iPad 等触屏无鼠标设备 769px ~ 1024px 保持精炼图标导轨)
@media (hover: none) and (pointer: coarse) and (min-width: 769px) and (max-width: 1024px) {
  :root {
    --aside-width: 4.5rem !important;
  }

  .aside {
    width: 4.5rem !important;

    span {
      display: none !important;
    }

    .top {
      padding: 1rem 0.35rem !important;

      .flex.justify-between {
        justify-content: center;
        .base-icon {
          display: none;
        }
      }
    }

    .row {
      justify-content: center !important;
      padding: 0.65rem 0 !important;
      margin: 0.35rem 0.4rem !important;
      border-radius: 0.75rem;

      svg {
        margin: 0 !important;
        font-size: 1.35rem;
      }
    }
  }

  .aside.space {
    width: 4.5rem !important;
  }

  .main-content {
    width: calc(100% - 4.5rem) !important;
    margin-left: 0;
  }
}

// 桌面端隐藏移动端顶部菜单栏
@media (min-width: 769px) {
  .mobile-top-nav {
    display: none;
  }
}

// 桌面与平板全局顶栏标准样式 (常驻文档流，绝不遮挡下层主卡片)
.desktop-top-header {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 0.5rem 1.5rem;
  border-bottom: 1px solid var(--color-line);
  background: var(--color-second);
  z-index: 10;
  flex-shrink: 0;
  gap: 0.5rem;
  box-sizing: border-box;
  width: 100%;
  min-height: 48px;
}

.search-btn-header {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.375rem 0.625rem;
  border-radius: 0.75rem;
  border: 1px solid var(--color-item-border);
  background: var(--bg-card-primary, #fff);
  color: var(--color-main-text);
  font-size: 0.75rem;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
  transition: all 0.15s ease;

  &:hover {
    border-color: #6366f1;
    color: #6366f1;
  }

  .ctrl-k-badge {
    font-size: 0.625rem;
    color: #94a3b8;
    background: #f1f5f9;
    padding: 0.05rem 0.25rem;
    border-radius: 0.25rem;
    font-family: monospace;
    border: 1px solid #e2e8f0;
  }
}

.login-btn-header {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.375rem 0.75rem;
  border-radius: 0.75rem;
  font-weight: 600;
  font-size: 0.75rem;
  color: #fff;
  background-color: #4f46e5;
  border: none;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
  flex-shrink: 0;
  box-shadow: 0 1px 2px rgba(79, 70, 229, 0.2);

  &:hover {
    background-color: #4338ca;
  }
  &:active {
    transform: scale(0.96);
  }
}

.user-btn-header {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.375rem 0.625rem;
  border-radius: 0.75rem;
  border: 1px solid var(--color-item-border);
  background: var(--bg-card-primary, #fff);
  color: var(--color-main-text);
  font-size: 0.75rem;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: all 0.15s ease;

  &:hover {
    border-color: #6366f1;
  }
}

.user-avatar-badge {
  width: 1.25rem;
  height: 1.25rem;
  border-radius: 9999px;
  background-color: #4f46e5;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.625rem;
  font-weight: 700;
  flex-shrink: 0;
}

@media (max-width: 768px) {
  .desktop-top-header {
    display: none !important;
  }
}
</style>
