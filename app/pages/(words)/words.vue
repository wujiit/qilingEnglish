<script setup lang="ts">
import { useBaseStore } from '@/core/stores/base.ts'
import { useSystemSettings } from '@/core/composables/useSystemSettings'
import { useRouter } from 'vue-router'
import {
  BaseButton,
  BaseIcon,
  BasePage,
  Calendar,
  DeleteIcon,
  Dialog,
  OptionButton,
  PopConfirm,
  Progress,
  Switch,
  Toast,
  Tooltip,
} from '@/base'
import {
  _getAccomplishDate,
  isSameDictResource,
  _getDictDataByUrl,
  _nextTick,
  debounce,
  getShufflePracticeWords,
  isMobile,
  loadJsLib,
  msToHourMinute,
  resourceWrap,
  safeFetchJson,
  type ShufflePracticeSetting,
  total,
  useNav,
} from '@/core/utils'
import type { DictResource, Statistics } from '@/core/types/types.ts'
import { getTodayStudyWords, type TodayStudyWordItem } from '@/core/utils/todayWords.ts'
import { onMounted, onUnmounted, watch } from 'vue'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import Book from '@/components/Book.vue'
import { getDefaultDict } from '@/core/types/func.ts'
import PracticeSettingDialog from '@/components/word/PracticeSettingDialog.vue'
import ChangeLastPracticeIndexDialog from '@/components/word/ChangeLastPracticeIndexDialog.vue'
import { useSettingStore } from '@/core/stores/setting.ts'
import { useUserStore } from '@/core/stores/user.ts'
import { useAccountSync } from '@/core/composables/useAccountSync.ts'
import { useFetch } from '@vueuse/core'
import {
  APP_NAME,
  DICT_LIST,
  LIB_JS_URL,
  Old_Host,
  Origin,
  TourConfig,
  WordPracticeModeNameMap,
  WordPracticeModeUrlMap,
} from '@/core/config/env.ts'
import PracticeWordListDialog from '@/components/word/PracticeWordListDialog.vue'
import ShufflePracticeSettingDialog from '@/components/word/ShufflePracticeSettingDialog.vue'
import { flushStatToStore } from '@/core/composables/usePracticePersistence'
import { useDataSyncPersistence } from '@/core/composables/useDataSyncPersistence'
import { WordPracticeMode } from '@/core/types/enum.ts'
import {
  type PracticeWordCache,
  UnsupportedPracticeCacheVersionError,
  usePracticeWordPersistence,
} from '@/core/composables/practice-words/practice-word-session.ts'
import dayjs from 'dayjs'
import { getActiveCustomFlowId, getUserFlow } from '@/core/composables/practice-words/practice-flow-runtime.ts'
import { createStudyTask } from '@/core/composables/practice-words/study-task.ts'
import StageReviewDialog from '@/components/word/StageReviewDialog.vue'
import { getStageReviewWindowsSummary, getStudyWordsByDate } from '@/core/utils/stageReview'
import { openWordSearch } from '@/core/hooks/useWordSearch'

const store = useBaseStore()
const settingStore = useSettingStore()
const userStore = useUserStore()
const accountSync = useAccountSync()
const { settings: systemSettings } = useSystemSettings()
const wordPersistence = usePracticeWordPersistence()
const dataSync = useDataSyncPersistence()
const router = useRouter()
const { nav } = useNav()
const runtimeStore = useRuntimeStore()
let loading = $ref(true)
let isSaveData = $ref(false)
let unsupportedCacheVersion = false

async function loadPracticeCache() {
  try {
    return await wordPersistence.load()
  } catch (error) {
    if (!(error instanceof UnsupportedPracticeCacheVersionError)) throw error
    unsupportedCacheVersion = true
    Toast.error('练习缓存来自更高版本，请升级后再继续')
    return null
  }
}

const shouldShowDialogPracticeMode = [WordPracticeMode.Shuffle, WordPracticeMode.ShuffleWordsTest]

useSeoMeta({
  title: `在线背单词与英语打字练习｜${APP_NAME}`,
  description: '在电脑上选择 CET-4、CET-6、考研、GRE、IELTS 等词库，通过键盘跟打、拼写和科学间隔复习高效背单词。',
  ogTitle: `在线背单词与英语打字练习｜${APP_NAME}`,
  ogDescription: '在电脑上用键盘打字背单词，支持 50+ 词库和科学间隔复习。',
  twitterTitle: `在线背单词与英语打字练习｜${APP_NAME}`,
  twitterDescription: '在电脑上用键盘打字背单词，支持 50+ 词库和科学间隔复习。',
})

let practiceData = $ref<PracticeWordCache>({
  taskWords: {
    new: [],
    review: [],
  },
} as any)
let dueReviewCount = $ref(0)

function refreshStudyTask() {
  const result = createStudyTask()
  practiceData.taskWords = result.taskWords
  dueReviewCount = result.dueReviewCount
  return result
}

function toggleAutoAddRandomReview(enabled: boolean) {
  settingStore.autoAddRandomReviewWhenNoDue = enabled
  const result = refreshStudyTask()
  if (!enabled) return
  if (result.randomReviewCount > 0) {
    Toast.success(`已将 ${result.randomReviewCount} 个随机复习词加入本次学习`)
  } else {
    Toast.warning('暂无单词可以复习，先学习一些新词后再来看看吧')
  }
}

function handleQuickReinforceReview() {
  if (!store.sdict.id) {
    Toast.warning('请先选择一本词典')
    return
  }
  if (!store.sdict.lastLearnIndex || store.sdict.lastLearnIndex <= 0) {
    Toast.info('当前词典暂无已学词，先学习新词即可生成艾宾浩斯复习任务')
    return
  }
  if (practiceData?.taskWords?.review?.length) {
    startPractice(WordPracticeMode.Review, true)
    return
  }
  if (!settingStore.autoAddRandomReviewWhenNoDue) {
    toggleAutoAddRandomReview(true)
  }
  if (practiceData?.taskWords?.review?.length) {
    startPractice(WordPracticeMode.Review, true)
  } else {
    startPractice(WordPracticeMode.Shuffle, true)
  }
}

const effectiveReviewRatio = $computed(() => {
  const dict = store.sdict
  const isEnd = dict.length !== 1 && dict.lastLearnIndex >= dict.length - 1
  return isEnd ? settingStore.wordReviewRatio || 1 : settingStore.wordReviewRatio
})

const reviewWordLimit = $computed(() => {
  return Math.max(0, Math.floor(store.sdict.perDayStudyNumber * effectiveReviewRatio))
})

const reviewWordTip = $computed(() => {
  const dailyGoal = store.sdict.perDayStudyNumber
  const actualCount = practiceData?.taskWords?.review?.length ?? 0
  const rule = `复习词来自记忆曲线中今天及以前到期的已学单词，并会排除本组新词、已掌握词和已忽略词。“${effectiveReviewRatio} 倍”只决定数量上限：每日新词目标 ${dailyGoal} × ${effectiveReviewRatio}，本组最多安排 ${reviewWordLimit} 个。\n`

  if (isSaveData) {
    return `${rule}当前是已生成的未完成任务，共安排 ${actualCount} 个复习词；\n实际数量取决于任务生成时符合条件的到期词，不会用未到期词补足。`
  }
  if (reviewWordLimit === 0) {
    return `${rule}当前数量上限为 0，因此本组不安排复习词。`
  }
  if (dueReviewCount === 0 && actualCount > 0) {
    return `${rule}当前没有到期复习词，已按“加入随机复习”设置从已学单词中随机加入 ${actualCount} 个。`
  }
  if (actualCount < reviewWordLimit) {
    return `${rule}当前只有 ${actualCount} 个符合条件的到期词，因此本组安排 ${actualCount} 个，不会用未到期词补足。`
  }
  return `${rule}当前本组安排 ${actualCount} 个，已达到数量上限。`
})

async function resetCacheData() {
  if (unsupportedCacheVersion) return
  isSaveData && flushStatToStore(practiceData.statStoreData)
  isSaveData = false
  practiceData.practiceData = null
  practiceData.statStoreData = null
  practiceData.sessionSnapshot = undefined
  await wordPersistence.clear()
}

// runtimeStore.globalLoading练习界面，退出时会调用一个保存，可能会卡住。当调用完成再init
//  immediate: true 比 onUmMounted 先执行，只能延时执行
watch(
  [() => store.load, () => runtimeStore.globalLoading],
  debounce(([a, b]) => {
    if (a && !b) {
      init()
      _nextTick(async () => {
        const Shepherd = await loadJsLib('Shepherd', LIB_JS_URL.SHEPHERD)
        const tour = new Shepherd.Tour(TourConfig)
        tour.on('cancel', () => {
          localStorage.setItem('tour-guide', '1')
        })
        tour.addStep({
          id: 'step1',
          text: '点击这里选择一本词典开始学习',
          attachTo: {
            element: '#step1',
            on: 'bottom',
          },
          buttons: [
            {
              text: `下一步（1/${TourConfig.total}）`,
              action() {
                tour.next()
                router.push('/dict-list')
              },
            },
          ],
        })
        const r = localStorage.getItem('tour-guide')
        if (settingStore.first && !r && !isMobile()) tour.start()
      }, 500)
    }
  }),
  { immediate: true }
)

async function onvisibilitychange() {
  if (!document.hidden) {
    //当页面可见时，检查是否需要从缓存恢复
    const d = await loadPracticeCache()
    if (d) {
      practiceData = d
      isSaveData = true
    }
  }
}

async function init() {
  try {
    document.removeEventListener('visibilitychange', onvisibilitychange)
    document.addEventListener('visibilitychange', onvisibilitychange)

    let dictList = await safeFetchJson<any[]>(resourceWrap(DICT_LIST.WORD.ALL), [])
    if (Array.isArray(dictList) && dictList.length) {
      store.word.bookList.forEach(b => {
        if (!b.custom && !b.system) {
          const matched = dictList.find(d => String(d.id) === String(b.id) || d.enName === b.id || d.enName === b.enName)
          if (matched) {
            if (!b.url && matched.url) b.url = matched.url
            if (!b.language && matched.language) b.language = matched.language
            if (!b.category && matched.category) b.category = matched.category
            if ((!b.length || b.length === 0) && matched.length) b.length = matched.length
            if (!b.source && matched.source) b.source = matched.source
            if (!b.license && matched.license) b.license = matched.license
            if (!b.licenseUrl && matched.licenseUrl) b.licenseUrl = matched.licenseUrl
            if (!b.licenseNote && matched.licenseNote) b.licenseNote = matched.licenseNote
            if (!b.description && matched.description) b.description = matched.description
          }
        }
      })
    }

    // 1. 纯动态同步：若某词库已在后台被管理员删除/下架（且非用户自定义 custom 词库），自动从本地列表清理
    if (Array.isArray(store.word.bookList) && Array.isArray(dictList) && dictList.length) {
      const originalLen = store.word.bookList.length
      store.word.bookList = store.word.bookList.filter((b, idx) => {
        if (idx < 3) return true
        if (b.custom) return true
        return dictList.some(v => String(v.id) === String(b.id) || v.enName === b.enName || v.url === b.url)
      })
      if (store.word.bookList.length !== originalLen && store.word.studyIndex >= store.word.bookList.length) {
        store.word.studyIndex = store.word.bookList.length > 3 ? 3 : -1
      }
    }

    // 2. 校验当前词库是否有效（官方词库必须动态存在于后台最新的 dictList 中）
    let studyIndex = store.word.studyIndex
    let isCurrentDictValid = false
    if (studyIndex >= 3 && store.word.bookList[studyIndex]) {
      const cur = store.word.bookList[studyIndex]
      if (cur.custom) {
        isCurrentDictValid = true
      } else if (Array.isArray(dictList) && dictList.length) {
        isCurrentDictValid = dictList.some(v => String(v.id) === String(cur.id) || v.enName === cur.enName || v.url === cur.url)
      }
    }

    // 3. 如果当前选中的词库在后台被删除，纯动态切换为后台最新列表中推荐的首本可用词库
    if (!isCurrentDictValid) {
      const defaultOfficial = Array.isArray(dictList) && dictList.length
        ? (dictList.find(v => v.recommended && !v.hidden) || dictList.find(v => !v.hidden) || dictList[0])
        : null
      if (defaultOfficial) {
        try {
          const dictData = await _getDictDataByUrl(defaultOfficial)
          const newDict = getDefaultDict({
            ...defaultOfficial,
            words: dictData?.words || [],
            length: dictData?.words?.length || defaultOfficial.length || 0,
          })
          const existingIdx = store.word.bookList.findIndex(b => isSameDictResource(b, newDict))
          if (existingIdx >= 3) {
            store.word.studyIndex = existingIdx
            store.word.bookList[existingIdx] = newDict
          } else {
            store.word.bookList.push(newDict)
            store.word.studyIndex = store.word.bookList.length - 1
          }
          await resetCacheData()
          await dataSync.saveDictState()
        } catch (e) {
          console.warn('默认官方词库装载失败:', e)
          store.word.studyIndex = -1
        }
      } else {
        store.word.studyIndex = -1
      }
    } else {
      // 4. 当前词库有效，先精准矫正当前词库的官方元数据（确保 url, language, category, length 完备）
      const curBook = store.word.bookList[store.word.studyIndex]
      if (curBook && !curBook.custom) {
        let r = Array.isArray(dictList)
          ? dictList.find(v => String(v.id) === String(curBook.id) || v.enName === curBook.id || v.enName === curBook.enName)
          : null
        if (r) {
          if (!curBook.url && r.url) curBook.url = r.url
          if (!curBook.language && r.language) curBook.language = r.language
          if (!curBook.category && r.category) curBook.category = r.category
          if ((!curBook.length || curBook.length === 0) && r.length) curBook.length = r.length
          if (!curBook.source && r.source) curBook.source = r.source
          if (!curBook.license && r.license) curBook.license = r.license
          if (!curBook.licenseUrl && r.licenseUrl) curBook.licenseUrl = r.licenseUrl
          if (!curBook.licenseNote && r.licenseNote) curBook.licenseNote = r.licenseNote
          if (!curBook.description && r.description) curBook.description = r.description
        }

        // 若当前未缓存单词内容，拉取词库单词详情
        if (!curBook.words?.length) {
          let dict = await _getDictDataByUrl(curBook)
          if (dict?.words?.length) {
            curBook.words = dict.words
            curBook.length = dict.words.length
            if (dict.url) curBook.url = dict.url
          } else if (r?.length && (!curBook.length || curBook.length === 0)) {
            // 网络暂未返回时，保全官方词量，绝不清零
            curBook.length = r.length
          }
        }

        // 纠正进度逻辑：仅当全书词量 > 0 且 lastLearnIndex >= length 时，才判定为整书完成
        if (curBook.length > 0 && (curBook.lastLearnIndex || 0) >= curBook.length) {
          curBook.lastLearnIndex = curBook.length
          curBook.complete = true
        } else if (curBook.length > 0 && (curBook.lastLearnIndex || 0) < curBook.length) {
          curBook.complete = false
        }
      }
    }

    if (store.sdict.words?.length) {
      const d = await loadPracticeCache()
      if (d) {
        practiceData = d
        isSaveData = true
      } else if (!unsupportedCacheVersion) {
        refreshStudyTask()
      }
    }
  } catch (err) {
    console.warn('首页数据初始化提示:', err)
  } finally {
    loading = false
  }
}

async function startPractice(practiceMode: WordPracticeMode, resetCache: boolean = false): Promise<void> {
  if (unsupportedCacheVersion) {
    Toast.error('当前客户端无法读取这份练习缓存，请升级后再继续')
    return
  }
  if (practiceMode === WordPracticeMode.Custom) {
    const activeCustomFlowId = getActiveCustomFlowId()
    if (!activeCustomFlowId || !getUserFlow(activeCustomFlowId)) {
      Toast.warning('请先创建并激活一个自定义流程')
      router.push('/practice-flow-editor')
      return
    }
  }
  if (resetCache) await resetCacheData()

  if (shouldShowDialogPracticeMode.includes(practiceMode) && !isSaveData) {
    editingWordPracticeMode = practiceMode
    showShufflePracticeSettingDialog = true
    return
  }

  if (store.sdict.id) {
    // 核心安全前置保障：若当前词库数据尚未下载完成（大词库如自考英语二 3.6MB），静默预载并刷新任务，防止空任务传入练习页导致 Abort 与 0 词打回
    if (!store.sdict.words?.length && !store.sdict.custom && !store.sdict.system) {
      try {
        const fullDict = await _getDictDataByUrl(store.sdict)
        if (fullDict?.words?.length) {
          store.sdict.words = fullDict.words
          store.sdict.length = fullDict.words.length
          if (fullDict.url) store.sdict.url = fullDict.url
          refreshStudyTask()
        }
      } catch (loadErr) {
        console.warn('进入练习前预载词典出现微扰:', loadErr)
      }
    }

    // 确保练习任务词表最新
    if (!practiceData.taskWords?.new?.length && !practiceData.taskWords?.review?.length && store.sdict.words?.length) {
      refreshStudyTask()
    }

    settingStore.wordPracticeMode = practiceMode

    window.umami?.track('startStudyWord', {
      name: store.sdict.name,
      index: String(store.sdict.lastLearnIndex),
      perDayStudyNumber: String(store.sdict.perDayStudyNumber),
      custom: store.sdict.custom,
      complete: store.sdict.complete,
      wordPracticeMode: String(settingStore.wordPracticeMode),
    })
    //把是否是第一次设置为false
    if (settingStore.first) settingStore.first = false
    nav(WordPracticeModeUrlMap[practiceMode] + '/' + store.sdict.id, {}, practiceData)
  } else {
    window.umami?.track('no-dict')
    Toast.warning('请先选择一本词典')
  }
}

function freePractice() {
  startPractice(WordPracticeMode.Free, settingStore.wordPracticeMode !== WordPracticeMode.Free)
}

function systemPractice() {
  const currentMode = settingStore.wordPracticeMode
  const isFree = currentMode === WordPracticeMode.Free
  startPractice(isFree ? WordPracticeMode.System : currentMode, isFree)
}

let editingWordPracticeMode = $ref(0)

let showPracticeSettingDialog = $ref(false)
let showShufflePracticeSettingDialog = $ref(false)
let showChangeLastPracticeIndexDialog = $ref(false)
let showPracticeWordListDialog = $ref(false)

type StudyDayRow = Statistics & { dictName: string }

let showStudyDayDialog = $ref(false)
let selectedStudyDateKey = $ref('')
let studyDayRecords = $ref<StudyDayRow[]>([])

let todayStudyWords = $ref<TodayStudyWordItem[]>([])
let showTodayWordsModal = $ref(false)
let todayWordSearchKey = $ref('')

const todayWordsCount = $computed(() => todayStudyWords.length)
const perfectWordsCount = $computed(() => todayStudyWords.filter(w => !w.wrongTimes || w.wrongTimes === 0).length)
const errorWordsCount = $computed(() => todayStudyWords.filter(w => w.wrongTimes && w.wrongTimes > 0).length)

const filteredTodayWords = $computed(() => {
  const k = todayWordSearchKey.trim().toLowerCase()
  if (!k) return todayStudyWords
  return todayStudyWords.filter(item =>
    item.word.toLowerCase().includes(k) || (item.trans && item.trans.toLowerCase().includes(k))
  )
})

function playWordAudio(word: string) {
  if (!word || typeof window === 'undefined') return
  const audio = new Audio(`/api/audio?audio=${encodeURIComponent(word)}&type=2`)
  audio.play().catch(() => {})
}

function refreshTodayStudyWords() {
  if (typeof window !== 'undefined') {
    todayStudyWords = getTodayStudyWords()
  }
}

const allWordStatistics = $computed(() => store.word.bookList.flatMap(book => book.statistics ?? []))

/**
 * 判断当前选中词库是否具备深度学术元数据（近义词/词根/派生/词源）
 */
const hasDictionaryMeta = $computed(() => {
  const words = store.sdict?.words
  if (!Array.isArray(words) || words.length === 0) return false
  const sample = words.slice(0, 15)
  return sample.some((w: any) => 
    (w.synos && w.synos.length > 0) || 
    (w.relWords && (w.relWords.root || (w.relWords.rels && w.relWords.rels.length > 0))) || 
    (w.etymology && w.etymology.length > 0)
  )
})

const cacheSpendMs = $computed(() => practiceData.statStoreData?.spend ?? 0)

const todayDateKey = $computed(() => dayjs().format('YYYY-MM-DD'))

/**
 * 缓存记录中每一天对应的学习毫秒数 Map<'YYYY-MM-DD', spendMs>
 * 有 segments 时按片段精确分组，否则退回到 startDate + spend 整体归一天
 */
const cacheDaySpendMap = $computed((): Map<string, number> => {
  const st = practiceData.statStoreData
  const map = new Map<string, number>()
  if (!st?.spend) return map
  if (Array.isArray(st.segments) && st.segments.length > 0) {
    for (const [segStart, segEnd] of st.segments) {
      const key = dayjs(segStart).format('YYYY-MM-DD')
      map.set(key, (map.get(key) ?? 0) + (segEnd - segStart))
    }
  } else {
    // 老数据 / 无 segments：全部归到 startDate 那天
    map.set(dayjs(st.startDate).format('YYYY-MM-DD'), st.spend)
  }
  return map
})

const todayCacheMs = $computed(() => cacheDaySpendMap.get(todayDateKey) ?? 0)

const calendarHighlightDates = $computed(() => {
  const set = new Set<string>()
  for (const s of allWordStatistics) {
    set.add(dayjs(s.startDate).format('YYYY-MM-DD'))
  }
  // 把缓存记录中所有出现过的天都高亮（支持跨天）
  for (const key of cacheDaySpendMap.keys()) {
    set.add(key)
  }
  // 今日只要学过词或跟打过词，立即点亮日历打卡点
  if (todayWordsCount > 0) {
    set.add(todayDateKey)
  }
  return [...set]
})

const currentStreak = $computed(() => {
  const datesSet = new Set(calendarHighlightDates)
  const today = dayjs().format('YYYY-MM-DD')
  const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD')

  let streak = 0
  let checkDate = dayjs()

  if (datesSet.has(today)) {
    while (datesSet.has(checkDate.format('YYYY-MM-DD'))) {
      streak++
      checkDate = checkDate.subtract(1, 'day')
    }
  } else if (datesSet.has(yesterday)) {
    checkDate = dayjs().subtract(1, 'day')
    while (datesSet.has(checkDate.format('YYYY-MM-DD'))) {
      streak++
      checkDate = checkDate.subtract(1, 'day')
    }
  } else {
    streak = datesSet.size > 0 ? 1 : 0
  }
  if (todayWordsCount > 0 && streak === 0) {
    streak = 1
  }
  return Math.max(datesSet.size > 0 ? 1 : 0, streak)
})

let showPunchCardModal = $ref(false)
let showMistakeDrillModal = $ref(false)
let showStageReviewDialog = $ref(false)
let selectedDateWords = $ref<TodayStudyWordItem[]>([])

const stageReviewSummary = $computed(() => {
  if (!store.sdict?.words?.length) return { yesterday: 0, week: 0, month: 0, all: 0 }
  return getStageReviewWindowsSummary({
    words: store.sdict.words,
    fsrsData: store.fsrsData,
    ignoreSet: store.getIgnoreWordsSet(),
    lastLearnIndex: store.sdict.lastLearnIndex,
  })
})

/** 已落库统计总毫秒（全 bookList） */
const persistedTotalMs = $computed(() => total(allWordStatistics, 'spend'))

const totalSpend = $computed(() => {
  let sum = persistedTotalMs + cacheSpendMs
  if (!sum && todayWordsCount > 0) {
    sum = Math.max(60000, todayWordsCount * 8000)
  }
  if (!sum) return 0
  return msToHourMinute(sum)
})

const todayTotalSpend = $computed(() => {
  const todayPersistedMs = total(
    allWordStatistics.filter(v => dayjs(v.startDate).isSame(dayjs(), 'day')),
    'spend'
  )
  let sum = todayPersistedMs + todayCacheMs
  if (!sum && todayWordsCount > 0) {
    sum = Math.max(60000, todayWordsCount * 8000)
  }
  if (!sum) return 0
  return msToHourMinute(sum)
})

const totalDay = $computed(() => {
  const set = new Set(allWordStatistics.map(v => dayjs(v.startDate).format('YYYY-MM-DD')))
  // 把缓存记录中所有出现过的天都计入（支持跨天）
  for (const key of cacheDaySpendMap.keys()) {
    set.add(key)
  }
  if (todayWordsCount > 0) {
    set.add(todayDateKey)
  }
  return set.size
})

const studyDayDialogTitle = $computed(() =>
  selectedStudyDateKey ? `${dayjs(selectedStudyDateKey).format('YYYY年M月D日')} 学习记录` : ''
)

function isStudyDayKeyToday(dateKey: string) {
  return dateKey === dayjs().format('YYYY-MM-DD')
}

function onSelectCalendarDate(dateKey: string) {
  selectedStudyDateKey = dateKey
  refreshTodayStudyWords()
  selectedDateWords = isStudyDayKeyToday(dateKey) ? todayStudyWords : getStudyWordsByDate(dateKey)
  const rows: StudyDayRow[] = []
  for (const book of store.word.bookList) {
    for (const stat of book.statistics ?? []) {
      if (dayjs(stat.startDate).format('YYYY-MM-DD') === dateKey) {
        rows.push({ ...stat, dictName: book.name })
      }
    }
  }
  const st = practiceData.statStoreData
  // 缓存记录跨天时，只要该天在 cacheDaySpendMap 中有记录就展示
  if (st?.spend && cacheDaySpendMap.has(dateKey)) {
    const daySpend = cacheDaySpendMap.get(dateKey)!
    const cacheKeys = [...cacheDaySpendMap.keys()]
    const keyIdx = cacheKeys.indexOf(dateKey)
    const isMultiDay = cacheKeys.length > 1
    // 推算该天在整次练习中的角色（练习未结束，最后一天标为"学习中"而非"学习结束"）
    let sessionRole: StudyDayRow['sessionRole']
    if (!isMultiDay) {
      sessionRole = 'single'
    } else if (keyIdx === 0) {
      sessionRole = 'start'
    } else if (keyIdx === cacheKeys.length - 1) {
      sessionRole = 'middle' // 最后一天仍在进行中，用 middle 表示
    } else {
      sessionRole = 'middle'
    }
    rows.push({
      ...st,
      spend: daySpend,
      new: st.newWordNumber,
      review: st.reviewWordNumber,
      dictName: store.sdict.name,
      sessionRole,
    })
  }
  if (!rows.length && !selectedDateWords.length) return Toast.info('无学习记录')
  studyDayRecords = rows
  showStudyDayDialog = true
}

async function reviewSelectedDateWords() {
  if (!selectedDateWords.length) return
  if (!store.sdict?.words?.length) {
    Toast.warning('请先选择词典')
    return
  }
  const wordMap = new Map((store.sdict.words || []).map(w => [w.word.toLowerCase(), w]))
  const wordsToPractice = selectedDateWords
    .map(item => wordMap.get(item.word.toLowerCase()))
    .filter(Boolean) as Word[]

  if (!wordsToPractice.length) {
    Toast.info('所选日期的单词不在当前激活的词典中')
    return
  }

  await resetCacheData()
  settingStore.wordPracticeMode = WordPracticeMode.Shuffle
  showStudyDayDialog = false
  nav(WordPracticeModeUrlMap[WordPracticeMode.Shuffle] + '/' + store.sdict.id, {}, {
    taskWords: { new: [], review: shuffle(wordsToPractice) },
    total: wordsToPractice.length,
  })
  Toast.success(`已开启 ${dayjs(selectedStudyDateKey).format('M月D日')} 所学单词乱序抽测`)
}

async function goDictDetail(val: DictResource) {
  if (!val.id) return nav('dict-list')
  runtimeStore.editDict = getDefaultDict(val)
  nav('/dict', { id: val.id })
}

let isManageDict = $ref(false)
let selectIds = $ref([])

async function handleBatchDel() {
  selectIds.forEach(id => {
    let r = store.word.bookList.findIndex(v => v.id === id)
    if (r !== -1) {
      if (store.word.studyIndex === r) {
        store.word.studyIndex = -1
      }
      if (store.word.studyIndex > r) {
        store.word.studyIndex--
      }
      store.word.bookList.splice(r, 1)
    }
  })
  selectIds = []
  Toast.success('删除成功！')
}

function toggleSelect(item) {
  let rIndex = selectIds.findIndex(v => v === item.id)
  if (rIndex > -1) {
    selectIds.splice(rIndex, 1)
  } else {
    selectIds.push(item.id)
  }
}

const progressTextLeft = $computed(() => {
  if (store.sdict.complete) return '已学完，进入总复习阶段'
  return '当前进度：已学' + store.currentStudyProgress + '%'
})

const remainingWordsCount = $computed(() => {
  if (!store.sdict?.length) return 0
  return Math.max(0, store.sdict.length - (store.sdict.lastLearnIndex || 0))
})

const estimatedDays = $computed(() => {
  if (!store.sdict?.length || !store.sdict.perDayStudyNumber) return '-'
  const rem = Math.max(0, store.sdict.length - (store.sdict.lastLearnIndex || 0))
  if (rem === 0) return '已学完'
  const days = Math.ceil(rem / store.sdict.perDayStudyNumber)
  return `${days} 天`
})

const filteredHomeToolMatrix = $computed(() => {
  const tools = systemSettings.value.home_tool_matrix || []
  return [...tools]
    .filter(t => t.enabled !== false)
    .sort((a, b) => (Number(a.sort || 0) - Number(b.sort || 0)))
})

const toolColorThemes = [
  { iconBg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400', hoverBorder: 'hover:border-indigo-400', hoverText: 'group-hover:text-indigo-600 dark:group-hover:text-indigo-400' },
  { iconBg: 'bg-violet-500/10 text-violet-600 dark:text-violet-400', hoverBorder: 'hover:border-violet-400', hoverText: 'group-hover:text-violet-600 dark:group-hover:text-violet-400' },
  { iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400', hoverBorder: 'hover:border-amber-400', hoverText: 'group-hover:text-amber-600 dark:group-hover:text-amber-400' },
  { iconBg: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400', hoverBorder: 'hover:border-cyan-400', hoverText: 'group-hover:text-cyan-600 dark:group-hover:text-cyan-400' },
  { iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', hoverBorder: 'hover:border-emerald-400', hoverText: 'group-hover:text-emerald-600 dark:group-hover:text-emerald-400' },
  { iconBg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400', hoverBorder: 'hover:border-rose-400', hoverText: 'group-hover:text-rose-600 dark:group-hover:text-rose-400' }
]

function getToolTheme(tool: any, idx: number) {
  return toolColorThemes[idx % toolColorThemes.length]
}
function getToolIconBgClass(tool: any, idx: number) {
  return getToolTheme(tool, idx).iconBg
}
function getToolBorderHoverClass(tool: any, idx: number) {
  return getToolTheme(tool, idx).hoverBorder
}
function getToolTextHoverClass(tool: any, idx: number) {
  return getToolTheme(tool, idx).hoverText
}
function getToolIconEmoji(icon?: string, idx: number = 0) {
  if (!icon) return ['📖', '🎯', '🔀', '🌿', '🔍', '📚'][idx % 6]
  const map: Record<string, string> = {
    book: '📖',
    target: '🎯',
    shuffle: '🔀',
    sparkles: '🌿',
    search: '🔍',
    article: '📚',
    exam: '📝',
    reading: '📖',
    pen: '✒️',
    star: '⭐'
  }
  return map[icon] || icon
}

function handleToolMatrixClick(tool: any) {
  if (!tool) return
  if (tool.id === 'dict_handbook' || tool.url === '/dict') {
    goDictDetail(store.sdict)
    return
  }
  if (tool.id === 'dict_exam' || tool.url === '/words-test') {
    startPractice(WordPracticeMode.ReviewWordsTest, true)
    return
  }
  if (tool.id === 'shuffle_exam' || tool.url === 'practice_shuffle' || tool.url === '/shuffle') {
    startPractice(WordPracticeMode.Shuffle, true)
    return
  }
  if (tool.id === 'quick_search' || tool.url === '/dictionary' || tool.url === 'search') {
    openWordSearch()
    return
  }
  if (tool.url && (tool.url.startsWith('http://') || tool.url.startsWith('https://'))) {
    window.open(tool.url, '_blank')
    return
  }
  if (tool.url) {
    router.push(tool.url)
  }
}

function startMistakeDrillDirect() {
  showMistakeDrillModal = true
}

function check(cb: Function) {
  if (!store.sdict.id) {
    Toast.warning('请先选择一本词典')
  } else {
    runtimeStore.editDict = getDefaultDict(store.sdict)
    cb()
  }
}

async function savePracticeSetting() {
  await resetCacheData()
  await store.changeDict(runtimeStore.editDict)
  refreshStudyTask()
  if (userStore.isLoggedIn) {
    void accountSync.pushToCloud(true)
  }
  Toast.success('修改成功')
}

async function onShufflePracticeSettingOk(setting: ShufflePracticeSetting) {
  await dataSync.saveDictState()
  await resetCacheData()
  settingStore.wordPracticeMode = editingWordPracticeMode

  window.umami?.track('startStudyWord', {
    name: store.sdict.name,
    index: store.sdict.lastLearnIndex,
    perDayStudyNumber: store.sdict.perDayStudyNumber,
    custom: store.sdict.custom,
    complete: store.sdict.complete,
    wordPracticeMode: settingStore.wordPracticeMode,
  })

  const result = getShufflePracticeWords(store.sdict.words, setting, store.getIgnoreWordsSet())
  practiceData.taskWords.review = result.words
  nav(
    WordPracticeModeUrlMap[editingWordPracticeMode] + '/' + store.sdict.id,
    {},
    {
      ...practiceData,
      total: result.words.length,
      shuffleRange: result.range,
    }
  )
}

async function saveLastPracticeIndex(e) {
  runtimeStore.editDict.lastLearnIndex = e
  showChangeLastPracticeIndexDialog = false
  await resetCacheData()
  await store.changeDict(runtimeStore.editDict)
  refreshStudyTask()
  Toast.success('修改成功')
}

const { data: recommendDictList, isFetching } = useFetch(resourceWrap(DICT_LIST.WORD.RECOMMENDED)).json()

const systemPracticeText = $computed(() => {
  if (settingStore.wordPracticeMode === WordPracticeMode.Free) {
    return '开始学习'
  } else if (settingStore.wordPracticeMode === WordPracticeMode.Custom) {
    return isSaveData ? '继续自定义练习' : '开始自定义练习'
  } else {
    return isSaveData
      ? '继续' + WordPracticeModeNameMap[settingStore.wordPracticeMode]
      : '开始' + WordPracticeModeNameMap[settingStore.wordPracticeMode]
  }
})

let isOldHost = $ref(false)
onMounted(() => {
  isOldHost = window.location.host === Old_Host
  refreshTodayStudyWords()
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', refreshTodayStudyWords)
    window.addEventListener('storage', refreshTodayStudyWords)
  }
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', onvisibilitychange)
  if (typeof window !== 'undefined') {
    window.removeEventListener('focus', refreshTodayStudyWords)
    window.removeEventListener('storage', refreshTodayStudyWords)
  }
})
</script>

<template>
  <BasePage>
    <div class="my-100 text-4xl font-bold text-red" v-if="isOldHost">
      已启用新域名
      <a class="mr-4" :href="`${Origin}/words?from_old_site=1`">{{ Origin }}</a
      >当前 2study.top 域名将在 7 月 3 号停止使用
    </div>

    <div class="card flex flex-col xl:flex-row gap-6 p-4 sm:p-6">
      <!-- 左列：当前词库与进阶研习 (Current Dictionary & Deep Learning) -->
      <div class="flex-1 flex flex-col gap-4 min-w-0">
        <!-- 1. 词典头部与元数据信息 -->
        <div class="flex items-start gap-3">
          <div class="p-2 center rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 shrink-0 shadow-2xs">
            <IconFluentBookNumber20Filled class="text-2xl color-link" />
          </div>
          <div class="flex flex-col min-w-0 flex-1">
            <div
              @click="goDictDetail(store.sdict)"
              class="text-xl sm:text-2xl font-bold cursor-pointer leading-tight hover:text-indigo-600 dark:hover:text-indigo-400 transition flex items-center gap-2 group flex-wrap"
              title="点击查阅全书词目与近义派生全解"
            >
              <span class="break-words">{{ store.sdict.name || $t('no_dict_selected') }}</span>
              <span class="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-normal group-hover:bg-indigo-50 group-hover:text-indigo-600 dark:group-hover:bg-indigo-950/60 dark:group-hover:text-indigo-400 transition shrink-0 flex items-center gap-1">
                <span>查阅全词</span>
                <span>➔</span>
              </span>
            </div>

            <!-- 词库属性徽章栏 -->
            <div v-if="store.sdict.source || store.sdict.license || hasDictionaryMeta" class="flex items-center gap-2 mt-2 flex-wrap">
              <span v-if="store.sdict.license" class="px-2 py-0.5 rounded-lg text-[11px] font-mono font-medium bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-solid border-indigo-200/80 dark:border-indigo-800/60">
                {{ store.sdict.license }}
              </span>
              <span v-if="hasDictionaryMeta" class="px-2 py-0.5 rounded-lg text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 border border-solid border-emerald-200/80 dark:border-emerald-800/60 flex items-center gap-1">
                <span>✨</span>
                <span>含近义词辨析 · 词根派生 · 词源</span>
              </span>
              <span v-if="store.sdict.source" class="text-xs text-slate-500 dark:text-slate-400 truncate max-w-full" :title="'数据来源：' + store.sdict.source">
                数据来源：{{ store.sdict.source }}
              </span>
            </div>
          </div>
        </div>

        <template v-if="store.sdict.id">
          <!-- 2. 词库学习进度看板 (填补空白，呈现丰富指标与里程碑) -->
          <div class="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/40 border border-solid border-slate-200/80 dark:border-slate-700/60 space-y-3 shadow-2xs">
            <div class="flex items-center justify-between text-xs sm:text-sm">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="font-bold text-slate-800 dark:text-slate-200">全端学习计划进度</span>
                <span class="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-mono font-bold text-xs border border-solid border-indigo-500/25">
                  已学 {{ store.currentStudyProgress }}%
                </span>
                <!-- 多端同步徽章 (已登录 vs 本地模式) -->
                <span
                  v-if="userStore.isLoggedIn"
                  class="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold text-[11px] border border-solid border-emerald-500/20 flex items-center gap-1"
                  title="学习计划与手机微信小程序实时双向漫游"
                >
                  <span>☁️</span>
                  <span>多端已同步</span>
                </span>
                <span
                  v-else
                  @click="userStore.showAuthModal = true"
                  class="px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-600 dark:text-slate-400 font-semibold text-[11px] border border-solid border-slate-500/20 flex items-center gap-1 cursor-pointer hover:bg-slate-500/15 transition"
                  title="当前为本地模式，点击登录与手机微信小程序多端同步"
                >
                  <span>📲</span>
                  <span>本地模式 · 去登录</span>
                </span>
              </div>
              <div class="text-slate-500 dark:text-slate-400 text-xs">
                <span v-if="store.sdict.id && (store.sdict.length || 0) > 0 && (store.sdict.lastLearnIndex || 0) < store.sdict.length">
                  预计 {{ _getAccomplishDate((store.sdict.words?.length || store.sdict.length || 0) - (store.sdict.lastLearnIndex || 0), store.sdict.perDayStudyNumber) }} 完成 (约 {{ estimatedDays }})
                </span>
                <span v-else-if="store.sdict.id && (store.sdict.length || 0) > 0 && (store.sdict.lastLearnIndex || 0) >= store.sdict.length" class="text-emerald-600 dark:text-emerald-400 font-medium">{{ systemSettings.global_copywriting?.dict_complete_congrats || '🎉 已完成整书学习' }}</span>
                <span v-else class="text-slate-400">词库数据加载中...</span>
              </div>
            </div>

            <!-- 进度条 -->
            <Progress size="large" :percentage="store.currentStudyProgress" :show-text="false"></Progress>

            <!-- 4 格数据指标卡片 -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-center font-mono">
              <div class="p-2.5 rounded-xl bg-white dark:bg-slate-900/60 border border-solid border-slate-100 dark:border-slate-800">
                <div class="text-[11px] text-slate-400 font-sans">已学单词</div>
                <div class="text-base font-bold text-slate-800 dark:text-slate-200 mt-0.5">{{ store.sdict?.lastLearnIndex || 0 }} <span class="text-xs font-normal text-slate-400 font-sans">词</span></div>
              </div>
              <div class="p-2.5 rounded-xl bg-white dark:bg-slate-900/60 border border-solid border-slate-100 dark:border-slate-800">
                <div class="text-[11px] text-slate-400 font-sans">剩余待学</div>
                <div class="text-base font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">{{ remainingWordsCount }} <span class="text-xs font-normal text-slate-400 font-sans">词</span></div>
              </div>
              <div class="p-2.5 rounded-xl bg-white dark:bg-slate-900/60 border border-solid border-slate-100 dark:border-slate-800">
                <div class="text-[11px] text-slate-400 font-sans">每日配额</div>
                <div class="text-base font-bold text-amber-600 dark:text-amber-400 mt-0.5">{{ store.sdict?.perDayStudyNumber || 0 }} <span class="text-xs font-normal text-slate-400 font-sans">词/天</span></div>
              </div>
              <div class="p-2.5 rounded-xl bg-white dark:bg-slate-900/60 border border-solid border-slate-100 dark:border-slate-800">
                <div class="text-[11px] text-slate-400 font-sans">全书词量</div>
                <div class="text-base font-bold text-slate-800 dark:text-slate-200 mt-0.5">{{ store.sdict?.length || 0 }} <span class="text-xs font-normal text-slate-400 font-sans">词</span></div>
              </div>
            </div>
          </div>

          <!-- 3. 词书进阶研习与专属工具矩阵 (全动态化配置矩阵驱动，可后台实时增删改、排序与开关) -->
          <div class="space-y-2" v-if="filteredHomeToolMatrix.length > 0">
            <div class="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>词库进阶工具与专属入口</span>
              <span class="text-[11px] font-normal text-slate-400">词书配套</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div
                v-for="(tool, idx) in filteredHomeToolMatrix"
                :key="tool.id || idx"
                @click="handleToolMatrixClick(tool)"
                class="p-3 rounded-xl bg-slate-50 hover:bg-slate-100/80 dark:bg-slate-800/40 dark:hover:bg-slate-700/40 border border-solid border-slate-200/80 dark:border-slate-700/60 transition cursor-pointer flex items-center justify-between group shadow-2xs"
                :class="getToolBorderHoverClass(tool, idx)"
                :title="tool.desc || tool.name"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <div
                    class="w-8 h-8 rounded-lg flex center text-base shrink-0 group-hover:scale-105 transition"
                    :class="getToolIconBgClass(tool, idx)"
                  >
                    <span>{{ getToolIconEmoji(tool.icon, idx) }}</span>
                  </div>
                  <div class="min-w-0">
                    <div class="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-200 transition truncate flex items-center gap-1.5" :class="getToolTextHoverClass(tool, idx)">
                      <span>{{ tool.name }}</span>
                      <span v-if="tool.badge" class="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-indigo-500/10 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400 border border-solid border-indigo-500/25">{{ tool.badge }}</span>
                    </div>
                    <div class="text-[11px] text-slate-400 truncate">
                      {{ tool.desc }}
                    </div>
                  </div>
                </div>
                <span class="text-xs text-slate-400 group-hover:text-indigo-600 transition shrink-0">➔</span>
              </div>
            </div>
          </div>

          <!-- 4. 底部快捷操作栏 (选择词典 / 更改进度) -->
          <div class="flex items-center gap-3 pt-1 flex-wrap">
            <BaseButton type="info" size="small" @click="router.push('/dict-list')">
              <div class="center gap-1.5 font-medium">
                <IconFluentArrowSwap20Regular />
                <span>{{ $t('select_dict') }}</span>
              </div>
            </BaseButton>
            <PopConfirm
              :disabled="!isSaveData"
              title="当前存在未完成的学习任务，修改会重新生成学习任务，是否继续？"
              @confirm="check(() => (showChangeLastPracticeIndexDialog = true))"
            >
              <BaseButton type="info" size="small" v-if="store.sdict.id">
                <div class="center gap-1.5 font-medium">
                  <IconFluentSlideTextTitleEdit20Regular />
                  <span>{{ $t('change_progress') }}</span>
                </div>
              </BaseButton>
            </PopConfirm>
          </div>
        </template>

        <div class="flex items-center gap-4 mt-2 flex-1" v-else>
          <div class="title">{{ $t('select_dict_to_start') }}</div>
          <BaseButton id="step1" type="primary" size="large" @click="router.push('/dict-list')">
            <div class="center gap-1">
              <IconFluentAdd16Regular />
              <span>{{ $t('select_dict') }}</span>
            </div>
          </BaseButton>
        </div>
      </div>
      <!-- 右列：今日任务与智能复习 (Today's Tasks & Review Center) -->
      <div
        class="flex-1 flex flex-col gap-4 mt-6 xl:mt-0 pt-6 xl:pt-0 border-0 xl:border-l xl:border-solid border-slate-100 dark:border-slate-800/80 xl:pl-6 min-w-0"
        :class="!store.sdict.id && 'opacity-30 cursor-not-allowed'"
      >
        <!-- 1. 今日任务标头与每日目标 -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-1">
          <div class="flex items-center gap-2">
            <div class="p-2 center rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 shrink-0 shadow-2xs">
              <IconFluentStar20Filled class="text-lg color-amber" />
            </div>
            <div class="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
              {{ isSaveData ? $t('last_task') : $t('today_task') }}
            </div>
            <span
              class="color-link cursor-pointer text-xs sm:text-sm font-medium hover:underline flex items-center gap-1"
              v-if="store.sdict.id"
              @click="showPracticeWordListDialog = true"
              title="查看今日任务所有包含的单词清单"
            >
              <span>{{ $t('word_list') }}</span>
              <span>➔</span>
            </span>
          </div>

          <div class="flex gap-1.5 items-center self-start sm:self-auto text-xs sm:text-sm" v-if="store.sdict.id">
            <span class="text-slate-500 dark:text-slate-400">每日计划配额</span>
            <div style="color: #ac6ed1" class="bg-third px-2.5 h-8 sm:h-9 flex center text-xl sm:text-2xl rounded-xl font-bold font-mono">
              {{ store.sdict.id ? store.sdict.perDayStudyNumber : 0 }}
            </div>
            <span class="text-slate-500 dark:text-slate-400">{{ $t('words_count') }}</span>
            <PopConfirm
              :disabled="!isSaveData"
              title="当前存在未完成的学习任务，修改会重新生成学习任务，是否继续？"
              @confirm="check(() => (showPracticeSettingDialog = true))"
            >
              <BaseButton type="info" size="small">调整计划</BaseButton>
            </PopConfirm>
          </div>
        </div>

        <!-- 2. 今日新词与到期复习统计卡片 -->
        <div class="grid grid-cols-2 gap-3">
          <div class="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/40 border border-solid border-slate-200/80 dark:border-slate-700/60 flex flex-col justify-center shadow-2xs">
            <div class="text-2xl sm:text-3xl font-bold text-slate-800 dark:text-slate-100 font-mono">
              {{ practiceData?.taskWords?.new?.length || 0 }}
            </div>
            <div class="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
              <span>🌱</span>
              <span>{{ $t('new_words') }}</span>
            </div>
          </div>

          <div
            class="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/40 border border-solid border-slate-200/80 dark:border-slate-700/60 flex flex-col justify-center shadow-2xs cursor-pointer hover:border-amber-400/80 transition"
            @click="handleQuickReinforceReview"
            title="点击开始艾宾浩斯复习"
          >
            <div class="text-2xl sm:text-3xl font-bold font-mono text-amber-600 dark:text-amber-400 flex items-baseline gap-1.5">
              <span>{{ practiceData?.taskWords?.review?.length || 0 }}</span>
              <span class="text-xs font-normal text-slate-400 font-sans" v-if="!practiceData?.taskWords?.review?.length">
                (暂无到期词)
              </span>
            </div>
            <div class="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between gap-1">
              <div class="flex items-center gap-1">
                <span>🔔</span>
                <span>{{ $t('review') }}</span>
              </div>
              <!-- 加入随机复习开关 -->
              <div class="flex items-center gap-1.5 text-[11px]" v-if="!isSaveData && dueReviewCount === 0" @click.stop>
                <span class="text-slate-400">加入随机复习</span>
                <Switch :model-value="settingStore.autoAddRandomReviewWhenNoDue" @change="toggleAutoAddRandomReview" />
              </div>
            </div>
          </div>
        </div>

        <!-- 3. 核心学习操作按钮群 (位置提前，醒目有力) -->
        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 btn-no-margin">
          <OptionButton
            :class="settingStore.wordPracticeMode !== WordPracticeMode.Free ? 'flex-1 orange-btn' : 'primary-btn'"
          >
            <BaseButton
              size="large"
              :type="settingStore.wordPracticeMode !== WordPracticeMode.Free ? 'orange' : 'primary'"
              :disabled="!store.sdict.id"
              :loading="loading"
              @click="systemPractice"
              class="w-full"
            >
              <div class="flex items-center justify-center gap-2">
                <span class="line-height-[2] font-bold">{{ systemPracticeText }}</span>
                <IconFluentArrowCircleRight16Regular class="text-xl" />
              </div>
            </BaseButton>
            <template #options>
              <BaseButton
                class="w-full text-left"
                v-if="systemSettings.feature_switches?.practice_stage !== false"
                :disabled="!store.sdict.id"
                @click="showStageReviewDialog = true"
              >
                🎯 阶段复习 (昨日/近7天/近30天抽测)
              </BaseButton>

              <BaseButton
                class="w-full"
                v-if="
                  systemSettings.feature_switches?.practice_smart !== false &&
                  settingStore.wordPracticeMode !== WordPracticeMode.System &&
                  settingStore.wordPracticeMode !== WordPracticeMode.Free
                "
                @click="startPractice(WordPracticeMode.System, true)"
              >
                {{ $t('smart_learning') }}
              </BaseButton>

              <BaseButton
                class="w-full"
                v-if="systemSettings.feature_switches?.practice_ebbinghaus !== false && settingStore.wordPracticeMode !== WordPracticeMode.Review"
                :disabled="!practiceData?.taskWords?.review?.length"
                @click="startPractice(WordPracticeMode.Review, true)"
              >
                {{ $t('review') }}
              </BaseButton>

              <BaseButton
                class="w-full text-left"
                v-if="systemSettings.dictation_modes_enabled && systemSettings.feature_switches?.practice_listen !== false && settingStore.wordPracticeMode !== WordPracticeMode.DictationOnly"
                :disabled="!store.sdict.id"
                @click="startPractice(WordPracticeMode.DictationOnly, true)"
              >
                🎧 听写默写模式 (听音盲打)
              </BaseButton>

              <BaseButton
                class="w-full text-left"
                v-if="systemSettings.dictation_modes_enabled && systemSettings.feature_switches?.practice_spell !== false && settingStore.wordPracticeMode !== WordPracticeMode.ListenOnly"
                :disabled="!store.sdict.id"
                @click="startPractice(WordPracticeMode.ListenOnly, true)"
              >
                👂 纯听写模式 (听音拼写)
              </BaseButton>
              <BaseButton
                class="w-full"
                v-if="systemSettings.feature_switches?.practice_shuffle !== false && settingStore.wordPracticeMode !== WordPracticeMode.Shuffle"
                :disabled="store.sdict.lastLearnIndex < 10 && !store.sdict.complete"
                @click="startPractice(WordPracticeMode.Shuffle, true)"
              >
                {{ $t('random_review') }}
              </BaseButton>
              <BaseButton
                class="w-full"
                v-if="settingStore.wordPracticeMode !== WordPracticeMode.ReviewWordsTest"
                :disabled="store.sdict.lastLearnIndex < 10 && !store.sdict.complete"
                @click="startPractice(WordPracticeMode.ReviewWordsTest, true)"
              >
                {{ $t('words') }}{{ $t('test') }}
              </BaseButton>
              <BaseButton
                class="w-full"
                v-if="settingStore.wordPracticeMode !== WordPracticeMode.ShuffleWordsTest"
                :disabled="store.sdict.lastLearnIndex < 10 && !store.sdict.complete"
                @click="startPractice(WordPracticeMode.ShuffleWordsTest, true)"
              >
                {{ $t('random_words_test') }}
              </BaseButton>
            </template>
          </OptionButton>

          <BaseButton
            :class="settingStore.wordPracticeMode === WordPracticeMode.Free ? 'flex-1' : ''"
            :type="settingStore.wordPracticeMode === WordPracticeMode.Free ? 'orange' : 'primary'"
            size="large"
            :loading="loading"
            @click="freePractice()"
          >
            <div class="flex items-center justify-center gap-2">
              <span class="line-height-[2] font-semibold">
                {{
                  settingStore.wordPracticeMode === WordPracticeMode.Free && isSaveData
                    ? $t('continue_free_practice')
                    : $t('free_practice')
                }}
              </span>
              <IconStreamlineColorPenDrawFlat class="text-xl" />
            </div>
          </BaseButton>
        </div>

        <!-- 练习模式快捷胶囊栏 -->
        <div v-if="systemSettings.dictation_modes_enabled || systemSettings.due_review_banner_enabled" class="flex items-center gap-1.5 flex-wrap">
          <span class="text-[11px] text-slate-400 dark:text-slate-500 shrink-0 font-medium">练习模式：</span>
          <button
            v-if="systemSettings.feature_switches?.practice_smart !== false"
            type="button"
            class="px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer flex items-center gap-1 border border-solid"
            :class="
              settingStore.wordPracticeMode === WordPracticeMode.System
                ? 'bg-indigo-50 text-indigo-600 border-indigo-300 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-700 font-bold'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-transparent hover:border-slate-300'
            "
            @click="startPractice(WordPracticeMode.System, true)"
          >
            <span>⌨️ 智能跟打</span>
          </button>
          <button
            v-if="systemSettings.dictation_modes_enabled && systemSettings.feature_switches?.practice_listen !== false"
            type="button"
            class="px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer flex items-center gap-1 border border-solid"
            :class="
              settingStore.wordPracticeMode === WordPracticeMode.DictationOnly
                ? 'bg-purple-50 text-purple-600 border-purple-300 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-700 font-bold'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-transparent hover:border-slate-300'
            "
            @click="startPractice(WordPracticeMode.DictationOnly, true)"
          >
            <span>🎧 听音盲打</span>
          </button>
          <button
            v-if="systemSettings.dictation_modes_enabled && systemSettings.feature_switches?.practice_spell !== false"
            type="button"
            class="px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer flex items-center gap-1 border border-solid"
            :class="
              settingStore.wordPracticeMode === WordPracticeMode.ListenOnly
                ? 'bg-sky-50 text-sky-600 border-sky-300 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-700 font-bold'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-transparent hover:border-slate-300'
            "
            @click="startPractice(WordPracticeMode.ListenOnly, true)"
          >
            <span>👂 纯听拼写</span>
          </button>
          <button
            v-if="systemSettings.due_review_banner_enabled && systemSettings.feature_switches?.practice_ebbinghaus !== false"
            type="button"
            class="px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer flex items-center gap-1 border border-solid"
            :class="
              settingStore.wordPracticeMode === WordPracticeMode.Review
                ? 'bg-amber-50 text-amber-600 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700 font-bold'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-transparent hover:border-slate-300'
            "
            @click="handleQuickReinforceReview"
          >
            <span>📖 艾宾浩斯复习</span>
          </button>
        </div>

        <!-- 4. 智能复习与专项强化矩阵 (2x2 格网布局，整洁紧凑，彻底消灭密集拥挤感) -->
        <div class="space-y-2 pt-1">
          <div class="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>智能复习与专项强化</span>
            <span class="text-[11px] font-normal text-slate-400">抗遗忘矩阵</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <!-- 卡片 1: 今日待复习 (艾宾浩斯强化提醒) -->
            <template v-if="systemSettings.due_review_banner_enabled && systemSettings.feature_switches?.practice_ebbinghaus !== false">
              <div
                v-if="practiceData?.taskWords?.review?.length"
                class="p-3 rounded-2xl bg-amber-500/10 border border-solid border-amber-500/35 flex items-center justify-between gap-2 shadow-2xs hover:shadow-xs transition"
              >
                <div class="min-w-0">
                  <div class="font-bold text-xs sm:text-sm text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <span>🔔 今日待复习</span>
                  </div>
                  <div class="text-[11px] text-amber-700/80 dark:text-amber-300/80 mt-0.5 truncate">
                    {{ practiceData.taskWords.review.length }} 个单词到达临界点
                  </div>
                </div>
                <button
                  type="button"
                  class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer border-none shadow-xs transition active:scale-95 shrink-0 flex items-center gap-0.5"
                  @click="startPractice(WordPracticeMode.Review, true)"
                >
                  <span>立即复习</span>
                  <span>➔</span>
                </button>
              </div>

              <div
                v-else
                class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-solid border-slate-200 dark:border-slate-700/60 flex items-center justify-between gap-2 shadow-2xs"
              >
                <div class="min-w-0">
                  <div class="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <span>🔔 今日待复习</span>
                    <span class="px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-600 text-[10px] font-semibold border border-solid border-emerald-500/30">已达标</span>
                  </div>
                  <div class="text-[11px] text-slate-400 mt-0.5 truncate">
                    {{ systemSettings.global_copywriting?.ebbinghaus_done_tip || '任务已完成，抗遗忘稳固' }}
                  </div>
                </div>
                <button
                  type="button"
                  class="px-3 py-1.5 rounded-xl border border-solid border-indigo-500/30 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-700/50 text-xs font-semibold cursor-pointer transition active:scale-95 shrink-0 shadow-2xs"
                  @click="handleQuickReinforceReview"
                >
                  <span>⚡ 巩固</span>
                </button>
              </div>
            </template>

            <!-- 卡片 2: 错词本特训 -->
            <template v-if="systemSettings.wrong_words_enabled && systemSettings.feature_switches?.practice_mistake !== false">
              <div
                v-if="store.wrong?.words?.length"
                class="p-3 rounded-2xl bg-rose-500/10 border border-solid border-rose-500/35 flex items-center justify-between gap-2 shadow-2xs hover:shadow-xs transition"
              >
                <div class="min-w-0">
                  <div class="font-bold text-xs sm:text-sm text-rose-900 dark:text-rose-200 flex items-center gap-1.5">
                    <span>📕 错词本特训</span>
                    <span class="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold">{{ store.wrong.words.length }} 词</span>
                  </div>
                  <div class="text-[11px] text-rose-700/80 dark:text-rose-300/80 mt-0.5 truncate">
                    拼写失误单词针对性消灭
                  </div>
                </div>
                <button
                  type="button"
                  class="px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold cursor-pointer border-none shadow-xs transition active:scale-95 shrink-0 flex items-center gap-0.5"
                  @click="startMistakeDrillDirect()"
                >
                  <span>消灭错词</span>
                  <span>➔</span>
                </button>
              </div>

              <div
                v-else
                class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-solid border-slate-200 dark:border-slate-700/60 flex items-center justify-between gap-2 shadow-2xs"
              >
                <div class="min-w-0">
                  <div class="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-200">
                    <span>📕 错词本</span>
                  </div>
                  <div class="text-[11px] text-slate-400 mt-0.5 truncate">
                    {{ systemSettings.global_copywriting?.empty_mistake_tip || '暂无错词，练习失误将自动汇集' }}
                  </div>
                </div>
                <button
                  type="button"
                  class="px-3 py-1.5 rounded-xl border border-solid border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-medium cursor-pointer shadow-2xs hover:border-slate-300 transition shrink-0"
                  @click="showMistakeDrillModal = true"
                >
                  查看
                </button>
              </div>
            </template>

            <!-- 卡片 3: 今日学词清单 -->
            <div
              class="p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-solid border-indigo-200/80 dark:border-indigo-800/60 flex items-center justify-between gap-2 shadow-2xs hover:border-indigo-400 transition cursor-pointer"
              @click="showTodayWordsModal = true"
              title="点击查看今日所学全部单词明细与掌握情况"
            >
              <div class="min-w-0">
                <div class="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <span>📝 今日学词清单</span>
                  <span class="px-1.5 py-0.2 rounded-full bg-indigo-600 text-white text-[10px] font-bold">{{ todayWordsCount }} 词</span>
                </div>
                <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {{ todayWordsCount > 0 ? `一遍过 ${perfectWordsCount} 词 · 错词 ${errorWordsCount} 词` : (systemSettings.global_copywriting?.empty_today_words_tip || '今日跟打记录自动留存') }}
                </div>
              </div>
              <button
                type="button"
                class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer border-none shadow-2xs transition active:scale-95 shrink-0 flex items-center gap-0.5"
                @click.stop="showTodayWordsModal = true"
              >
                <span>明细</span>
                <span>➔</span>
              </button>
            </div>

            <!-- 卡片 4: 阶段复习 · 历史抽测 -->
            <div
              v-if="systemSettings.feature_switches?.practice_stage !== false"
              class="p-3 rounded-2xl bg-gradient-to-r from-violet-50/80 to-purple-50/80 dark:from-violet-950/25 dark:to-purple-950/25 border border-solid border-violet-200/80 dark:border-violet-800/60 flex items-center justify-between gap-2 shadow-2xs hover:border-violet-400 transition cursor-pointer"
              @click="showStageReviewDialog = true"
              title="点击自选时间窗口进行打乱无序抽测"
            >
              <div class="min-w-0">
                <div class="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <span>🎯 阶段历史抽测</span>
                </div>
                <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {{ (stageReviewSummary.yesterday || stageReviewSummary.week) ? (`昨日 ${stageReviewSummary.yesterday} 词 · 近7天 ${stageReviewSummary.week} 词`) : (systemSettings.global_copywriting?.stage_review_tip || '打破位置记忆，不干扰主进度') }}
                </div>
              </div>
              <button
                type="button"
                class="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold cursor-pointer border-none shadow-2xs transition active:scale-95 shrink-0 flex items-center gap-0.5"
                @click.stop="showStageReviewDialog = true"
              >
                <span>抽测</span>
                <span>➔</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="card flex flex-col xl:flex-row gap-6 p-4 md:p-6 justify-between">
      <div class="flex-1 flex flex-col gap-3 min-w-0">
        <div class="flex items-center justify-between">
          <div class="title">统计</div>
          <div class="flex items-center gap-2">
            <button
              v-if="systemSettings.punch_card_enabled"
              type="button"
              class="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs font-bold cursor-pointer border-none shadow-sm transition active:scale-95 flex items-center gap-1.5"
              @click="showPunchCardModal = true"
              title="生成今日精美打卡成就海报"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
              <span>生成今日打卡海报</span>
            </button>
          </div>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full">
          <div class="stat2">
            <div class="num">{{ todayTotalSpend }}</div>
            <div class="txt">{{ $t('today_study_time') }}</div>
          </div>
          <div
            v-if="systemSettings.punch_card_enabled"
            class="stat2 cursor-pointer hover:border-amber-400 dark:hover:border-amber-500 transition group border border-solid border-transparent rounded-xl"
            @click="showPunchCardModal = true"
            title="点击生成今日打卡成就海报"
          >
            <div class="num flex items-center justify-center gap-0.5 text-amber-500">
              <span class="text-base">🔥</span>
              <span>{{ currentStreak }}</span>
              <span class="text-xs font-normal text-slate-400">天</span>
            </div>
            <div class="txt group-hover:text-amber-600 transition flex items-center justify-center gap-1">
              <span>连续打卡</span>
              <span class="text-[10px] px-1 py-0.2 rounded bg-amber-500/15 text-amber-600 font-bold">海报</span>
            </div>
          </div>
          <div class="stat2">
            <div class="num">{{ totalDay }}</div>
            <div class="txt">{{ $t('total_study_days') }}</div>
          </div>
          <div class="stat2">
            <div class="num">{{ totalSpend }}</div>
            <div class="txt">{{ $t('total_study_time') }}</div>
          </div>
        </div>
      </div>
      <div class="shrink-0 flex items-center justify-center">
        <Calendar
          :highlighted-dates="calendarHighlightDates"
          @select-date="onSelectCalendarDate"
          :weekHeaderTitle="$t('this_week_record')"
        >
        </Calendar>
      </div>
    </div>

    <div class="card flex flex-col">
      <div class="flex justify-between">
        <div class="title">{{ $t('my_dictionaries') }}</div>
        <div class="flex gap-4 items-center">
          <PopConfirm title="确认删除所有选中词典？" @confirm="handleBatchDel" v-if="selectIds.length">
            <BaseIcon class="del" :title="$t('delete')">
              <DeleteIcon />
            </BaseIcon>
          </PopConfirm>

          <div
            class="color-link cursor-pointer"
            v-if="store.word.bookList.length > 3"
            @click="
              () => {
                isManageDict = !isManageDict
                selectIds = []
              }
            "
          >
            {{ isManageDict ? $t('cancel') : $t('manage_dict') }}
          </div>
          <div class="color-link cursor-pointer" @click="nav('/dict', { isAdd: true })">
            {{ $t('create_personal_dict') }}
          </div>
        </div>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 mt-4">
        <Book
          :is-add="false"
          quantifier="词"
          :item="item"
          :checked="selectIds.includes(item.id)"
          @check="() => toggleSelect(item)"
          :show-checkbox="isManageDict && j >= 3"
          v-for="(item, j) in store.word.bookList"
          @click="goDictDetail(item)"
        />
        <Book :is-add="true" @click="router.push('/dict-list')" />
      </div>
    </div>

    <div class="card flex flex-col overflow-hidden" v-loading="isFetching">
      <div class="flex justify-between">
        <div class="title">{{ $t('recommend') }}</div>
        <div class="flex gap-4 items-center">
          <div class="color-link cursor-pointer" @click="router.push('/dict-list')">{{ $t('more') }}</div>
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 mt-4 min-h-50">
        <Book
          :is-add="false"
          quantifier="词"
          :item="item as any"
          v-for="(item, j) in recommendDictList"
          @click="goDictDetail(item as any)"
        />
      </div>
    </div>
    <StudyPunchCardModal
      v-if="systemSettings.punch_card_enabled"
      v-model="showPunchCardModal"
      :highlighted-dates="calendarHighlightDates"
      :custom-stats="{
        spendMs: (practiceData?.statStoreData?.spend || 0) + (todayCacheMs || 0),
        todayWords: store.sdict?.lastLearnIndex || 0,
        streak: currentStreak,
        dictName: store.sdict?.name
      }"
    />
    <MistakeDrillModal v-if="systemSettings.wrong_words_enabled" v-model="showMistakeDrillModal" />
    <StageReviewDialog v-model="showStageReviewDialog" />
  </BasePage>

  <PracticeSettingDialog
    :show-left-option="false"
    v-model="showPracticeSettingDialog"
    :onConfirm="savePracticeSetting"
  />

  <ChangeLastPracticeIndexDialog v-model="showChangeLastPracticeIndexDialog" @ok="saveLastPracticeIndex" />

  <PracticeWordListDialog :data="practiceData?.taskWords" v-model="showPracticeWordListDialog" />

  <ShufflePracticeSettingDialog
    v-model="showShufflePracticeSettingDialog"
    :onConfirm="onShufflePracticeSettingOk"
    :wordPracticeMode="editingWordPracticeMode"
  />

  <Dialog v-model="showStudyDayDialog" :title="studyDayDialogTitle" :footer="false" :padding="true">
    <div
      v-if="!studyDayRecords.length && !(isStudyDayKeyToday(selectedStudyDateKey) && (todayCacheMs > 0 || todayWordsCount > 0))"
      class="text-gray-500 py-6 text-center"
    >
      当日无学习记录
    </div>

    <!-- 当点击日期且有跟打单词时，展示学词清单板块 (支持今日及历史任意一天) -->
    <div v-if="selectedDateWords.length > 0" class="mb-4">
      <div class="flex items-center justify-between p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50 mb-3">
        <div class="flex items-center gap-2">
          <span class="text-sm font-bold text-indigo-700 dark:text-indigo-300">
            {{ isStudyDayKeyToday(selectedStudyDateKey) ? '今日已背单词' : `${dayjs(selectedStudyDateKey).format('M月D日')} 所学单词` }}
          </span>
          <span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-200/70 dark:bg-indigo-800/70 text-indigo-700 dark:text-indigo-200">
            {{ selectedDateWords.length }} 词
          </span>
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="px-2.5 py-1 text-xs rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-semibold cursor-pointer border-none shadow-xs transition active:scale-95 flex items-center gap-1"
            @click="reviewSelectedDateWords"
            title="把这天的单词完全打乱抽测一遍"
          >
            <span>⚡ 抽测这天的词</span>
          </button>
          <button
            v-if="isStudyDayKeyToday(selectedStudyDateKey)"
            type="button"
            class="text-xs text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer flex items-center gap-1"
            @click="showTodayWordsModal = true; showStudyDayDialog = false"
          >
            <span>展开详情</span>
            <span>›</span>
          </button>
        </div>
      </div>
      <div class="max-h-60 overflow-y-auto space-y-2 pr-1">
        <div
          v-for="item in selectedDateWords"
          :key="item.word"
          class="p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between text-xs"
        >
          <div class="flex items-center gap-2 min-w-0">
            <span class="font-bold text-sm text-slate-800 dark:text-slate-100">{{ item.word }}</span>
            <button
              type="button"
              class="w-5 h-5 rounded-full bg-slate-200/70 dark:bg-slate-700 flex items-center justify-center hover:bg-indigo-100 text-slate-600 dark:text-slate-300 transition cursor-pointer text-[10px]"
              @click="playWordAudio(item.word)"
              title="播放发音"
            >
              🔊
            </button>
            <span v-if="item.phonetic" class="text-slate-400 font-mono text-[11px]">/{{ item.phonetic }}/</span>
            <span class="text-slate-500 dark:text-slate-400 truncate max-w-xs">{{ item.trans }}</span>
          </div>
          <div class="shrink-0 flex items-center gap-1.5">
            <span class="text-[10px] px-1.5 py-0.5 rounded font-medium" :class="item.wrongTimes > 0 ? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-emerald-100 text-emerald-700 border border-emerald-200'">
              {{ item.wrongTimes > 0 ? `失误 ${item.wrongTimes} 次` : '一遍过' }}
            </span>
          </div>
        </div>
      </div>
    </div>
    <ul v-if="studyDayRecords.length" class="study-day-list max-h-70vh overflow-y-auto space-y-3">
      <li v-for="(row, idx) in studyDayRecords" :key="idx" class="border-b border-gray-200 pb-3 last:border-0">
        <div class="flex items-center gap-2">
          <span class="font-medium">{{ row.dictName }}</span>
          <span
            v-if="row.sessionRole && row.sessionRole !== 'single'"
            class="text-xs px-1.5 py-0.5 rounded-full"
            :class="{
              'bg-green-100 text-green-700': row.sessionRole === 'start',
              'bg-blue-100 text-blue-700': row.sessionRole === 'middle',
              'bg-orange-100 text-orange-700': row.sessionRole === 'end',
            }"
          >
            {{ { start: '学习开始', middle: '学习中', end: '学习结束' }[row.sessionRole] }}
          </span>
        </div>
        <div class="text-sm text-gray-600 mt-1">
          时长 {{ msToHourMinute(row.spend) }} · 新学 {{ row.new }} · 复习 {{ row.review }} · 错词 {{ row.wrong }}
          <template v-if="row.total"> · 共 {{ row.total }} 词</template>
        </div>
      </li>
    </ul>
  </Dialog>

  <!-- 今日学词清单独立模态弹窗 -->
  <Dialog v-model="showTodayWordsModal" title="今日学词清单" :footer="false" :padding="true" width="620px">
    <div class="flex flex-col gap-3 max-h-[75vh]">
      <!-- 顶部统计条 -->
      <div class="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
        <div class="flex items-center gap-2.5">
          <span class="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-600 dark:text-indigo-300">
            已记录 {{ todayWordsCount }} 词
          </span>
          <span class="text-xs text-slate-400 dark:text-slate-500">
            {{ todayWordsCount > 0 ? `一遍过 ${perfectWordsCount} · 错词 ${errorWordsCount}` : '今日跟打与学习进度' }}
          </span>
        </div>
        <button
          type="button"
          class="text-xs text-slate-400 hover:text-indigo-600 transition flex items-center gap-1 cursor-pointer bg-transparent border-none"
          @click="refreshTodayStudyWords"
          title="刷新最新数据"
        >
          <span>🔄 刷新</span>
        </button>
      </div>

      <!-- 搜索栏：仅在已学单词 > 0 时优雅展示，零词空状态下坚决不出现突兀输入框 -->
      <div v-if="todayWordsCount > 0" class="relative w-full">
        <svg
          class="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400 pointer-events-none"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          viewBox="0 0 24 24"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="M21 21l-4.35-4.35" />
        </svg>
        <input
          v-model="todayWordSearchKey"
          type="text"
          placeholder="搜索今日已学单词或释义..."
          class="w-full pl-9 pr-8 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[var(--color-main-text)] outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-850 transition shadow-2xs box-border"
        />
        <span
          v-if="todayWordSearchKey"
          @click="todayWordSearchKey = ''"
          class="absolute right-3 top-2 text-xs text-slate-400 cursor-pointer hover:text-slate-600 transition"
        >
          ✕
        </span>
      </div>

      <!-- 单词列表 -->
      <div v-if="filteredTodayWords.length > 0" class="overflow-y-auto space-y-2.5 pr-1 flex-1">
        <div
          v-for="item in filteredTodayWords"
          :key="item.word"
          class="p-3 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900/60 shadow-sm flex flex-col gap-1.5"
        >
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-base font-bold text-slate-800 dark:text-slate-100 select-all">{{ item.word }}</span>
              <button
                type="button"
                class="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-slate-500 dark:text-slate-300 flex items-center justify-center transition cursor-pointer text-xs"
                @click="playWordAudio(item.word)"
                title="朗读单词"
              >
                🔊
              </button>
              <span v-if="item.phonetic" class="text-xs font-mono text-slate-400 dark:text-slate-500">/ {{ item.phonetic }} /</span>
            </div>
            <div class="flex items-center gap-2">
              <span v-if="item.timeStr" class="text-[11px] font-mono text-slate-400">{{ item.timeStr }}</span>
              <span
                class="text-[11px] px-2 py-0.5 rounded-md font-semibold"
                :class="item.wrongTimes > 0 ? 'bg-amber-50 text-amber-600 border border-amber-200/60' : 'bg-emerald-50 text-emerald-600 border border-emerald-200/60'"
              >
                {{ item.wrongTimes > 0 ? `失误 ${item.wrongTimes} 次` : '一遍过' }}
              </span>
            </div>
          </div>
          <div class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed select-all">
            {{ item.trans || '暂无释义' }}
          </div>
          <div class="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
            <span class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
              {{ item.dictName || '练习词库' }}
            </span>
          </div>
        </div>
      </div>

      <!-- 空状态 -->
      <div v-else class="py-12 flex flex-col items-center justify-center text-center text-slate-400">
        <div class="text-3xl mb-2">📖</div>
        <div class="text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">
          {{ todayWordsCount === 0 ? '今日暂未跟打单词' : '未匹配到相关单词' }}
        </div>
        <div class="text-xs text-slate-400 max-w-xs mb-4">
          {{ todayWordsCount === 0 ? '无论是否登录，只要开始跟打背词，系统都会自动记录在此清单中' : '请尝试调整搜索关键词' }}
        </div>
        <button
          v-if="todayWordsCount === 0"
          type="button"
          class="px-4 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-md transition"
          @click="showTodayWordsModal = false; systemPractice()"
        >
          立即开始背词
        </button>
      </div>
    </div>
  </Dialog>
</template>

<style scoped lang="scss">
.stat {
  @apply w-49% box-border flex flex-col items-center justify-center rounded-xl p-2 bg-[var(--bg-history)];
  border: 1px solid gainsboro;

  .num {
    @apply color-[#409eff] text-4xl font-bold;
  }

  .txt {
    @apply color-gray-500;
  }
}

.stat2 {
  @extend .stat;
  @apply py-4 flex-1;
  width: unset;

  .num {
    @apply text-2xl break-keep;
  }
}
</style>
