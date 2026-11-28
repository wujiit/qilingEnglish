<script setup lang="ts">
import { APP_NAME, DICT_LIST, GITHUB } from '@/core/config/env.ts'
import { BaseIcon } from '@/base'
import { usePlayBeep, usePlayCorrect, usePlayKeyboardAudio } from '@/core/hooks/sound.ts'
import { useUserStore } from '@/core/stores/user'
import { useAccountSync } from '@/core/composables/useAccountSync'
import AuthModal from '@/components/dialog/AuthModal.vue'
import WordSearchModal from '@/components/word/WordSearchModal.vue'
import { openWordSearch } from '@/core/hooks/useWordSearch'
import AppFooter from '@/components/AppFooter.vue'
import NewbieGuide, { type GuideStep } from '@/components/common/NewbieGuide.vue'
import { useSystemSettings } from '@/core/composables/useSystemSettings'
import { useFetch } from '@vueuse/core'
import { resourceWrap } from '@/core/utils'

import defaultWordList from '~~/public/list/word.json'

definePageMeta({ layout: 'empty' })

const userStore = useUserStore()
const { settings: systemSettings, announcementDismissed, fetchSettings, dismissAnnouncement } = useSystemSettings()
const showUserMenu = ref(false)
const userDropdownRef = ref<HTMLElement | null>(null)
const activeHubTab = ref<'en' | 'ja' | 'ko'>('en')

// 💡 Web 端首页交互式新人学习指引配置
const showIndexGuide = ref(false)
const indexGuideSteps: GuideStep[] = [
  {
    target: '#hero-demo-box',
    tag: '核心特色',
    title: '全键盘肌肉记忆跟打',
    desc: '无需点击输入框，直接敲击键盘输入！敲错时按键抖动发红，敲对时变绿，并伴随机械键盘清脆轴体音效。',
    radius: 20,
    padding: 12,
    placement: 'bottom',
  },
  {
    target: '#hero-dict-hub',
    tag: '多语词库',
    title: '英语 / 日语 / 韩语 多语种词库',
    desc: '涵盖小学、中考、高考、大学四六级、考研与雅思托福，日韩专区支持假名平片消除与四十音积木拼字。',
    radius: 20,
    padding: 12,
    placement: 'top',
  },
  {
    target: '#hero-search-btn',
    tag: '快捷查词',
    title: '随身英汉大词典 (Ctrl+K)',
    desc: '按 Ctrl+K 或点击查词按钮，中英双向即时速查，支持真人原声点读与同根词构词拆解。',
    radius: 14,
    padding: 6,
    placement: 'bottom',
  },
  {
    target: '#hero-user-btn',
    tag: '全端同步',
    title: '登录账号，连接微信小程序',
    desc: '支持账号登录与微信绑定，背词进度、错词本与打卡天数在电脑端与微信小程序全自动实时同步！',
    radius: 14,
    padding: 6,
    placement: 'bottom',
  },
]

// ── 动态词库引擎：打通后台，绝不硬编码，后台开关与增删即时联动 ──
const liveDictList = ref<any[]>([])

async function fetchLiveDicts() {
  try {
    const res = await fetch('/api/dict/list')
    if (res.ok) {
      const json = await res.json()
      if (json.code === 200 && Array.isArray(json.data?.list)) {
        liveDictList.value = json.data.list.filter((d: any) => !d.hidden)
        return
      }
    }
  } catch {}

  try {
    const res = await fetch(resourceWrap(DICT_LIST.WORD.ALL, Date.now()))
    if (res.ok) {
      const arr = await res.json()
      if (Array.isArray(arr)) {
        liveDictList.value = arr.filter((d: any) => !d.hidden)
      }
    }
  } catch {}
}

const allVisibleDicts = computed(() => {
  if (liveDictList.value.length > 0) {
    return liveDictList.value.filter((d: any) => !d.hidden)
  }
  const base = Array.isArray(defaultWordList) ? defaultWordList : []
  return base.filter((d: any) => !d.hidden)
})

const totalDictCount = computed(() => {
  return allVisibleDicts.value.length
})

const enDicts = computed(() => {
  return allVisibleDicts.value.filter(
    (d: any) => (d.language === 'en' || !d.language) && !d.category?.includes('日') && !d.category?.includes('韩')
  )
})

const jaDicts = computed(() => {
  return allVisibleDicts.value.filter(
    (d: any) => d.language === 'ja' || d.category?.includes('日')
  )
})

const koDicts = computed(() => {
  return allVisibleDicts.value.filter(
    (d: any) => d.language === 'ko' || d.category?.includes('韩')
  )
})

function getDisplayCards(list: any[], max = 8) {
  const sorted = [...list].sort((a, b) => {
    if (!!b.recommended !== !!a.recommended) {
      return (b.recommended ? 1 : 0) - (a.recommended ? 1 : 0)
    }
    return (Number(a.id) || 0) - (Number(b.id) || 0)
  })
  return sorted.slice(0, max).map((d: any) => ({
    id: d.id,
    title: d.name,
    tag: (Array.isArray(d.tags) && d.tags[0]) || d.category || '核心词库',
    count: `${d.length || d.count || 0} 词`,
    desc: d.description || `${d.name}，支持全键盘击键肌肉记忆训练。`,
    phonetic: (typeof d.firstWord === 'object' && d.firstWord !== null ? (d.firstWord.phonetic || d.firstWord.word) : d.firstWord)
      ? `/ ${typeof d.firstWord === 'object' && d.firstWord !== null ? (d.firstWord.phonetic || d.firstWord.word) : d.firstWord} /`
      : `/ ${d.enName || d.id} /`,
    link: `/practice-words/${d.id}`,
  }))
}

const enCards = computed(() => getDisplayCards(enDicts.value, 8))
const jaCards = computed(() => getDisplayCards(jaDicts.value, 8))
const koCards = computed(() => getDisplayCards(koDicts.value, 8))

const activeCards = computed(() => {
  if (activeHubTab.value === 'ja') return jaCards.value
  if (activeHubTab.value === 'ko') return koCards.value
  return enCards.value
})

watch(
  [enDicts, jaDicts, koDicts],
  ([en, ja, ko]) => {
    if (activeHubTab.value === 'en' && !en.length) {
      if (ja.length) activeHubTab.value = 'ja'
      else if (ko.length) activeHubTab.value = 'ko'
    } else if (activeHubTab.value === 'ja' && !ja.length) {
      if (en.length) activeHubTab.value = 'en'
      else if (ko.length) activeHubTab.value = 'ko'
    } else if (activeHubTab.value === 'ko' && !ko.length) {
      if (en.length) activeHubTab.value = 'en'
      else if (ja.length) activeHubTab.value = 'ja'
    }
  },
  { immediate: true }
)

function toggleUserMenu() {
  showUserMenu.value = !showUserMenu.value
}

function handleGlobalClick(e: MouseEvent) {
  if (userDropdownRef.value && !userDropdownRef.value.contains(e.target as Node)) {
    showUserMenu.value = false
  }
}

const accountSync = useAccountSync()

const { t } = useI18n()

// ── 首屏打字 Demo（PC 端，轻量自包含，支持自动模拟跟打演示 + 随时键盘实操接管）──
const demoWords = $computed(() => [
  {
    word: 'persevere',
    phonetic: '/ˌpɜːrsɪˈvɪər/',
    trans: t('demo_word_persevere_trans'),
    examples: [
      { en: 'You must persevere if you want to succeed.', zh: t('demo_word_persevere_ex1') },
      { en: 'She persevered through years of hardship.', zh: t('demo_word_persevere_ex2') },
    ],
  },
  {
    word: 'eloquent',
    phonetic: '/ˈeləkwənt/',
    trans: t('demo_word_eloquent_trans'),
    examples: [
      { en: 'He gave an eloquent speech at the ceremony.', zh: t('demo_word_eloquent_ex1') },
      { en: 'Her eloquent writing moved the audience deeply.', zh: t('demo_word_eloquent_ex2') },
    ],
  },
  {
    word: 'diligent',
    phonetic: '/ˈdɪlɪdʒənt/',
    trans: t('demo_word_diligent_trans'),
    examples: [
      { en: 'A diligent student always finishes homework on time.', zh: t('demo_word_diligent_ex1') },
      { en: 'He was diligent in his research and rarely took breaks.', zh: t('demo_word_diligent_ex2') },
    ],
  },
  {
    word: 'profound',
    phonetic: '/prəˈfaʊnd/',
    trans: t('demo_word_profound_trans'),
    examples: [
      { en: 'Reading widely has a profound effect on vocabulary.', zh: t('demo_word_profound_ex1') },
      { en: 'The discovery had a profound impact on modern science.', zh: t('demo_word_profound_ex2') },
    ],
  },
])
let demoIdx = $ref(0)
let demoInput = $ref('')
let demoWrong = $ref('')
let demoDone = $ref(false)
let demoShake = $ref(false)
let demoFocused = $ref(false)
let autoPlaying = $ref(true)

let autoPlayTimer: any = null
let autoResumeTimer: any = null

const demoWord = $computed(() => demoWords[demoIdx])
const demoRemain = $computed(() => demoWord.word.slice(demoInput.length + demoWrong.length))

function clearAutoTimers() {
  if (autoPlayTimer) {
    clearTimeout(autoPlayTimer)
    autoPlayTimer = null
  }
  if (autoResumeTimer) {
    clearTimeout(autoResumeTimer)
    autoResumeTimer = null
  }
}

function stopAutoPlay() {
  autoPlaying = false
  clearAutoTimers()
}

function stepAutoPlay() {
  if (!autoPlaying || demoFocused) return

  const target = demoWord.word
  if (demoInput.length < target.length) {
    // 模拟逐字敲击键入
    demoInput += target[demoInput.length]
    demoWrong = ''
    if (demoInput.length === target.length) {
      // 单词跟打完成
      demoDone = true
      // 停留展示释义与例句 1.8 秒后自动进入下一词
      autoPlayTimer = setTimeout(() => {
        if (!autoPlaying || demoFocused) return
        demoNextWord()
        autoPlayTimer = setTimeout(stepAutoPlay, 450)
      }, 1800)
      return
    }
    // 拟真打字节奏 (130ms ~ 210ms 随机轻微浮动)
    const strokeDelay = 130 + Math.floor(Math.random() * 80)
    autoPlayTimer = setTimeout(stepAutoPlay, strokeDelay)
  }
}

function startAutoPlay(delay = 600) {
  clearAutoTimers()
  autoPlaying = true
  autoPlayTimer = setTimeout(() => {
    stepAutoPlay()
  }, delay)
}

function demoNextWord() {
  demoDone = false
  demoInput = ''
  demoWrong = ''
  demoIdx = (demoIdx + 1) % demoWords.length
}

function onDemoFocus() {
  demoFocused = true
  stopAutoPlay()
}

function onDemoBlur() {
  demoFocused = false
  clearAutoTimers()
  // 失焦 3.5 秒后自动恢复循环演示
  autoResumeTimer = setTimeout(() => {
    if (!demoFocused) {
      if (demoDone) {
        demoNextWord()
      }
      startAutoPlay(300)
    }
  }, 3500)
}

function onDemoKey(e: KeyboardEvent) {
  stopAutoPlay()
  demoFocused = true
  if (demoDone) {
    if (e.code === 'Space') {
      e.preventDefault()
      demoNextWord()
    }
    return
  }
  if (e.key.length !== 1) return
  e.preventDefault()
  const target = demoWord.word
  const pos = demoInput.length
  if (demoWrong) return
  if (e.key.toLowerCase() === target[pos].toLowerCase()) {
    demoInput += e.key
    demoWrong = ''
    playDemoKeyboard()
    if (demoInput.length === target.length) {
      demoDone = true
      playDemoCorrect()
    }
  } else {
    demoWrong = e.key
    demoShake = true
    playDemoBeep()
    setTimeout(() => {
      demoWrong = ''
      demoShake = false
    }, 500)
  }
}

function onDemoBackspace(e: KeyboardEvent) {
  stopAutoPlay()
  if (e.code === 'Backspace') {
    e.preventDefault()
    if (demoWrong) {
      demoWrong = ''
      return
    }
    demoInput = demoInput.slice(0, -1)
  }
}

const demoCardRef = $ref<HTMLElement | null>(null)

function focusDemoCard() {
  demoCardRef?.focus()
}

const playDemoKeyboard = usePlayKeyboardAudio()
const playDemoBeep = usePlayBeep()
const playDemoCorrect = usePlayCorrect()

let mobileMenuOpen = $ref(false)

onMounted(() => {
  document.addEventListener('click', handleGlobalClick)
  userStore.init()
  fetchSettings()
  startAutoPlay(600)
  fetchLiveDicts()

  // 首次访问自动唤起新人交互指引
  if (typeof window !== 'undefined' && !localStorage.getItem('tw_newbie_guide_home')) {
    setTimeout(() => {
      showIndexGuide.value = true
    }, 1200)
  }
})

onUnmounted(() => {
  document.removeEventListener('click', handleGlobalClick)
  clearAutoTimers()
})

useSeoMeta({
  title: () => '记词猫 — 打字背单词，科学间隔记忆',
  ogUrl: 'https://tt.jingxialai.com',
})
</script>

<template>
  <div class="hw min-h-screen overflow-x-hidden font-sans flex flex-col" id="wrapper">
    <!-- 全站跑马灯/横幅公告 (由后台统一配置开关与内容) -->
    <div
      v-if="systemSettings.announcement_enabled && systemSettings.announcement_content && !announcementDismissed"
      :class="[
        'px-4 py-2 text-xs flex items-center justify-between transition-all z-110 sticky top-0 backdrop-blur-md border-b',
        systemSettings.announcement_type === 'warning'
          ? 'bg-amber-500/15 border-amber-500/30 text-amber-900 dark:text-amber-200'
          : systemSettings.announcement_type === 'success'
          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
          : 'bg-indigo-500/15 border-indigo-500/30 text-indigo-900 dark:text-indigo-200'
      ]"
    >
      <div class="flex items-center gap-2 max-w-4xl mx-auto flex-1 pr-4">
        <span class="text-sm shrink-0">📢</span>
        <span class="leading-normal">{{ systemSettings.announcement_content }}</span>
      </div>
      <button
        @click="dismissAnnouncement"
        class="text-slate-400 hover:text-slate-700 dark:hover:text-white text-xs px-2 py-0.5 rounded cursor-pointer shrink-0 border-none bg-transparent"
        title="关闭本条公告"
      >
        ✕
      </button>
    </div>

    <!-- NAV -->
    <header class="sticky top-0 z-100 backdrop-blur-md border-b border-[var(--hw-border)] bg-[var(--hw-bg-nav)]">
      <div class="max-w-[1200px] mx-auto px-4 sm:px-8 h-15 flex items-center gap-8">
        <!-- Logo -->
        <NuxtLink to="/" class="flex items-center gap-2 no-underline shrink-0 select-none">
          <div
            class="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-xs shadow-sm"
          >
            {{ (systemSettings.site_name || APP_NAME)[0] }}
          </div>
          <div class="text-[1.15rem] font-bold tracking-tight text-[var(--hw-text)]">
            {{ systemSettings.site_name || APP_NAME }}
          </div>
        </NuxtLink>

        <!-- Desktop nav links -->
        <nav class="hidden md:flex gap-7">
          <NuxtLink
            to="/words"
            class="font-medium text-[var(--hw-text-2)] no-underline hover:text-[var(--hw-text)] transition-colors duration-150"
            >{{ $t('nav_words') }}</NuxtLink
          >
          <NuxtLink
            to="/articles"
            class="font-medium text-[var(--hw-text-2)] no-underline hover:text-[var(--hw-text)] transition-colors duration-150"
            >{{ $t('nav_articles') }}</NuxtLink
          >
          <NuxtLink
            to="/doc"
            class="font-medium text-[var(--hw-text-2)] no-underline hover:text-[var(--hw-text)] transition-colors duration-150"
            >{{ $t('nav_resources') }}</NuxtLink
          >
          <NuxtLink
            to="/help"
            class="font-medium text-[var(--hw-text-2)] no-underline hover:text-[var(--hw-text)] transition-colors duration-150"
            >{{ $t('nav_help') }}</NuxtLink
          >
        </nav>

        <!-- Actions -->
        <div class="ml-auto flex items-center gap-2 sm:gap-3 text-[var(--hw-text-2)] shrink-0">
          <!-- 新人学习指引 (高质感扁平微边框设计) -->
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-indigo-300 dark:hover:border-indigo-500 transition shrink-0 whitespace-nowrap shadow-xs"
            title="新人学习指引"
            @click="showIndexGuide = true"
          >
            <svg class="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <path d="M12 16v-4"></path>
              <path d="M12 8h.01"></path>
            </svg>
            <span class="hidden sm:inline">新手指引</span>
          </button>

          <!-- 词典速查 / 搜索按钮 -->
          <button
            id="hero-search-btn"
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--hw-border)] bg-[var(--hw-bg-card)] text-xs font-semibold text-[var(--hw-text)] cursor-pointer hover:border-indigo-500 hover:text-indigo-600 transition shrink-0 whitespace-nowrap shadow-sm"
            title="词典查词 (Ctrl+K)"
            @click="openWordSearch()"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="text-indigo-500">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <span>查词</span>
            <span class="text-[10px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-1 py-0.2 rounded font-mono border border-slate-200 dark:border-slate-700 hidden sm:inline">Ctrl K</span>
          </button>

          <!-- 登录 / 用户状态 -->
          <template v-if="!userStore.isLoggedIn">
            <button
              id="hero-user-btn"
              type="button"
              class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-semibold text-xs text-white bg-indigo-600 hover:bg-indigo-500 shadow-sm shadow-indigo-600/20 active:scale-95 cursor-pointer border-none transition shrink-0 whitespace-nowrap"
              @click="userStore.openLogin()"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span>{{ $t('login') }}</span>
            </button>
          </template>
          <template v-else>
            <div id="hero-user-btn" class="relative shrink-0" ref="userDropdownRef">
              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--hw-border)] bg-[var(--hw-bg-card)] text-xs font-semibold text-[var(--hw-text)] cursor-pointer hover:border-indigo-500 transition shrink-0 whitespace-nowrap"
                @click.stop="toggleUserMenu"
              >
                <span
                  class="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold shrink-0"
                >
                  {{ ((userStore.userInfo?.nickname || userStore.userInfo?.username || '用').replace(/学员/g, '用户'))[0].toUpperCase() }}
                </span>
                <span class="max-w-[72px] truncate">{{ (userStore.userInfo?.nickname || userStore.userInfo?.username || '用户').replace(/学员/g, '用户') }}</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" :class="showUserMenu ? 'rotate-180' : ''" class="transition-transform duration-200 shrink-0">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              <!-- Dropdown -->
              <div
                v-if="showUserMenu"
                class="absolute right-0 top-full mt-2 w-48 p-1.5 rounded-2xl bg-[var(--hw-bg-card)] border border-[var(--hw-border)] shadow-2xl overflow-hidden z-50 transition-all duration-150"
              >
                <div class="px-3 py-2 text-[11px] font-medium text-[var(--hw-text-3)] border-b border-[var(--hw-border)] mb-1 truncate">
                  已登录: {{ userStore.userInfo?.username }}
                </div>
                <NuxtLink
                  to="/user"
                  class="w-full box-border flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--hw-text)] hover:bg-indigo-500/10 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-xl no-underline transition-colors"
                  @click="showUserMenu = false"
                >
                  <svg class="w-4 h-4 text-indigo-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
                  <span>个人用户中心</span>
                </NuxtLink>
                <a
                  v-if="userStore.userInfo?.role === 'admin'"
                  href="/admin"
                  target="_blank"
                  class="w-full box-border flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--hw-text)] hover:bg-indigo-500/10 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-xl no-underline transition-colors"
                  @click="showUserMenu = false"
                >
                  <svg class="w-4 h-4 text-indigo-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                  <span>后台管理中心</span>
                </a>
                <div class="border-t border-[var(--hw-border)] my-1"></div>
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

          <!-- Mobile menu button -->
          <button
            class="flex md:hidden items-center justify-center w-8 h-8 rounded-lg bg-transparent text-[var(--hw-text-2)] cursor-pointer"
            @click="mobileMenuOpen = !mobileMenuOpen"
          >
            <span class="text-[1.2rem] leading-none">☰</span>
          </button>
        </div>
      </div>
    </header>

    <main class="flex-1">
      <!-- ══════════════════ HERO ══════════════════ -->
      <section class="relative overflow-hidden px-4 sm:px-8 pt-2 sm:pt-4 pb-8 sm:pb-10 block">
        <!-- Clean Ambient Lighting -->
        <div class="absolute inset-0 pointer-events-none overflow-hidden">
          <div
            class="absolute top-[-10rem] left-1/2 -translate-x-1/2 w-[56rem] h-[36rem] rounded-full"
            style="background: radial-gradient(circle, rgba(99, 102, 241, 0.08) 0%, transparent 70%)"
          ></div>
        </div>

        <!-- PC 两栏 / 手机单栏 -->
        <div class="relative z-1 max-w-[1200px] mx-auto w-full flex flex-col lg:flex-row items-center gap-6 lg:gap-10">
          <!-- ── Left: 文字区 ── -->
          <div class="flex-1 text-center lg:text-left">
            <!-- Social proof badge -->
            <div class="flex justify-center lg:justify-start mb-3">
              <div
                class="inline-flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 px-3.5 py-1.5 rounded-full border border-indigo-500/20 bg-indigo-500/5 backdrop-blur-sm"
              >
                <span class="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
                <span>FSRS 科学记忆算法 · 肌肉记忆键入</span>
              </div>
            </div>

            <!-- Title -->
            <h1 class="flex flex-col mt-0 mb-2 leading-tight tracking-tight">
              <span class="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-[var(--hw-text)] tracking-tight">
                {{ APP_NAME }}
              </span>
              <span class="mt-1.5 text-base sm:text-xl font-bold text-indigo-600 dark:text-indigo-400">
                {{ $t('hero_tagline') }}
              </span>
            </h1>

            <p
              class="text-xs sm:text-sm text-[var(--hw-text-2)] mb-3.5 leading-relaxed max-w-[520px] mx-auto lg:mx-0"
            >
              {{ $t('hero_desc') }}
            </p>

            <!-- Core value pills -->
            <div class="flex gap-2 justify-center lg:justify-start flex-wrap mb-3.5">
              <span class="value-pill value-pill--purple">{{ $t('hero_pill_typing') }}</span>
              <span class="value-pill value-pill--blue">{{ $t('hero_pill_fsrs') }}</span>
              <span class="value-pill value-pill--green">{{ $t('hero_pill_free') }}</span>
            </div>

            <!-- Perks inline -->
            <div class="flex gap-4 sm:gap-6 justify-center lg:justify-start flex-wrap mb-5">
              <div class="flex items-center gap-1.5 text-[.82rem] text-[var(--hw-text-2)]">
                <span class="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0"></span>7
                {{ $t('hero_perk_modes') }}
              </div>
              <div class="flex items-center gap-1.5 text-[.82rem] text-[var(--hw-text-2)]">
                <span class="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0"></span>{{ totalDictCount }}+ 本
                多语种词库 (含日韩全阶)
              </div>
              <div class="flex items-center gap-1.5 text-[.82rem] text-[var(--hw-text-2)]">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>{{ $t('hero_perk_offline') }}
              </div>
              <div class="flex items-center gap-1.5 text-[.82rem] text-[var(--hw-text-2)]">
                <span class="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>云端进度同步
              </div>
            </div>

            <!-- 手机端不支持提示 Banner -->
            <div class="block sm:hidden mb-4">
              <div
                class="flex items-center gap-2.5 bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 rounded-xl px-4 py-3 leading-relaxed text-left text-xs"
              >
                <svg class="w-4 h-4 text-amber-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
                <span>{{ $t('mobile_not_optimized') }}</span>
              </div>
            </div>

            <div v-if="systemSettings.wechat_mini_enabled !== false" class="mini-qr-card w-full box-border mb-3 flex sm:hidden">
              <img
                :src="systemSettings.wechat_mini_qr_code || '/imgs/mini.png'"
                :alt="systemSettings.wechat_mini_title || $t('mini_program')"
                class="w-24 h-24 rounded-xl shrink-0 border border-[var(--hw-border)] object-contain bg-white"
              />
              <div class="flex flex-col gap-0.5 flex-1 min-w-0">
                <div class="text-lg font-semibold text-[var(--hw-text)]">{{ systemSettings.wechat_mini_title || $t('mini_program') }}</div>
                <div class="text-sm text-[var(--hw-text-3)] leading-[1.5]">{{ systemSettings.wechat_mini_desc || $t('mini_program_desc') }}</div>
              </div>
            </div>

            <!-- CTA buttons -->
            <div
              class="flex gap-3 justify-center lg:justify-start flex-col sm:flex-row items-stretch sm:items-center flex-wrap"
            >
              <button
                class="inline-flex items-center justify-center gap-2 px-7 h-12 rounded-xl font-semibold text-[.97rem] text-white bg-indigo-600 hover:bg-indigo-500 border-none shadow-md shadow-indigo-600/30 cursor-pointer hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 sm:w-auto"
                @click="navigateTo('/words')"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.5"
                  class="shrink-0"
                >
                  <polyline points="13 17 18 12 13 7" />
                  <polyline points="6 17 11 12 6 7" />
                </svg>
                {{ $t('hero_cta_start') }}
              </button>
              <NuxtLink
                to="/dict-list"
                class="inline-flex items-center justify-center gap-2 px-7 h-12 rounded-xl font-semibold text-[.97rem] text-[var(--hw-text)] bg-[var(--hw-bg-card)] border border-solid border-[var(--hw-border)] no-underline hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all duration-200 sm:w-auto"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  class="shrink-0"
                >
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
                {{ totalDictCount }}+ 本离线词库
              </NuxtLink>
            </div>
          </div>

          <!-- ── Right: Demo 卡片 + 小程序码 ── -->
          <div class="hidden lg:flex flex-col items-center gap-3.5 w-[440px] shrink-0">
            <!-- 打字 Demo 卡片 -->
            <div class="w-full relative group/demo" id="hero-demo-box">
              <!-- Demo 主卡片 -->
              <div
                ref="demoCardRef"
                class="bg-[var(--hw-bg-card)] border-2 rounded-2xl shadow-[var(--hw-shadow-lg)] overflow-hidden outline-none transition-all duration-250 cursor-pointer"
                :class="
                  demoFocused
                    ? 'border-indigo-500 shadow-[0_0_0_4px_rgba(99,102,241,.15),var(--hw-shadow-lg)]'
                    : 'border-[var(--hw-border)] demo-idle-border hover:border-indigo-400/80'
                "
                tabindex="0"
                @focus="onDemoFocus"
                @blur="onDemoBlur"
                @keydown="onDemoKey"
                @keydown.backspace="onDemoBackspace"
                @click="focusDemoCard"
              >
                <!-- 顶栏 -->
                <div class="flex items-center gap-1.5 px-4 py-3 border-b border-[var(--hw-border)] bg-[var(--hw-bg)]">
                  <span class="w-3 h-3 rounded-full bg-[#ff5f57]"></span>
                  <span class="w-3 h-3 rounded-full bg-[#febc2e]"></span>
                  <span class="w-3 h-3 rounded-full bg-[#28c840]"></span>
                  <span class="ml-3 text-[.78rem] text-[var(--hw-text-3)] font-mono"
                    >{{ APP_NAME }} — {{ $t('nav_words') }}</span
                  >
                  <div class="ml-auto">
                    <span
                      class="text-[.68rem] px-2.5 py-0.5 rounded-full font-semibold transition-all duration-200 inline-flex items-center gap-1.5"
                      :class="
                        demoFocused
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                      "
                    >
                      <span
                        class="w-1.5 h-1.5 rounded-full"
                        :class="demoFocused ? 'bg-emerald-500' : 'bg-indigo-500 animate-pulse'"
                      ></span>
                      <span>{{ demoFocused ? '键盘实测中' : '自动模拟跟打中' }}</span>
                    </span>
                  </div>
                </div>

                <!-- 内容区 -->
                <div class="px-8 py-5 flex flex-col items-center gap-1 select-none">
                  <!-- 音标 -->
                  <div class="text-[1rem] text-[var(--hw-text-3)] tracking-widest font-serif">{{ demoWord.phonetic }}</div>
                  <!-- 单词打字区 -->
                  <div
                    class="text-[3rem] leading-none tracking-widest min-h-[3.8rem] flex items-center en-article-family"
                    :class="{ 'demo-shake': demoShake }"
                  >
                    <span class="text-emerald-600 dark:text-emerald-400 font-medium">{{ demoInput }}</span>
                    <span class="text-rose-500 font-medium">{{ demoWrong }}</span>
                    <!-- 模拟跟打动态光标 -->
                    <span
                      v-if="!demoDone"
                      class="inline-block w-[3px] h-[2.5rem] bg-indigo-600 dark:bg-indigo-400 rounded-full mx-0.5 animate-pulse"
                    ></span>
                    <span class="text-[var(--hw-text-3)] opacity-60">{{ demoRemain }}</span>
                  </div>
                  <!-- 释义 -->
                  <div class="text-[.9rem] text-[var(--hw-text-2)] mt-1 font-medium">{{ demoWord.trans }}</div>
                  <!-- 例句 -->
                  <div class="w-full mt-3 border-t border-[var(--hw-border)] pt-3 flex flex-col gap-1.5">
                    <div class="text-[.72rem] font-bold tracking-[.06em] uppercase text-[var(--hw-text-3)]">
                      {{ $t('demo_example_label') }}
                    </div>
                    <div
                      v-for="(ex, ei) in demoWord.examples"
                      :key="ei"
                      class="text-[.82rem] leading-[1.6] flex flex-col gap-0.5"
                    >
                      <div class="italic text-[var(--hw-text-2)]">
                        <span class="text-indigo-600 dark:text-indigo-400 font-bold not-italic mr-1">{{ ei + 1 }}.</span>{{ ex.en }}
                      </div>
                      <div class="text-[.78rem] text-[var(--hw-text-3)] not-italic pl-3.5">{{ ex.zh }}</div>
                    </div>
                  </div>
                  <!-- 完成提示 / 状态文字 -->
                  <div class="h-12 flex justify-end flex-col items-center w-full">
                    <div v-if="demoDone" class="mt-2 flex flex-col items-center gap-0.5">
                      <div class="text-[.95rem] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                        <span>✓</span> <span>{{ $t('demo_done') }}</span>
                      </div>
                      <div class="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                        {{ demoFocused ? $t('demo_press_space_next') : '即将自动演示下一词…' }}
                      </div>
                    </div>
                    <div v-else-if="demoFocused" class="mt-2 text-xs text-indigo-600 dark:text-indigo-400 flex items-center gap-1 font-medium">
                      <span>⌨️</span> <span>按下键盘对应字母跟打，输错自动纠错</span>
                    </div>
                    <div v-else class="mt-2 text-xs text-slate-400 dark:text-slate-500 flex items-center gap-1.5 hover:text-indigo-600 transition-colors">
                      <span>👆</span> <span>点击卡片任意位置，可随时亲自键盘跟打</span>
                    </div>
                  </div>
                  <!-- 进度点 -->
                  <div class="flex gap-1.5 mt-2">
                    <span
                      v-for="(_, i) in demoWords"
                      :key="i"
                      class="w-1.5 h-1.5 rounded-full transition-colors duration-200"
                      :class="i === demoIdx ? 'bg-indigo-600 dark:bg-indigo-400' : 'bg-[var(--hw-border)]'"
                    ></span>
                  </div>
                </div>
              </div>
            </div>

            <!-- ── 小程序码 — 独立卡片 ── -->
            <div v-if="systemSettings.wechat_mini_enabled !== false" class="mini-qr-card w-full box-border flex">
              <img
                :src="systemSettings.wechat_mini_qr_code || '/imgs/mini.png'"
                :alt="systemSettings.wechat_mini_title || $t('mini_program')"
                class="w-24 h-24 rounded-xl shrink-0 border border-[var(--hw-border)] object-contain bg-white"
              />
              <div class="flex flex-col gap-0.5 flex-1 min-w-0">
                <div class="text-lg font-semibold text-[var(--hw-text)]">{{ systemSettings.wechat_mini_title || $t('mini_program') }}</div>
                <div class="text-sm text-[var(--hw-text-3)] leading-[1.5]">{{ systemSettings.wechat_mini_desc || $t('mini_program_desc') }}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ── 多语种精选词库 · 快速选库直达 ── -->
      <section class="max-w-[1200px] mx-auto w-full px-4 sm:px-6 my-16">
        <div class="text-center mb-8">
          <div class="inline-flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 mb-3">
            <span class="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
            <span>语言精选 · 快速开练</span>
          </div>
          <h2 class="text-2xl sm:text-3xl font-extrabold text-[var(--hw-text)] tracking-tight">
            多语种核心词库 · 1 键直达
          </h2>
          <p class="text-sm text-[var(--hw-text-2)] mt-2 max-w-[600px] mx-auto leading-relaxed">
            不论是攻克大学英语四六级、考研雅思，还是从五十音入门到 JLPT N1 冲刺，键盘敲击即刻唤醒肌肉记忆。
          </p>

          <!-- 语言切换 Tabs (Clean Segmented Control) -->
          <div class="inline-flex p-1 rounded-2xl bg-[var(--hw-bg-card)] border border-[var(--hw-border)] shadow-sm mt-6 gap-1" id="hero-dict-hub">
            <button
              v-if="enDicts.length > 0"
              type="button"
              @click="activeHubTab = 'en'"
              :class="[
                'px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer border-none flex items-center gap-2',
                activeHubTab === 'en'
                  ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                  : 'bg-transparent text-[var(--hw-text-2)] hover:text-[var(--hw-text)]'
              ]"
            >
              <span>英语核心库</span>
              <span :class="activeHubTab === 'en' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-800 text-[var(--hw-text-3)]'" class="text-[11px] px-2 py-0.5 rounded-full">{{ enDicts.length }} 本词库</span>
            </button>

            <button
              v-if="jaDicts.length > 0"
              type="button"
              @click="activeHubTab = 'ja'"
              :class="[
                'px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer border-none flex items-center gap-2',
                activeHubTab === 'ja'
                  ? 'bg-rose-500 text-white shadow-sm shadow-rose-500/20'
                  : 'bg-transparent text-[var(--hw-text-2)] hover:text-[var(--hw-text)]'
              ]"
            >
              <span>日语专区</span>
              <span :class="activeHubTab === 'ja' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-800 text-[var(--hw-text-3)]'" class="text-[11px] px-2 py-0.5 rounded-full">{{ jaDicts.length }} 本词库</span>
            </button>

            <button
              v-if="koDicts.length > 0"
              type="button"
              @click="activeHubTab = 'ko'"
              :class="[
                'px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer border-none flex items-center gap-2',
                activeHubTab === 'ko'
                  ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/20'
                  : 'bg-transparent text-[var(--hw-text-2)] hover:text-[var(--hw-text)]'
              ]"
            >
              <span>韩语专区</span>
              <span :class="activeHubTab === 'ko' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-800 text-[var(--hw-text-3)]'" class="text-[11px] px-2 py-0.5 rounded-full">{{ koDicts.length }} 本词库</span>
            </button>
          </div>
        </div>

        <!-- 卡片动态渲染列表 -->
        <div class="space-y-6">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              v-for="card in activeCards"
              :key="card.id"
              :class="[
                'p-5 rounded-2xl bg-[var(--hw-bg-card)] border border-[var(--hw-border)] shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between group',
                activeHubTab === 'ja' ? 'hover:border-rose-400/70' : activeHubTab === 'ko' ? 'hover:border-violet-400/70' : 'hover:border-indigo-400/70'
              ]"
            >
              <div>
                <div class="flex items-center justify-between mb-2">
                  <span
                    :class="activeHubTab === 'ja' ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' : activeHubTab === 'ko' ? 'bg-violet-500/10 text-violet-600 dark:text-violet-400' : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'"
                    class="text-xs px-2.5 py-0.5 rounded-full font-semibold"
                  >
                    {{ card.tag }}
                  </span>
                  <span class="text-xs font-mono text-[var(--hw-text-3)]">{{ card.count }}</span>
                </div>
                <h3
                  :class="activeHubTab === 'ja' ? 'group-hover:text-rose-500' : activeHubTab === 'ko' ? 'group-hover:text-violet-600 dark:group-hover:text-violet-400' : 'group-hover:text-indigo-600 dark:group-hover:text-indigo-400'"
                  class="text-base font-bold text-[var(--hw-text)] transition-colors line-clamp-1"
                  :title="card.title"
                >
                  {{ card.title }}
                </h3>
                <p class="text-xs text-[var(--hw-text-2)] mt-1.5 leading-relaxed line-clamp-2" :title="card.desc">
                  {{ card.desc }}
                </p>
              </div>
              <div class="mt-4 pt-3 border-t border-[var(--hw-border)] flex items-center justify-between">
                <span class="text-[11px] text-[var(--hw-text-3)] font-mono truncate max-w-[140px]">{{ card.phonetic }}</span>
                <NuxtLink
                  :to="card.link"
                  :class="activeHubTab === 'ja' ? 'bg-rose-500 hover:bg-rose-600 shadow-rose-500/20' : activeHubTab === 'ko' ? 'bg-violet-600 hover:bg-violet-700 shadow-violet-600/20' : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/20'"
                  class="px-3 py-1.5 rounded-xl text-white text-xs font-semibold no-underline transition shadow-sm shrink-0"
                >
                  开始练习 →
                </NuxtLink>
              </div>
            </div>
          </div>

          <!-- 全部词库直达入口 -->
          <div class="text-center pt-2">
            <NuxtLink
              v-if="activeHubTab === 'ja'"
              to="/dict-list?lang=ja"
              class="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl border border-rose-300 text-rose-600 dark:border-rose-900/60 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold no-underline transition"
            >
              <span>查看全部 {{ jaDicts.length }} 本日语能力考及历年真题词库</span>
              <span>→</span>
            </NuxtLink>
            <NuxtLink
              v-else-if="activeHubTab === 'ko'"
              to="/dict-list?lang=ko"
              class="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl border border-violet-300 text-violet-600 dark:border-violet-900/60 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-950/30 text-xs font-semibold no-underline transition"
            >
              <span>查看全部 {{ koDicts.length }} 本韩语四十音、延世教材及 TOPIK 考纲词库</span>
              <span>→</span>
            </NuxtLink>
            <NuxtLink
              v-else
              to="/dict-list?lang=en"
              class="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl border border-indigo-300 text-indigo-600 dark:border-indigo-900/60 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 text-xs font-semibold no-underline transition"
            >
              <span>查看全部 {{ enDicts.length }} 本英语四六级、专四八、考研出国词典库</span>
              <span>→</span>
            </NuxtLink>
          </div>
        </div>
      </section>
    </main>

    <!-- 全站底部备案与服务信息 -->
    <AppFooter />

    <!-- 登录注册弹窗 -->
    <AuthModal />
    <WordSearchModal />

    <!-- 💡 新人交互式学习指引组件 -->
    <NewbieGuide
      v-model:visible="showIndexGuide"
      :steps="indexGuideSteps"
      storage-key="tw_newbie_guide_home"
      finish-text="开始背词体验 ›"
    />
  </div>
</template>

<style scoped>
/* CSS 变量主题令牌 (Slate + Obsidian Depth) */
.hw {
  --hw-bg: #f8fafc;
  --hw-bg-card: #ffffff;
  --hw-bg-nav: rgba(248, 250, 252, 0.88);
  --hw-border: #e2e8f0;
  --hw-text: #0f172a;
  --hw-text-2: #475569;
  --hw-text-3: #94a3b8;
  --hw-shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.05);
  --hw-shadow-md: 0 4px 16px rgba(0, 0, 0, 0.06);
  --hw-shadow-lg: 0 12px 32px rgba(0, 0, 0, 0.08);
  background: var(--hw-bg);
  color: var(--hw-text);
}

:global(.dark) .hw,
:root.dark .hw {
  --hw-bg: #0b0f19;
  --hw-bg-card: #111827;
  --hw-bg-nav: rgba(11, 15, 25, 0.88);
  --hw-border: #1e293b;
  --hw-text: #f8fafc;
  --hw-text-2: #94a3b8;
  --hw-text-3: #64748b;
  --hw-shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.3);
  --hw-shadow-md: 0 4px 16px rgba(0, 0, 0, 0.4);
  --hw-shadow-lg: 0 12px 32px rgba(0, 0, 0, 0.5);
}

/* 核心价值 pill */
.value-pill {
  @apply inline-flex items-center gap-1.5 text-[.78rem] font-semibold tracking-[.02em] px-3.5 py-1.5 rounded-full border;
}
.value-pill--purple {
  @apply border-indigo-500/25 text-indigo-600 dark:text-indigo-400 bg-indigo-500/10;
}
.value-pill--blue {
  @apply border-sky-500/25 text-sky-600 dark:text-sky-400 bg-sky-500/10;
}
.value-pill--green {
  @apply border-emerald-500/25 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10;
}

/* 打字 Demo 输错抖动 */
.demo-shake {
  animation: demo-shake 0.4s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
}
@keyframes demo-shake {
  0%,
  100% {
    transform: translateX(0);
  }
  20% {
    transform: translateX(-5px);
  }
  40% {
    transform: translateX(5px);
  }
  60% {
    transform: translateX(-4px);
  }
  80% {
    transform: translateX(4px);
  }
}

/* Demo 卡片空闲时边框呼吸动画 */
.demo-idle-border {
  animation: demo-border-pulse 2.4s ease-in-out infinite;
}
@keyframes demo-border-pulse {
  0%,
  100% {
    border-color: var(--hw-border);
  }
  50% {
    border-color: rgba(99, 102, 241, 0.45);
  }
}

/* 小程序码卡片 */
.mini-qr-card {
  @apply items-center gap-3 bg-[var(--hw-bg-card)] border border-[var(--hw-border)] rounded-xl px-4 py-3 shadow-[var(--hw-shadow-sm)] hover:border-indigo-400/50 hover:shadow-[var(--hw-shadow-md)] transition-all duration-200;
}
</style>
