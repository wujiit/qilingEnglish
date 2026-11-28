<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { BaseIcon, VolumeIcon } from '@/base'
import { queryWord, suggestWords, type WordSuggestItem } from '@/core/apis/words'
import { usePlayWordAudio } from '@/core/hooks/sound'
import { closeWordSearch, wordSearchState } from '@/core/hooks/useWordSearch'
import { openWordCollectPicker } from '@/core/hooks/useWordCollectPicker'
import { useSystemSettings } from '@/core/composables/useSystemSettings'
import { getDefaultWord } from '@/core/types/func'
import type { Word } from '@/core/types'
import { trackAnalyticsEvent } from '@/core/utils/analytics'

const playWordAudio = usePlayWordAudio()
const { settings: systemSettings } = useSystemSettings()

const inputRef = ref<HTMLInputElement | null>(null)
const modalRef = ref<HTMLElement | null>(null)
const queryText = ref('')
const loading = ref(false)
const suggestions = ref<WordSuggestItem[]>([])
const selectedSuggestIndex = ref(-1)

const wordData = ref<Word | null>(null)
const notFound = ref(false)
const searchedWord = ref('')

// 搜索历史（保存在 localStorage）
const searchHistory = ref<string[]>([])
const maxHistory = 10

// 外部词典选择（未收录时的兜底）
const dictionaryTabs = [
  { value: 'youdao', label: '有道词典' },
  { value: 'iciba', label: '金山词霸' },
] as const
const activeDictionary = ref<(typeof dictionaryTabs)[number]['value']>('youdao')
const showExternalIframe = ref(false)

const externalDictUrl = computed(() => {
  const w = encodeURIComponent(searchedWord.value)
  return activeDictionary.value === 'iciba'
    ? `https://www.iciba.com/word?w=${w}`
    : `https://dict.youdao.com/result?word=${w}&lang=en`
})

const recommendedWords = ['diligent', 'resilient', 'perspective', 'ubiquitous', 'elaborate', 'efficient', 'potential']

// 标签徽章计算（考纲、柯林斯、牛津）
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
      if (saved) {
        searchHistory.value = JSON.parse(saved)
      }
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
  if (import.meta.client) {
    localStorage.removeItem('tw_word_search_history')
  }
}

let suggestTimer: any = null

function onInput() {
  wordData.value = null
  notFound.value = false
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

  // 记录离线词典查询事件
  trackAnalyticsEvent({
    event_type: 'dict_search',
    meta: w,
  })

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
  if (!wordSearchState.visible) return

  if (e.key === 'Escape') {
    e.preventDefault()
    closeWordSearch()
    return
  }

  // 联想词键盘上下选择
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

// 全局监听快捷键 Ctrl + K / Cmd + K 呼出查词浮窗
function onGlobalKeydown(e: KeyboardEvent) {
  if (!systemSettings.value.ecdict_search_enabled) return
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
    e.preventDefault()
    wordSearchState.visible = !wordSearchState.visible
    return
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

watch(
  () => wordSearchState.visible,
  visible => {
    if (visible) {
      loadHistory()
      nextTick(() => {
        inputRef.value?.focus()
        if (wordSearchState.initialQuery) {
          queryText.value = wordSearchState.initialQuery
          doExactSearch(wordSearchState.initialQuery)
        }
      })
    } else {
      queryText.value = ''
      wordData.value = null
      notFound.value = false
      suggestions.value = []
    }
  }
)

onMounted(() => {
  loadHistory()
  window.addEventListener('keydown', onGlobalKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="wordSearchState.visible && systemSettings.ecdict_search_enabled"
        class="fixed inset-0 z-[10000] flex items-start justify-center p-4 pt-12 sm:pt-20 bg-black/60 backdrop-blur-sm overflow-y-auto"
        @click.self="closeWordSearch"
      >
        <div
          ref="modalRef"
          class="w-full max-w-2xl rounded-2xl bg-[var(--color-second,#fff)] border border-solid border-[var(--color-item-border,#e2e8f0)] shadow-2xl overflow-hidden transition-all duration-200 text-[var(--color-main-text)] flex flex-col mb-10"
          @keydown="onKeydown"
        >
          <!-- 顶部搜索输入条 -->
          <div class="flex items-center px-4 py-3.5 border-0 border-b border-solid border-[var(--color-item-border)] bg-[var(--color-third,transparent)] gap-3">
            <IconFluentSearch20Regular class="w-5 h-5 text-indigo-500 shrink-0" />
            <input
              ref="inputRef"
              v-model="queryText"
              type="text"
              class="flex-1 bg-transparent border-none outline-none text-base font-medium text-[var(--color-main-text)] placeholder-slate-400"
              placeholder="输入英文单词搜索（按 Enter 精确查询）..."
              autocomplete="off"
              spellcheck="false"
              @input="onInput"
            />
            <button
              v-if="queryText"
              type="button"
              class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 border-none bg-transparent cursor-pointer rounded-full transition"
              title="清空输入"
              @click="clearQuery"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
            <kbd class="text-[10px] px-2 py-0.5 rounded border border-solid border-[var(--color-item-border)] bg-[var(--color-fourth)] text-slate-400 font-mono hidden sm:inline-block">ESC 关闭</kbd>
            <button
              type="button"
              class="text-slate-400 hover:text-rose-500 p-1 border-none bg-transparent cursor-pointer rounded-lg transition"
              @click="closeWordSearch"
            >
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>

          <!-- 载入中动画 -->
          <div v-if="loading" class="py-12 flex flex-col items-center justify-center gap-3 text-slate-400">
            <div class="w-7 h-7 border-3 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
            <span class="text-xs font-mono">正在检索核心词库...</span>
          </div>

          <!-- 查询结果：详细单词卡片 -->
          <div v-else-if="wordData" class="p-6 flex flex-col gap-4">
            <div class="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <div class="flex items-baseline gap-3 flex-wrap">
                  <h2 class="text-3xl font-extrabold font-serif tracking-tight m-0 text-indigo-600 dark:text-indigo-400">
                    {{ wordData.word }}
                  </h2>
                  <div class="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 font-mono">
                    <span v-if="wordData.phonetic0">/{{ wordData.phonetic0 }}/</span>
                    <VolumeIcon
                      :cb="() => playWordAudio(wordData!.word)"
                      class="text-indigo-500 hover:scale-110 cursor-pointer"
                    />
                  </div>
                </div>

                <!-- 考纲徽章 -->
                <div v-if="tagBadges.length" class="flex gap-1.5 flex-wrap mt-2.5">
                  <span
                    v-for="b in tagBadges"
                    :key="b.label"
                    :class="b.cls"
                    class="px-2 py-0.5 rounded text-[11px] font-bold tracking-wider"
                  >
                    {{ b.label }}
                  </span>
                </div>
              </div>

              <!-- 右侧快捷操作 -->
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-solid border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-medium cursor-pointer hover:bg-amber-500/20 transition active:scale-95"
                  title="收藏至生词本"
                  @click="handleCollect"
                >
                  <IconFluentStarAdd16Regular class="w-4 h-4" />
                  <span>加入生词本</span>
                </button>
              </div>
            </div>

            <!-- 中文释义 -->
            <div class="rounded-xl p-4 bg-[var(--color-fourth)] border border-solid border-[var(--color-item-border)] flex flex-col gap-2 mt-1">
              <div class="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-0.5 font-mono">释义解析</div>
              <div v-if="wordData.trans && wordData.trans.length" class="flex flex-col gap-2">
                <div v-for="(t, idx) in wordData.trans" :key="idx" class="flex items-start gap-2.5 text-sm leading-relaxed">
                  <span
                    v-if="t.pos"
                    class="shrink-0 px-1.5 py-0.5 rounded text-xs font-bold font-mono bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-solid border-indigo-500/20"
                  >
                    {{ t.pos }}
                  </span>
                  <span class="text-[var(--color-main-text)] font-medium">{{ t.cn }}</span>
                </div>
              </div>
              <div v-else class="text-xs text-slate-400">暂无详细词性划分</div>
            </div>

            <!-- 底部辅助外链 -->
            <div class="flex items-center justify-between text-xs text-slate-400 pt-2 border-0 border-t border-solid border-[var(--color-item-border)]">
              <span>词库状态: 核心考纲词库已收录</span>
              <div class="flex items-center gap-3">
                <a :href="`https://dict.youdao.com/result?word=${encodeURIComponent(wordData.word)}&lang=en`" target="_blank" rel="noopener noreferrer" class="text-indigo-500 hover:underline">
                  有道词典 ↗
                </a>
                <a :href="`https://www.iciba.com/word?w=${encodeURIComponent(wordData.word)}`" target="_blank" rel="noopener noreferrer" class="text-indigo-500 hover:underline">
                  金山词霸 ↗
                </a>
              </div>
            </div>
          </div>

          <!-- 查询结果：未收录状态（ECDICT 无该单词） -->
          <div v-else-if="notFound" class="p-6 flex flex-col gap-4">
            <div class="flex items-start justify-between gap-4 flex-wrap">
              <div class="flex items-baseline gap-3 flex-wrap">
                <h2 class="text-2xl font-bold font-serif m-0 text-slate-700 dark:text-slate-200">
                  {{ searchedWord }}
                </h2>
                <VolumeIcon
                  :cb="() => playWordAudio(searchedWord)"
                  class="text-indigo-500 hover:scale-110 cursor-pointer"
                />
              </div>

              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-solid border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-medium cursor-pointer hover:bg-amber-500/20 transition active:scale-95"
                title="收藏至生词本"
                @click="handleCollect"
              >
                <IconFluentStarAdd16Regular class="w-4 h-4" />
                <span>加入生词本</span>
              </button>
            </div>

            <!-- 提示横幅 -->
            <div class="p-4 rounded-xl bg-amber-500/10 border border-solid border-amber-500/20 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
              <span class="text-base shrink-0">💡</span>
              <div class="flex-1 leading-relaxed">
                <div>核心词典（收录 2.8 万大纲高频词）暂未收录该生僻词或特殊变形。</div>
                <div class="mt-1 text-slate-500 dark:text-slate-400">发音与生词收藏依然可用，系统已为您准备好在线词典查询：</div>
              </div>
            </div>

            <!-- 在线词典切换 -->
            <div class="flex items-center gap-3 text-xs">
              <div class="flex rounded-lg p-0.5 border border-solid border-[var(--color-item-border)] bg-[var(--color-fourth)]">
                <button
                  v-for="tab in dictionaryTabs"
                  :key="tab.value"
                  type="button"
                  :class="[
                    'px-3 py-1 rounded-md text-xs font-medium border-none cursor-pointer transition',
                    activeDictionary === tab.value
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  ]"
                  @click="activeDictionary = tab.value"
                >
                  {{ tab.label }}
                </button>
              </div>

              <button
                type="button"
                class="text-xs text-indigo-500 hover:underline bg-transparent border-none cursor-pointer"
                @click="showExternalIframe = !showExternalIframe"
              >
                {{ showExternalIframe ? '收起在线查词框' : '在弹窗内直接查看释义' }}
              </button>

              <a
                :href="externalDictUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="ml-auto text-indigo-500 hover:underline"
              >
                在新窗口打开 ↗
              </a>
            </div>

            <!-- 嵌入 iframe -->
            <div v-if="showExternalIframe" class="rounded-xl overflow-hidden border border-solid border-[var(--color-item-border)]">
              <iframe
                :key="externalDictUrl"
                :src="externalDictUrl"
                class="w-full h-80 border-none bg-white"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
                referrerpolicy="no-referrer"
              />
            </div>
          </div>

          <!-- 联想建议列表 -->
          <div v-else-if="suggestions.length > 0" class="divide-y divide-solid divide-[var(--color-item-border)] max-h-96 overflow-y-auto">
            <div
              v-for="(item, idx) in suggestions"
              :key="item.word"
              :class="[
                'px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors',
                selectedSuggestIndex === idx
                  ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                  : 'hover:bg-[var(--color-fourth)]'
              ]"
              @click="doExactSearch(item.word)"
            >
              <div class="flex items-baseline gap-2.5 min-w-0">
                <span class="font-bold text-sm text-[var(--color-main-text)]">{{ item.word }}</span>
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
                <span class="text-[11px] text-slate-400 font-mono">↵ 查词</span>
              </div>
            </div>
          </div>

          <!-- 空白状态：最近查询 & 常用推荐 -->
          <div v-else class="p-5 flex flex-col gap-4 text-xs">
            <!-- 历史记录 -->
            <div v-if="searchHistory.length > 0">
              <div class="flex items-center justify-between text-slate-400 mb-2">
                <span class="font-bold uppercase tracking-wider font-mono">最近查询</span>
                <button
                  type="button"
                  class="text-slate-400 hover:text-rose-500 border-none bg-transparent cursor-pointer text-xs"
                  @click="clearHistory"
                >
                  清空历史
                </button>
              </div>
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="item in searchHistory"
                  :key="item"
                  type="button"
                  class="px-2.5 py-1 rounded-lg border border-solid border-[var(--color-item-border)] bg-[var(--color-fourth)] text-[var(--color-main-text)] hover:border-indigo-500 hover:text-indigo-600 transition cursor-pointer"
                  @click="doExactSearch(item)"
                >
                  {{ item }}
                </button>
              </div>
            </div>

            <!-- 推荐词汇 -->
            <div>
              <div class="text-slate-400 mb-2 font-bold uppercase tracking-wider font-mono">核心考纲词精选</div>
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="word in recommendedWords"
                  :key="word"
                  type="button"
                  class="px-2.5 py-1 rounded-lg border border-solid border-[var(--color-item-border)] bg-[var(--color-fourth)] text-slate-600 dark:text-slate-300 hover:border-indigo-500 hover:text-indigo-600 transition cursor-pointer"
                  @click="doExactSearch(word)"
                >
                  {{ word }}
                </button>
              </div>
            </div>

            <!-- 词典说明提示 -->
            <div class="mt-2 p-3 rounded-xl bg-indigo-500/5 border border-solid border-indigo-500/10 text-slate-400 flex items-center justify-between">
              <span>核心词库：收录中高考、四六级、专四八、考研、雅思、托福、GRE 核心考纲词。</span>
              <span class="text-indigo-500 font-mono shrink-0 ml-2">毫秒级极速直出</span>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.15s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
