import dayjs from 'dayjs'
import isBetween from 'dayjs/plugin/isBetween'
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore'
import type { Card } from 'ts-fsrs'
import type { Word } from '../types/types'
import type { TodayStudyWordItem } from './todayWords'

export function shuffle<T>(array: T[]): T[] {
  const result = array.slice()
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

dayjs.extend(isBetween)
dayjs.extend(isSameOrBefore)

export type StageReviewWindow = 'yesterday' | 'week' | 'month' | 'all'

export interface StageReviewWindowMeta {
  key: StageReviewWindow
  label: string
  subLabel: string
  icon: string
  description: string
}

export const STAGE_REVIEW_WINDOWS: StageReviewWindowMeta[] = [
  {
    key: 'yesterday',
    label: '昨日所学',
    subLabel: '隔夜强巩固',
    icon: '⚡',
    description: '针对昨天新学或复习过的单词，趁热打铁打乱抽测，抗遗忘效率最高。',
  },
  {
    key: 'week',
    label: '近 7 天',
    subLabel: '周度大过筛',
    icon: '🗓️',
    description: '整合过去 7 天内沉淀的所有词汇，全量随机洗牌，打破局部顺序记忆。',
  },
  {
    key: 'month',
    label: '近 30 天',
    subLabel: '月度大考池',
    icon: '📆',
    description: '近一个月的学习成果大阅兵，大浪淘沙查漏补缺，加固长效记忆。',
  },
  {
    key: 'all',
    label: '全量已学',
    subLabel: '历史大乱斗',
    icon: '📚',
    description: '从当前词典历史学过的全部词库中随机大乱斗，全面检验词汇储备。',
  },
]

/**
 * 读取本地存储中某天的具体单词明细
 */
export function getStudyWordsByDate(dateStr: string): TodayStudyWordItem[] {
  if (typeof window === 'undefined' || !dateStr) return []
  try {
    const raw = localStorage.getItem(`tw_today_words_${dateStr}`)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch (e) {
    console.warn(`[StageReview] 读取 ${dateStr} 学词流水异常:`, e)
  }
  return []
}

export interface GetStageReviewPoolOptions {
  words: Word[]
  fsrsData?: Record<string, Card>
  dictId?: string | number
  window: StageReviewWindow
  ignoreSet?: Set<string>
  lastLearnIndex?: number
  now?: Date | string
}

/**
 * 核心引擎：根据时间窗口（昨日 / 近7天 / 近30天 / 全量）抽取候选单词池
 */
export function getStageReviewWordPool(options: GetStageReviewPoolOptions): Word[] {
  const {
    words = [],
    fsrsData = {},
    window: timeWindow,
    ignoreSet = new Set<string>(),
    lastLearnIndex = 0,
    now: customNow,
  } = options

  if (!Array.isArray(words) || words.length === 0) return []

  const now = dayjs(customNow || new Date())
  const wordMap = new Map<string, Word>()
  for (const w of words) {
    if (w && w.word) {
      wordMap.set(w.word.toLowerCase(), w)
    }
  }

  const matchedWordKeys = new Set<string>()

  // 1. 全量已学模式
  if (timeWindow === 'all') {
    // 词典进度之前的所有词
    const learnedEnd = Math.min(Math.max(Number(lastLearnIndex) || 0, 0), words.length)
    for (let i = 0; i < learnedEnd; i++) {
      const w = words[i]
      if (w && w.word && !ignoreSet.has(w.word)) {
        matchedWordKeys.add(w.word.toLowerCase())
      }
    }
    // 外加有 FSRS 学习记录的词
    for (const [k] of Object.entries(fsrsData)) {
      if (wordMap.has(k.toLowerCase()) && !ignoreSet.has(k)) {
        matchedWordKeys.add(k.toLowerCase())
      }
    }

    return Array.from(matchedWordKeys)
      .map(k => wordMap.get(k)!)
      .filter(Boolean)
  }

  // 2. 时间窗口边界计算
  let startTime: dayjs.Dayjs
  let endTime: dayjs.Dayjs
  const datesToScan: string[] = []

  if (timeWindow === 'yesterday') {
    const yesterday = now.subtract(1, 'day')
    startTime = yesterday.startOf('day')
    endTime = yesterday.endOf('day')
    datesToScan.push(yesterday.format('YYYY-MM-DD'))
  } else if (timeWindow === 'week') {
    startTime = now.subtract(7, 'day').startOf('day')
    endTime = now.endOf('day')
    for (let i = 0; i <= 7; i++) {
      datesToScan.push(now.subtract(i, 'day').format('YYYY-MM-DD'))
    }
  } else {
    // month
    startTime = now.subtract(30, 'day').startOf('day')
    endTime = now.endOf('day')
    for (let i = 0; i <= 30; i++) {
      datesToScan.push(now.subtract(i, 'day').format('YYYY-MM-DD'))
    }
  }

  // 来源 A：从 FSRS 记忆卡片的 last_review 时间戳精准判定
  for (const [wordKey, card] of Object.entries(fsrsData)) {
    if (!card || !card.last_review) continue
    if (ignoreSet.has(wordKey)) continue
    if (!wordMap.has(wordKey.toLowerCase())) continue

    const reviewTime = dayjs(card.last_review)
    if (reviewTime.isValid() && (reviewTime.isAfter(startTime) || reviewTime.isSame(startTime)) && (reviewTime.isBefore(endTime) || reviewTime.isSame(endTime))) {
      matchedWordKeys.add(wordKey.toLowerCase())
    }
  }

  // 来源 B：从按日流水分区 tw_today_words_${date} 补充扫描（保障本地/未登录访客离线体验）
  for (const dateStr of datesToScan) {
    const dayWords = getStudyWordsByDate(dateStr)
    for (const item of dayWords) {
      if (!item || !item.word) continue
      const lower = item.word.toLowerCase()
      if (wordMap.has(lower) && !ignoreSet.has(item.word)) {
        matchedWordKeys.add(lower)
      }
    }
  }

  return Array.from(matchedWordKeys)
    .map(k => wordMap.get(k)!)
    .filter(Boolean)
}

export interface StageReviewSampleResult {
  words: Word[]
  available: number
  requested: number
  window: StageReviewWindow
}

/**
 * 对时间池词单进行完全随机打乱并截取指定数量
 */
export function sampleStageReviewWords(
  poolWords: Word[],
  count: number,
  timeWindow: StageReviewWindow
): StageReviewSampleResult {
  const available = poolWords.length
  const safeCount = Math.min(Math.max(Math.floor(Number(count) || 0), 1), available)
  const shuffled = shuffle(poolWords.slice())
  const words = shuffled.slice(0, safeCount)

  return {
    words,
    available,
    requested: count,
    window: timeWindow,
  }
}

/**
 * 一次性获取 4 种时间窗口的可用词汇量摘要（用于面板上实时呈现各按钮徽标数字）
 */
export function getStageReviewWindowsSummary(
  options: Omit<GetStageReviewPoolOptions, 'window'>
): Record<StageReviewWindow, number> {
  const yesterdayPool = getStageReviewWordPool({ ...options, window: 'yesterday' })
  const weekPool = getStageReviewWordPool({ ...options, window: 'week' })
  const monthPool = getStageReviewWordPool({ ...options, window: 'month' })
  const allPool = getStageReviewWordPool({ ...options, window: 'all' })

  return {
    yesterday: yesterdayPool.length,
    week: weekPool.length,
    month: monthPool.length,
    all: allPool.length,
  }
}
