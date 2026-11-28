<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { BasePage, VolumeIcon } from '@/base'
import { queryWord, suggestWords, type WordSuggestItem } from '@/core/apis/words'
import { usePlayWordAudio } from '@/core/hooks/sound'
import { openWordCollectPicker } from '@/core/hooks/useWordCollectPicker'
import { getDefaultWord } from '@/core/types/func'
import type { Word } from '@/core/types'
import { APP_NAME, Origin } from '@/core/config/env'
import { useSystemSettings } from '@/core/composables/useSystemSettings'

const { settings: systemSettings, fetchSettings } = useSystemSettings()
onMounted(() => {
  fetchSettings()
})

const route = useRoute()
const title = APP_NAME + ' — 查询'
useSeoMeta({
  title: title,
  description: '记词猫精准词典速查，涵盖中高考、四六级、专四八、考研、雅思、托福核心考纲词汇，支持英美发音与生词本收藏。',
  ogTitle: title,
  ogDescription: '记词猫词典速查，涵盖中高考、四六级、专四八、考研、雅思、托福核心考纲词汇，支持英美发音与生词本收藏。',
  ogUrl: Origin + route.fullPath,
})

const playWordAudio = usePlayWordAudio()

const inputRef = ref<HTMLInputElement | null>(null)
const queryText = ref('')
const loading = ref(false)
const suggestions = ref<WordSuggestItem[]>([])
const selectedSuggestIndex = ref(-1)

const wordData = ref<Word | null>(null)
const notFound = ref(false)
const searchedWord = ref('')

const searchHistory = ref<string[]>([])
const maxHistory = 12

const activeExternalDictLinks = computed(() => {
  const links = systemSettings.value.dictionary_external_links || []
  return links
    .filter(item => item.enabled !== false)
    .sort((a, b) => (a.sort || 0) - (b.sort || 0))
})

const activeDictionary = ref<string>('youdao')
const showExternalIframe = ref(false)

watch(activeExternalDictLinks, (links) => {
  if (links.length > 0 && !links.some(l => l.id === activeDictionary.value)) {
    activeDictionary.value = links[0].id
  }
}, { immediate: true })

function getExternalUrl(template: string, word: string) {
  const encoded = encodeURIComponent((word || '').trim())
  return (template || '').replace(/\{word\}/g, encoded)
}

const externalDictUrl = computed(() => {
  const current = activeExternalDictLinks.value.find(l => l.id === activeDictionary.value)
  if (current) {
    return getExternalUrl(current.urlTemplate, searchedWord.value)
  }
  return `https://dict.youdao.com/result?word=${encodeURIComponent(searchedWord.value)}&lang=en`
})

const recommendedWords = [
  { w: 'diligent', label: '勤勉的' },
  { w: 'resilient', label: '有韧性的' },
  { w: 'perspective', label: '视角/透视' },
  { w: 'ubiquitous', label: '无处不在的' },
  { w: 'elaborate', label: '精心制作的' },
  { w: 'efficient', label: '高效的' },
  { w: 'potential', label: '潜能/潜在的' },
  { w: 'fascinating', label: '迷人的' },
]

const tagBadges = computed(() => {
  const data = wordData.value as any
  if (!data) return []
  const badges: { label: string; cls: string }[] = []
  const tag = (data.tag || '').toLowerCase()
  if (tag.includes('zk')) badges.push({ label: '中考', cls: 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20' })
  if (tag.includes('gk')) badges.push({ label: '高考', cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' })
  if (tag.includes('cet4')) badges.push({ label: '四级', cls: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20' })
  if (tag.includes('cet6')) badges.push({ label: '六级', cls: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20' })
  if (tag.includes('ky')) badges.push({ label: '考研', cls: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20' })
  if (tag.includes('ielts')) badges.push({ label: '雅思', cls: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20' })
  if (tag.includes('toefl')) badges.push({ label: '托福', cls: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20' })
  if (tag.includes('gre')) badges.push({ label: 'GRE', cls: 'bg-amber-600/10 text-amber-700 dark:text-amber-300 border border-amber-600/20' })
  if (data.collins >= 1) badges.push({ label: '柯林斯 ' + '★'.repeat(data.collins), cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20' })
  if (data.oxford) badges.push({ label: '牛津3000', cls: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20' })
  return badges
})

function loadHistory() {
  if (import.meta.client) {
    try {
      const saved = localStorage.getItem('tw_word_search_history')
      if (saved) searchHistory.value = JSON.parse(saved)
    } catch {
      searchHistory.value = []
    }
  }
}

function saveHistory(word: string) {
  if (!import.meta.client || !word.trim()) return
  const w = word.trim().toLowerCase()
  const filtered = searchHistory.value.filter(item => item.toLowerCase() !== w)
  filtered.unshift(w)
  searchHistory.value = filtered.slice(0, maxHistory)
  try {
    localStorage.setItem('tw_word_search_history', JSON.stringify(searchHistory.value))
  } catch {}
}

function clearHistory() {
  searchHistory.value = []
  if (import.meta.client) localStorage.removeItem('tw_word_search_history')
}

let suggestTimer: any = null

function onInput() {
  selectedSuggestIndex.value = -1

  clearTimeout(suggestTimer)
  const kw = queryText.value.trim()
  if (!kw) {
    suggestions.value = []
    return
  }

  suggestTimer = setTimeout(async () => {
    try {
      const res = await suggestWords({ kw })
      if (res && res.success && Array.isArray(res.data)) {
        suggestions.value = res.data.filter(it => it && typeof it === 'object' && it.word)
      } else {
        suggestions.value = []
      }
    } catch {
      suggestions.value = []
    }
  }, 120)
}

async function doExactSearch(targetWord: string) {
  const w = targetWord.trim()
  if (!w) return

  searchedWord.value = w
  queryText.value = w
  suggestions.value = []
  loading.value = true
  notFound.value = false
  wordData.value = null
  showExternalIframe.value = false

  saveHistory(w)

  try {
    const res = await queryWord({ word: w })
    if (res && res.success && res.data && typeof res.data === 'object' && res.data.word) {
      wordData.value = res.data
      notFound.value = false
    } else {
      wordData.value = null
      notFound.value = true
    }
  } catch {
    wordData.value = null
    notFound.value = true
  } finally {
    loading.value = false
  }
}

function onKeydown(e: KeyboardEvent) {
  if (suggestions.value.length > 0 && !wordData.value) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      selectedSuggestIndex.value = (selectedSuggestIndex.value + 1) % suggestions.value.length
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      selectedSuggestIndex.value = (selectedSuggestIndex.value - 1 + suggestions.value.length) % suggestions.value.length
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (selectedSuggestIndex.value >= 0 && suggestions.value[selectedSuggestIndex.value]) {
        doExactSearch(suggestions.value[selectedSuggestIndex.value].word)
      } else {
        doExactSearch(queryText.value)
      }
      return
    }
  } else if (e.key === 'Enter') {
    e.preventDefault()
    doExactSearch(queryText.value)
  }
}

function handleCollect(e: MouseEvent) {
  e.stopPropagation()
  let target = wordData.value
  if (!target && searchedWord.value) {
    target = getDefaultWord({ word: searchedWord.value })
  }
  if (target) {
    openWordCollectPicker(target, e.currentTarget as HTMLElement)
  }
}

function clearQuery() {
  queryText.value = ''
  wordData.value = null
  notFound.value = false
  suggestions.value = []
  inputRef.value?.focus()
}

onMounted(() => {
  loadHistory()
  nextTick(() => {
    inputRef.value?.focus()
    const urlQuery = route.query.word as string
    if (urlQuery) {
      doExactSearch(urlQuery)
    }
  })
})
</script>

<template>
  <BasePage>
    <div class="max-w-4xl mx-auto px-4 py-8 flex flex-col gap-8">
      <!-- 页面顶部 Hero 标题区 -->
      <div class="text-center space-y-2">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-semibold mb-2">
          <span>核心词典引擎</span>
          <span class="w-1 h-1 rounded-full bg-indigo-500"></span>
          <span>毫秒级全考纲收录</span>
        </div>
        <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--color-main-text)]">
          词典查询
        </h1>
        <p class="text-sm text-slate-500 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
          收录中考、高考、四级、六级、考研统考、雅思、托福、GRE 官方核心考纲大词库，点词即查、音标发音、考纲标注与生词收藏一体化。
        </p>
      </div>

      <!-- 搜索输入区域 -->
      <div class="relative w-full max-w-2xl mx-auto">
        <div class="flex items-center rounded-2xl bg-[var(--color-second,#fff)] border-2 border-solid border-indigo-500/30 focus-within:border-indigo-600 focus-within:ring-4 focus-within:ring-indigo-500/10 shadow-lg px-4 py-2 transition-all">
          <IconFluentSearch24Regular class="w-6 h-6 text-indigo-500 shrink-0 mr-3" />
          <input
            ref="inputRef"
            v-model="queryText"
            type="text"
            class="flex-1 bg-transparent border-none outline-none text-lg font-medium text-[var(--color-main-text)] placeholder-slate-400"
            placeholder="输入英文单词搜索（按 Enter 精确查询）..."
            autocomplete="off"
            spellcheck="false"
            @input="onInput"
            @keydown="onKeydown"
          />
          <button
            v-if="queryText"
            type="button"
            class="text-slate-400 hover:text-slate-600 p-1 border-none bg-transparent cursor-pointer rounded-full transition mr-2"
            title="清空"
            @click="clearQuery"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
          <button
            type="button"
            class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm cursor-pointer border-none shadow-sm transition active:scale-95 shrink-0"
            @click="doExactSearch(queryText)"
          >
            查询
          </button>
        </div>

        <!-- 实时联想下拉悬浮卡片 -->
        <div
          v-if="suggestions.length > 0 && !wordData && !loading"
          class="absolute left-0 right-0 top-full mt-2 rounded-2xl bg-[var(--color-second,#fff)] border border-solid border-[var(--color-item-border,#e2e8f0)] shadow-2xl overflow-hidden z-50 divide-y divide-solid divide-[var(--color-item-border)]"
        >
          <div
            v-for="(item, idx) in suggestions"
            :key="item.word"
            :class="[
              'px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors',
              selectedSuggestIndex === idx
                ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                : 'hover:bg-[var(--color-fourth)]'
            ]"
            @click="doExactSearch(item.word)"
          >
            <div class="flex items-baseline gap-2.5 min-w-0">
              <span class="font-bold text-base text-[var(--color-main-text)]">{{ item.word }}</span>
              <span v-if="item.phonetic" class="text-xs text-slate-400 font-mono">/{{ item.phonetic }}/</span>
              <span v-if="item.translation" class="text-xs text-slate-500 dark:text-slate-400 truncate">
                {{ item.translation }}
              </span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <span
                v-if="item.collins"
                class="text-[10px] text-amber-500 bg-amber-500/10 px-1.5 py-0.2 rounded border border-amber-500/20"
              >
                {{ '★'.repeat(item.collins) }}
              </span>
              <span
                v-if="item.oxford"
                class="text-[10px] text-sky-500 bg-sky-500/10 px-1.5 py-0.2 rounded border border-sky-500/20"
              >
                牛津
              </span>
              <span class="text-xs text-indigo-500 font-mono">查词 ↵</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 快捷标签区：最近查询 & 考纲词精选 -->
      <div class="max-w-2xl mx-auto w-full flex flex-col gap-3 text-xs">
        <!-- 搜索历史 -->
        <div v-if="searchHistory.length > 0" class="flex items-center gap-2 flex-wrap">
          <span class="text-slate-400 font-medium shrink-0">最近查询:</span>
          <button
            v-for="item in searchHistory"
            :key="item"
            type="button"
            class="px-2.5 py-1 rounded-lg border border-solid border-[var(--color-item-border)] bg-[var(--color-second)] text-[var(--color-main-text)] hover:border-indigo-500 hover:text-indigo-600 transition cursor-pointer"
            @click="doExactSearch(item)"
          >
            {{ item }}
          </button>
          <button
            type="button"
            class="text-slate-400 hover:text-rose-500 border-none bg-transparent cursor-pointer ml-auto"
            @click="clearHistory"
          >
            清空历史
          </button>
        </div>

        <!-- 考纲推荐词 -->
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-slate-400 font-medium shrink-0">核心考纲词:</span>
          <button
            v-for="item in recommendedWords"
            :key="item.w"
            type="button"
            class="px-2.5 py-1 rounded-lg border border-solid border-[var(--color-item-border)] bg-[var(--color-fourth)] text-slate-600 dark:text-slate-300 hover:border-indigo-500 hover:text-indigo-600 transition cursor-pointer"
            @click="doExactSearch(item.w)"
          >
            <span class="font-medium">{{ item.w }}</span>
            <span class="opacity-60 ml-1 text-[11px]">{{ item.label }}</span>
          </button>
        </div>
      </div>

      <!-- 查询中状态 -->
      <div v-if="loading" class="py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
        <div class="w-8 h-8 border-3 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
        <span class="text-xs font-mono">正在检索核心词库...</span>
      </div>

      <!-- 结果卡片：收录词条 -->
      <div
        v-else-if="wordData"
        class="max-w-2xl mx-auto w-full rounded-2xl bg-[var(--color-second,#fff)] border border-solid border-[var(--color-item-border,#e2e8f0)] shadow-xl p-6 sm:p-8 flex flex-col gap-6"
      >
        <div class="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div class="flex items-baseline gap-4 flex-wrap">
              <h2 class="text-4xl font-extrabold font-serif tracking-tight m-0 text-indigo-600 dark:text-indigo-400">
                {{ wordData.word }}
              </h2>
              <div class="flex items-center gap-2.5 text-base text-slate-500 dark:text-slate-400 font-mono">
                <span v-if="wordData.phonetic0">/{{ wordData.phonetic0 }}/</span>
                <VolumeIcon
                  :cb="() => playWordAudio(wordData!.word)"
                  class="text-indigo-500 hover:scale-115 cursor-pointer text-lg"
                />
              </div>
            </div>

            <!-- 考纲徽章 -->
            <div v-if="tagBadges.length" class="flex gap-2 flex-wrap mt-3">
              <span
                v-for="b in tagBadges"
                :key="b.label"
                :class="b.cls"
                class="px-2.5 py-0.5 rounded-md text-xs font-bold tracking-wider"
              >
                {{ b.label }}
              </span>
            </div>
          </div>

          <!-- 加入生词本按钮 -->
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-solid border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-sm font-semibold cursor-pointer hover:bg-amber-500/20 transition active:scale-95 shadow-sm"
            title="收藏至生词本"
            @click="handleCollect"
          >
            <IconFluentStarAdd16Regular class="w-4 h-4" />
            <span>加入生词本</span>
          </button>
        </div>

        <!-- 中文释义 -->
        <div class="rounded-xl p-5 bg-[var(--color-fourth)] border border-solid border-[var(--color-item-border)] flex flex-col gap-3">
          <div class="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">详细释义解析</div>
          <div v-if="wordData.trans && wordData.trans.length" class="flex flex-col gap-2.5">
            <div v-for="(t, idx) in wordData.trans" :key="idx" class="flex items-start gap-3 text-base leading-relaxed">
              <span
                v-if="t.pos"
                class="shrink-0 px-2 py-0.5 rounded text-xs font-bold font-mono bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-solid border-indigo-500/20"
              >
                {{ t.pos }}
              </span>
              <span class="text-[var(--color-main-text)] font-medium">{{ t.cn }}</span>
            </div>
          </div>
          <div v-else class="text-sm text-slate-400">暂无详细词性划分</div>
        </div>

        <!-- 外部词典互联 -->
        <div class="flex items-center justify-between text-xs text-slate-400 pt-3 border-0 border-t border-solid border-[var(--color-item-border)]">
          <span>词典来源: 核心考纲词库</span>
          <div class="flex items-center gap-4 flex-wrap">
            <a
              v-for="link in activeExternalDictLinks"
              :key="link.id"
              :href="getExternalUrl(link.urlTemplate, wordData.word)"
              target="_blank"
              rel="noopener noreferrer"
              class="text-indigo-500 hover:underline"
            >
              {{ link.name }} ↗
            </a>
          </div>
        </div>
      </div>

      <!-- 结果卡片：未收录状态（ECDICT 无该词） -->
      <div
        v-else-if="notFound"
        class="max-w-2xl mx-auto w-full rounded-2xl bg-[var(--color-second,#fff)] border border-solid border-[var(--color-item-border,#e2e8f0)] shadow-xl p-6 sm:p-8 flex flex-col gap-5"
      >
        <div class="flex items-start justify-between gap-4 flex-wrap">
          <div class="flex items-baseline gap-3">
            <h2 class="text-3xl font-bold font-serif m-0 text-slate-700 dark:text-slate-200">
              {{ searchedWord }}
            </h2>
            <VolumeIcon
              :cb="() => playWordAudio(searchedWord)"
              class="text-indigo-500 hover:scale-110 cursor-pointer"
            />
          </div>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-solid border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-semibold cursor-pointer hover:bg-amber-500/20 transition active:scale-95"
            @click="handleCollect"
          >
            <IconFluentStarAdd16Regular class="w-4 h-4" />
            <span>加入生词本</span>
          </button>
        </div>

        <div class="p-4 rounded-xl bg-amber-500/10 border border-solid border-amber-500/20 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
          <div class="font-bold mb-1">💡 本地核心词典暂未收录该单词</div>
          <div>核心词典收录了 2.8 万大纲高频词。当前单词可能是超纲生僻词或特殊派生，已为您无缝提供在线词典查询：</div>
        </div>

        <!-- 外部词典切换 -->
        <div class="flex items-center gap-3 text-xs flex-wrap">
          <div v-if="activeExternalDictLinks.length" class="flex rounded-lg p-0.5 border border-solid border-[var(--color-item-border)] bg-[var(--color-fourth)]">
            <button
              v-for="tab in activeExternalDictLinks"
              :key="tab.id"
              type="button"
              :class="[
                'px-3 py-1 rounded-md text-xs font-medium border-none cursor-pointer transition',
                activeDictionary === tab.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-transparent text-slate-500 hover:text-slate-800'
              ]"
              @click="activeDictionary = tab.id"
            >
              {{ tab.name }}
            </button>
          </div>

          <button
            type="button"
            class="text-xs text-indigo-500 hover:underline bg-transparent border-none cursor-pointer"
            @click="showExternalIframe = !showExternalIframe"
          >
            {{ showExternalIframe ? '收起在线查词框' : '在页面内直接展开释义' }}
          </button>

          <a :href="externalDictUrl" target="_blank" rel="noopener noreferrer" class="ml-auto text-indigo-500 hover:underline">
            在新窗口打开 ↗
          </a>
        </div>

        <div v-if="showExternalIframe" class="rounded-xl overflow-hidden border border-solid border-[var(--color-item-border)]">
          <iframe
            :key="externalDictUrl"
            :src="externalDictUrl"
            class="w-full h-96 border-none bg-white"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
            referrerpolicy="no-referrer"
          />
        </div>
      </div>

      <!-- 初始默认展示：词典特性四宫格 -->
      <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto w-full pt-4">
        <div class="p-5 rounded-2xl bg-[var(--color-second,#fff)] border border-solid border-[var(--color-item-border,#e2e8f0)] flex flex-col gap-2">
          <div class="text-2xl">📚</div>
          <div class="font-bold text-sm text-[var(--color-main-text)]">28,000+ 核心考纲词汇</div>
          <div class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            融合系统全部 69 本官方词书与精选考纲大词库，覆盖初中到专升本、四六级、考研与托福雅思。
          </div>
        </div>

        <div class="p-5 rounded-2xl bg-[var(--color-second,#fff)] border border-solid border-[var(--color-item-border,#e2e8f0)] flex flex-col gap-2">
          <div class="text-2xl">⚡</div>
          <div class="font-bold text-sm text-[var(--color-main-text)]">毫秒级极速本地引擎</div>
          <div class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            基于本地高速索引，毫秒级即搜即显，无网络延迟。
          </div>
        </div>

        <div class="p-5 rounded-2xl bg-[var(--color-second,#fff)] border border-solid border-[var(--color-item-border,#e2e8f0)] flex flex-col gap-2">
          <div class="text-2xl">🎯</div>
          <div class="font-bold text-sm text-[var(--color-main-text)]">智能考纲与柯林斯星级</div>
          <div class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            每一个单词自动标注所属考纲等级徽章与柯林斯星级（★~★★★★★），一眼看懂单词重要度。
          </div>
        </div>

        <div class="p-5 rounded-2xl bg-[var(--color-second,#fff)] border border-solid border-[var(--color-item-border,#e2e8f0)] flex flex-col gap-2">
          <div class="text-2xl">⭐</div>
          <div class="font-bold text-sm text-[var(--color-main-text)]">随时随地收录生词本</div>
          <div class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            查词结果一键点击星标即可收录到个人专属词典或生词本，无缝对接每日打字记忆复习。
          </div>
        </div>
      </div>
    </div>
  </BasePage>
</template>

<style scoped></style>
