<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { BaseButton, Dialog, Slider, Toast } from '@/base'
import { useBaseStore } from '@/core/stores/base'
import { useRuntimeStore } from '@/core/stores/runtime'
import { useSettingStore } from '@/core/stores/setting'
import { useDataSyncPersistence } from '@/core/composables/useDataSyncPersistence'
import { flushStatToStore, usePracticeWordPersistence } from '@/core/composables/usePracticePersistence'
import { getPracticeWordCacheLocal } from '@/core/utils/cache'
import { cloneDeep, useNav } from '@/core/utils'
import { WordPracticeMode } from '@/core/types/enum'
import { WordPracticeModeUrlMap } from '@/core/config/env'
import {
  getStageReviewWordPool,
  getStageReviewWindowsSummary,
  sampleStageReviewWords,
  STAGE_REVIEW_WINDOWS,
  type StageReviewWindow,
} from '@/core/utils/stageReview'

const model = defineModel<boolean>({ default: false })

const store = useBaseStore()
const runtimeStore = useRuntimeStore()
const settingStore = useSettingStore()
const dataSync = useDataSyncPersistence()
const wordPersistence = usePracticeWordPersistence()
const { nav } = useNav()

const activeWindow = ref<StageReviewWindow>('yesterday')
const sampleCount = ref(20)
const practiceType = ref<'dictation' | 'listen' | 'review'>('dictation')
const isStarting = ref(false)

// 4 个窗口的实时可用词汇数量概览
const windowsSummary = computed(() => {
  if (!store.sdict?.words?.length) {
    return { yesterday: 0, week: 0, month: 0, all: 0 }
  }
  return getStageReviewWindowsSummary({
    words: store.sdict.words,
    fsrsData: store.fsrsData,
    ignoreSet: store.getIgnoreWordsSet(),
    lastLearnIndex: store.sdict.lastLearnIndex,
  })
})

// 当前选中窗口下的所有可用单词池
const currentPoolWords = computed(() => {
  if (!store.sdict?.words?.length) return []
  return getStageReviewWordPool({
    words: store.sdict.words,
    fsrsData: store.fsrsData,
    window: activeWindow.value,
    ignoreSet: store.getIgnoreWordsSet(),
    lastLearnIndex: store.sdict.lastLearnIndex,
  })
})

const availableCount = computed(() => currentPoolWords.value.length)

// 选中窗口变化时，自适应调整抽题数量
watch(
  [() => activeWindow.value, () => availableCount.value],
  ([, count]) => {
    if (count <= 0) {
      sampleCount.value = 0
    } else if (sampleCount.value > count || sampleCount.value === 0) {
      sampleCount.value = Math.min(20, count)
    }
  },
  { immediate: true }
)

function setPresetCount(num: number) {
  if (availableCount.value <= 0) return
  sampleCount.value = Math.min(num, availableCount.value)
}

function selectAll() {
  if (availableCount.value <= 0) return
  sampleCount.value = availableCount.value
}

const currentWindowMeta = computed(() => {
  return STAGE_REVIEW_WINDOWS.find(w => w.key === activeWindow.value) || STAGE_REVIEW_WINDOWS[0]
})

async function handleStartStageReview() {
  if (!store.sdict?.id) {
    Toast.warning('请先选择一本词典')
    return
  }
  if (availableCount.value <= 0) {
    Toast.warning(`【${currentWindowMeta.value.label}】暂无已学单词，先去学习一些新词吧`)
    return
  }
  if (sampleCount.value <= 0) {
    Toast.warning('请选择需要抽测的单词数量')
    return
  }

  isStarting.value = true
  try {
    const sampleResult = sampleStageReviewWords(currentPoolWords.value, sampleCount.value, activeWindow.value)

    // 清空在途未结练习缓存并落库
    const cache = await getPracticeWordCacheLocal()
    if (cache) {
      flushStatToStore((cache as any)?.statStoreData)
      await wordPersistence.clear()
    }
    await dataSync.saveDictState()

    // 确定对应的做题模式
    let targetMode = WordPracticeMode.Shuffle
    if (practiceType.value === 'listen') {
      targetMode = WordPracticeMode.ListenOnly
    } else if (practiceType.value === 'review') {
      targetMode = WordPracticeMode.Review
    } else {
      targetMode = WordPracticeMode.Shuffle
    }

    settingStore.wordPracticeMode = targetMode

    const targetUrl = (WordPracticeModeUrlMap[targetMode] || '/practice-words') + '/' + store.sdict.id

    const sessionPayload = {
      taskWords: {
        new: [],
        review: cloneDeep(sampleResult.words),
      },
      total: sampleResult.words.length,
      stageReviewMeta: {
        window: activeWindow.value,
        windowLabel: currentWindowMeta.value.label,
        available: sampleResult.available,
        sampled: sampleResult.words.length,
      },
    }

    model.value = false
    Toast.success(`已从【${currentWindowMeta.value.label}】随机打乱抽取 ${sampleResult.words.length} 词`)
    nav(targetUrl, {}, sessionPayload)
  } catch (err) {
    console.error('启动阶段复习失败:', err)
    Toast.error('启动失败，请稍后重试')
  } finally {
    isStarting.value = false
  }
}
</script>

<template>
  <Dialog
    v-model="model"
    title="阶段复习 · 历史抽测"
    :footer="false"
    :padding="true"
    width="680px"
  >
    <div class="color-main space-y-5">
      <!-- 头部说明 -->
      <div class="flex items-center justify-between p-3.5 rounded-2xl bg-violet-50/70 dark:bg-violet-950/30 border border-solid border-violet-200/80 dark:border-violet-800/60">
        <div class="flex items-center gap-2.5 text-xs sm:text-sm">
          <span class="text-2xl">🎯</span>
          <div>
            <div class="font-bold text-violet-900 dark:text-violet-200 text-sm sm:text-base">
              按时间窗口无序大抽测
            </div>
            <div class="text-[12px] text-violet-700/80 dark:text-violet-300/80 mt-0.5">
              当前词典：<span class="font-semibold">{{ store.sdict?.name || '未选词典' }}</span> · 彻底打乱出现顺序，检验真正瞬间反应
            </div>
          </div>
        </div>
        <span class="text-[11px] px-2 py-0.5 rounded-full bg-violet-600 text-white font-medium shrink-0 hidden sm:inline-block">
          自主抽测 · 无弹窗干扰
        </span>
      </div>

      <!-- 时间窗口选择网格 -->
      <div>
        <div class="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2 flex items-center justify-between">
          <span>第一步：选择复习的时间范围</span>
          <span class="text-[11px] text-slate-400 font-normal">点击切换</span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div
            v-for="item in STAGE_REVIEW_WINDOWS"
            :key="item.key"
            @click="activeWindow = item.key"
            class="p-3 rounded-2xl border border-solid cursor-pointer transition relative overflow-hidden select-none"
            :class="[
              activeWindow === item.key
                ? 'border-violet-500 bg-violet-500/10 shadow-sm ring-2 ring-violet-500/20'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700',
            ]"
          >
            <div class="flex items-center justify-between">
              <span class="text-xl">{{ item.icon }}</span>
              <span
                class="px-2 py-0.5 rounded-full text-[11px] font-bold"
                :class="[
                  windowsSummary[item.key] > 0
                    ? 'bg-violet-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400',
                ]"
              >
                {{ windowsSummary[item.key] }} 词
              </span>
            </div>
            <div class="font-bold text-sm sm:text-base mt-2" :class="activeWindow === item.key ? 'text-violet-700 dark:text-violet-300' : ''">
              {{ item.label }}
            </div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {{ item.subLabel }}
            </div>
          </div>
        </div>
        <!-- 窗口说明文本 -->
        <div class="mt-2 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-xl border border-solid border-slate-100 dark:border-slate-800/80">
          💡 {{ currentWindowMeta.description }}
        </div>
      </div>

      <!-- 数量抽取与滑块 -->
      <div v-if="availableCount > 0" class="space-y-3">
        <div class="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center justify-between">
          <span>第二步：自选抽测数量</span>
          <span class="text-xs text-violet-600 dark:text-violet-400 font-bold">
            抽取 {{ sampleCount }} / {{ availableCount }} 词
          </span>
        </div>

        <div class="flex items-center gap-3">
          <Slider
            v-model="sampleCount"
            show-input
            show-text
            class="flex-1"
            :min="availableCount > 0 ? 1 : 0"
            :max="availableCount"
            :step="1"
          />
        </div>

        <!-- 快捷数量按钮 -->
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-xs text-slate-400 shrink-0">快捷预设：</span>
          <button
            v-if="availableCount >= 10"
            type="button"
            class="px-2.5 py-1 rounded-lg text-xs font-medium border border-solid border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition"
            :class="sampleCount === 10 && 'border-violet-500 text-violet-600 font-bold'"
            @click="setPresetCount(10)"
          >
            抽 10 词
          </button>
          <button
            v-if="availableCount >= 20"
            type="button"
            class="px-2.5 py-1 rounded-lg text-xs font-medium border border-solid border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition"
            :class="sampleCount === 20 && 'border-violet-500 text-violet-600 font-bold'"
            @click="setPresetCount(20)"
          >
            抽 20 词
          </button>
          <button
            v-if="availableCount >= 50"
            type="button"
            class="px-2.5 py-1 rounded-lg text-xs font-medium border border-solid border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition"
            :class="sampleCount === 50 && 'border-violet-500 text-violet-600 font-bold'"
            @click="setPresetCount(50)"
          >
            抽 50 词
          </button>
          <button
            type="button"
            class="px-2.5 py-1 rounded-lg text-xs font-medium border border-solid border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition"
            :class="sampleCount === availableCount && 'border-violet-500 text-violet-600 font-bold'"
            @click="selectAll"
          >
            全量抽测 ({{ availableCount }} 词)
          </button>
        </div>
      </div>

      <!-- 空态提示 -->
      <div
        v-else
        class="py-8 text-center bg-slate-50/50 dark:bg-slate-900/30 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800"
      >
        <div class="text-3xl mb-2">🍃</div>
        <div class="font-bold text-slate-700 dark:text-slate-300 text-sm">
          【{{ currentWindowMeta.label }}】暂无可抽测的单词
        </div>
        <div class="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
          只要在词典中完成新词学习，系统便会自动按日期将单词沉淀到时间池中。可以先切换到其他时间范围看看。
        </div>
      </div>

      <!-- 练习形式单选 -->
      <div v-if="availableCount > 0">
        <div class="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">
          第三步：选择抽测形式
        </div>
        <div class="grid grid-cols-3 gap-2.5">
          <div
            @click="practiceType = 'dictation'"
            class="p-2.5 rounded-xl border border-solid cursor-pointer text-center transition"
            :class="[
              practiceType === 'dictation'
                ? 'border-violet-500 bg-violet-500/10 text-violet-700 dark:text-violet-300 font-bold'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300',
            ]"
          >
            <div class="text-sm">✍️ 看义默写</div>
            <div class="text-[11px] opacity-70 mt-0.5">看中文全拼盲打</div>
          </div>

          <div
            @click="practiceType = 'listen'"
            class="p-2.5 rounded-xl border border-solid cursor-pointer text-center transition"
            :class="[
              practiceType === 'listen'
                ? 'border-violet-500 bg-violet-500/10 text-violet-700 dark:text-violet-300 font-bold'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300',
            ]"
          >
            <div class="text-sm">🎧 盲打听写</div>
            <div class="text-[11px] opacity-70 mt-0.5">只放发音听音拼写</div>
          </div>

          <div
            @click="practiceType = 'review'"
            class="p-2.5 rounded-xl border border-solid cursor-pointer text-center transition"
            :class="[
              practiceType === 'review'
                ? 'border-violet-500 bg-violet-500/10 text-violet-700 dark:text-violet-300 font-bold'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300',
            ]"
          >
            <div class="text-sm">🧠 完整复习流</div>
            <div class="text-[11px] opacity-70 mt-0.5">自测 + 听写 + 默写</div>
          </div>
        </div>
      </div>

      <!-- 底部操作按钮 -->
      <div class="flex items-center justify-end gap-3 pt-3 border-0 border-t border-solid border-slate-100 dark:border-slate-800">
        <BaseButton type="info" @click="model = false">
          取消
        </BaseButton>
        <button
          type="button"
          :disabled="availableCount <= 0 || isStarting"
          class="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold cursor-pointer border-none shadow-sm transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
          @click="handleStartStageReview"
        >
          <span v-if="isStarting">准备中...</span>
          <span v-else>
            开启【{{ currentWindowMeta.label }}】抽测 ({{ sampleCount }} 词)
          </span>
          <span>→</span>
        </button>
      </div>
    </div>
  </Dialog>
</template>
