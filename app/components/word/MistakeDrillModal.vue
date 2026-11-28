<script setup lang="ts">
import { computed, ref } from 'vue'
import { BaseButton, PopConfirm, Toast } from '@/base'
import Dialog from '@/base/dialog/Dialog.vue'
import { useBaseStore } from '@/core/stores/base'
import { useRuntimeStore } from '@/core/stores/runtime'
import { usePlayWordAudio } from '@/core/hooks/sound'
import { cloneDeep, useNav } from '@/core/utils'
import { getPracticeWordCacheLocal } from '@/core/utils/cache'
import { flushStatToStore, usePracticeWordPersistence } from '@/core/composables/usePracticePersistence'
import type { Word } from '@/core/types'

const model = defineModel<boolean>({ default: false })

const store = useBaseStore()
const runtimeStore = useRuntimeStore()
const playWordAudio = usePlayWordAudio()
const wordPersistence = usePracticeWordPersistence()
const { nav } = useNav()

const searchQuery = ref('')
const isStarting = ref(false)

const wrongWords = computed<Word[]>(() => {
  return Array.isArray(store.wrong?.words) ? store.wrong.words : []
})

const filteredWords = computed<Word[]>(() => {
  const kw = searchQuery.value.trim().toLowerCase()
  if (!kw) return wrongWords.value
  return wrongWords.value.filter(item => {
    if (item.word.toLowerCase().includes(kw)) return true
    const transStr = formatTrans(item).toLowerCase()
    return transStr.includes(kw)
  })
})

function formatTrans(w: any): string {
  if (!w || !w.trans) return ''
  if (Array.isArray(w.trans)) {
    return w.trans
      .map(t => (typeof t === 'string' ? t : `${t.pos || ''} ${t.cn || ''}`.trim()))
      .filter(Boolean)
      .join('； ')
  }
  return String(w.trans)
}

function removeSingleWord(targetWord: string) {
  const idx = store.wrong.words.findIndex(w => w.word === targetWord)
  if (idx >= 0) {
    store.wrong.words.splice(idx, 1)
    store.wrong.length = store.wrong.words.length
    Toast.success(`已移出错词本：${targetWord}`)
  }
}

function clearAllWrongWords() {
  store.wrong.words = []
  store.wrong.length = 0
  Toast.success('已清空错词记录')
}

async function startMistakePractice(targetWords?: Word[]) {
  if (isStarting.value) return
  const list = targetWords && targetWords.length ? targetWords : wrongWords.value
  if (!list.length) {
    Toast.info('当前没有需要复习的错词')
    return
  }

  isStarting.value = true
  try {
    const cache = await getPracticeWordCacheLocal()
    if (cache) {
      flushStatToStore((cache as any)?.statStoreData)
      await wordPersistence.clear()
    }

    runtimeStore.routeData = {
      taskWords: {
        new: [],
        review: cloneDeep(list),
      },
    }

    await store.changeDict(store.wrong)
    model.value = false
    nav('/practice-words/wordWrong', { mode: 'mistake' })
  } catch (e) {
    console.error('启动错词复习失败:', e)
    Toast.error('启动失败，请稍后重试')
  } finally {
    isStarting.value = false
  }
}

function startRandomSubset(count = 10) {
  const all = [...wrongWords.value]
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[all[i], all[j]] = [all[j], all[i]]
  }
  startMistakePractice(all.slice(0, count))
}
</script>

<template>
  <Dialog v-model="model" :close-on-click-bg="true" :header="false" :show-close="false">
    <div
      class="p-6 bg-[var(--bg-card-primary,#fff)] dark:bg-slate-900 rounded-2xl w-full max-w-xl mx-auto flex flex-col max-h-[85vh] text-[var(--color-main-text,#1e293b)] border border-solid border-slate-200/80 dark:border-slate-800 shadow-2xl relative"
    >
      <!-- Header -->
      <div class="flex items-start justify-between pb-4 border-0 border-b border-solid border-slate-100 dark:border-slate-800">
        <div class="flex items-center gap-3">
          <div
            class="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-lg border border-indigo-100 dark:border-indigo-900/50 shrink-0"
          >
            📖
          </div>
          <div>
            <div class="text-base font-bold flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <span>错词本</span>
              <span
                v-if="wrongWords.length"
                class="px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-medium border border-rose-200 dark:border-rose-900/50"
              >
                {{ wrongWords.length }} 个待复习
              </span>
            </div>
            <p class="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
              练习过程中拼错的单词会自动汇总在此，方便集中复习巩固
            </p>
          </div>
        </div>
        <button
          type="button"
          class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer border-none bg-transparent flex items-center justify-center"
          @click="model = false"
        >
          ✕
        </button>
      </div>

      <!-- Content Area -->
      <div class="flex-1 overflow-y-auto py-3 space-y-3 min-h-[200px]">
        <!-- Empty State -->
        <div v-if="!wrongWords.length" class="py-12 flex flex-col items-center justify-center text-center space-y-2">
          <div class="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/60 text-slate-400 center text-xl mb-1">
            📖
          </div>
          <div class="text-sm font-bold text-slate-700 dark:text-slate-300">暂无错词记录</div>
          <p class="text-xs text-slate-400 dark:text-slate-500 max-w-xs leading-relaxed">
            练习过程中拼写错误的单词会自动记录在这里，您可以在此随时集中查看与重新练习。
          </p>
        </div>

        <!-- Words List -->
        <template v-else>
          <!-- 搜索与批量操作栏 -->
          <div class="flex items-center gap-2.5">
            <div class="relative flex-1">
              <svg
                class="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400 pointer-events-none"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                viewBox="0 0 24 24"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
              <input
                v-model="searchQuery"
                type="text"
                placeholder="搜索错词或释义..."
                class="w-full pl-8 pr-7 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[var(--color-main-text)] outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-850 transition shadow-2xs box-border"
              />
              <span
                v-if="searchQuery"
                @click="searchQuery = ''"
                class="absolute right-2.5 top-2 text-xs text-slate-400 cursor-pointer hover:text-slate-600 transition"
              >
                ✕
              </span>
            </div>

            <PopConfirm title="确认清空所有错词记录？" @confirm="clearAllWrongWords">
              <button
                type="button"
                class="px-3 py-2 rounded-xl border border-solid border-slate-200 dark:border-slate-700 hover:border-rose-400 dark:hover:border-rose-600 text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 bg-white dark:bg-slate-800 cursor-pointer transition flex items-center gap-1 shrink-0 shadow-2xs"
                title="清空当前错词本"
              >
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                <span>清空</span>
              </button>
            </PopConfirm>
          </div>

          <!-- Words Container -->
          <div class="space-y-2 max-h-[360px] overflow-y-auto pr-1">
            <div
              v-for="w in filteredWords"
              :key="w.word"
              class="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-solid border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-600 transition shadow-2xs"
            >
              <div class="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  class="w-7 h-7 rounded-lg bg-white dark:bg-slate-700 text-slate-500 hover:text-indigo-600 hover:border-indigo-300 border border-slate-200 dark:border-slate-600 text-xs flex items-center justify-center cursor-pointer transition shrink-0 active:scale-95 shadow-xs"
                  title="朗读发音"
                  @click="playWordAudio(w.word)"
                >
                  <svg class="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  </svg>
                </button>
                <div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="font-bold text-sm text-[var(--color-main-text)]">{{ w.word }}</span>
                    <span v-if="w.phonetic1 || w.phonetic0" class="text-xs font-mono text-slate-400">
                      /{{ w.phonetic1 || w.phonetic0 }}/
                    </span>
                  </div>
                  <div class="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 max-w-sm">
                    {{ formatTrans(w) || '暂无释义' }}
                  </div>
                </div>
              </div>

              <div class="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  class="px-2.5 py-1 rounded-lg text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 hover:border-rose-300 cursor-pointer transition flex items-center gap-1 shadow-2xs"
                  title="从错词本移除"
                  @click="removeSingleWord(w.word)"
                >
                  <span>移出</span>
                </button>
              </div>
            </div>

            <div v-if="!filteredWords.length && searchQuery" class="py-6 text-center text-xs text-slate-400">
              未搜索到匹配的错词
            </div>
          </div>
        </template>
      </div>

      <!-- Footer Action Bar -->
      <div
        v-if="wrongWords.length"
        class="pt-3 border-0 border-t border-solid border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap"
      >
        <div class="text-xs text-slate-400">
          共 <span class="font-semibold text-slate-700 dark:text-slate-200">{{ wrongWords.length }}</span> 个错词待复习
        </div>

        <div class="flex items-center gap-2">
          <button
            v-if="wrongWords.length > 10"
            type="button"
            class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 border-none cursor-pointer transition active:scale-95"
            :disabled="isStarting"
            @click="startRandomSubset(10)"
          >
            随机练习 10 词
          </button>

          <button
            type="button"
            class="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold border-none shadow-sm cursor-pointer transition active:scale-95 flex items-center gap-1.5"
            :disabled="isStarting"
            @click="startMistakePractice()"
          >
            <span>开始复习</span>
            <span>({{ wrongWords.length }})</span>
          </button>
        </div>
      </div>
    </div>
  </Dialog>
</template>
