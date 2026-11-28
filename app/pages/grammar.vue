<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { BasePage, Toast } from '@/base'
import { APP_NAME, Origin } from '@/core/config/env'
import { usePlayWordAudio } from '@/core/hooks/sound'
import { useAccountSync } from '@/core/composables/useAccountSync'

const route = useRoute()
const playWordAudio = usePlayWordAudio()
const accountSync = useAccountSync()

const title = APP_NAME + ' — 时态与语法'

useSeoMeta({
  title,
  description: '英语时态与语法体系课：16种时态时间轴全景、13课基础语法打底、11课进阶长难句语法，附带白话速记口诀、彩色结构公式、真人原声例句与即学即测微测验。',
  ogTitle: title,
  ogDescription: '英语时态与语法体系课：16种时态、基础语法、进阶从句全掌握。',
  ogUrl: Origin + route.fullPath,
})

// 页面视图切换：course (时态与语法体系课) | analyzer (短句四色长难句切片)
const activeViewTab = ref<'course' | 'analyzer'>('course')

// ==================== 1. 时态与语法体系课程模块 ====================
const activeCategoryKey = ref<'tenses' | 'foundation' | 'advanced'>('tenses')
const courseCategories = ref<any[]>([
  {
    key: 'tenses',
    title: '16种时态',
    subtitle: '沿4条时间线，理解时态的结构与用法',
    desc: '4个时间维度 × 4种动作状态，8张图完整覆盖',
    lesson_count: 8,
    badge: '8个单元 · 16时态',
    icon: '⏰',
    colorTheme: 'amber'
  },
  {
    key: 'foundation',
    title: '基础语法',
    subtitle: '先掌握词形、词类和简单句变化，为时态学习打底',
    desc: '名词、冠词、代词、介词、动词及三大基础句式',
    lesson_count: 13,
    badge: '13课打底',
    icon: '🧱',
    colorTheme: 'emerald'
  },
  {
    key: 'advanced',
    title: '进阶语法',
    subtitle: '从句子成分、五大句型进阶到从句和长句拆解',
    desc: '句子八大成分、五大句型、三大复合从句深度拆解',
    lesson_count: 11,
    badge: '11课拔高',
    icon: '🌉',
    colorTheme: 'purple'
  }
])

// 课程小节列表
const courseLessons = ref<any[]>([])
const selectedLessonId = ref<number>(1)
const lessonDetail = ref<any>(null)
const lessonLoading = ref<boolean>(false)

// 微测验交互作答记录 { [exerciseId/index]: selectedOption }
const quizAnswers = ref<Record<number, string>>({})

// 已掌握/已完成打卡的语法课程 ID 列表
const learnedLessons = ref<number[]>([])

function toggleLessonComplete(lessonId: number) {
  const idNum = Number(lessonId)
  const idx = learnedLessons.value.indexOf(idNum)
  if (idx >= 0) {
    learnedLessons.value.splice(idx, 1)
    Toast.info(`已取消第 ${idNum} 课完成标记`)
  } else {
    learnedLessons.value.push(idNum)
    Toast.success(`🎉 恭喜完成第 ${idNum} 课体系课学习！`)
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('tw_learned_grammar_lessons', JSON.stringify(learnedLessons.value))
  }
  accountSync.pushToCloud(true)
}

// 播放发音
function playAudio(text: string) {
  if (!text) return
  playWordAudio(text)
}

// 慢速发音
function playSlowAudio(text: string) {
  if (!text) return
  playAudio(text)
  setTimeout(() => {
    playAudio(text)
  }, 1200)
}

// 加载课程分类
async function loadCourseCategories() {
  try {
    const res = await fetch('/api/grammar/course/categories')
    if (res.ok) {
      const data = await res.json()
      if (data.code === 200 && Array.isArray(data.data) && data.data.length > 0) {
        courseCategories.value = data.data
      }
    }
  } catch {}
}

// 切换课程模块
async function switchCategory(catKey: 'tenses' | 'foundation' | 'advanced') {
  activeCategoryKey.value = catKey
  await loadLessons(catKey)
}

// 加载课程列表
async function loadLessons(categoryKey: string) {
  lessonLoading.value = true
  try {
    const res = await fetch(`/api/grammar/course/lessons?category=${categoryKey}`)
    if (res.ok) {
      const data = await res.json()
      if (data.code === 200 && Array.isArray(data.data) && data.data.length > 0) {
        courseLessons.value = data.data
        selectedLessonId.value = data.data[0].id
        await loadLessonDetail(data.data[0].id)
        return
      }
    }
  } catch {}

  // 本地兜底初始化
  courseLessons.value = [
    { id: 1, title: '现在时态（一）', subtitle: '一般现在时 · 现在进行时', tenses_included: '一般现在时, 现在进行时' },
    { id: 2, title: '现在时态（二）', subtitle: '现在完成时 · 现在完成进行时', tenses_included: '现在完成时, 现在完成进行时' },
    { id: 3, title: '过去时态（一）', subtitle: '一般过去时 · 过去进行时', tenses_included: '一般过去时, 过去进行时' },
    { id: 4, title: '过去时态（二）', subtitle: '过去完成时 · 过去完成进行时', tenses_included: '过去完成时, 过去完成进行时' },
    { id: 5, title: '将来时态（一）', subtitle: '一般将来时 · 将来进行时', tenses_included: '一般将来时, 将来进行时' },
    { id: 6, title: '将来时态（二）', subtitle: '将来完成时 · 将来完成进行时', tenses_included: '将来完成时, 将来完成进行时' },
    { id: 7, title: '过去将来时态（一）', subtitle: '一般过去将来时 · 过去将来进行时', tenses_included: '一般过去将来时, 过去将来进行时' },
    { id: 8, title: '过去将来时态（二）', subtitle: '过去将来完成时 · 过去将来完成进行时', tenses_included: '过去将来完成时, 过去将来完成进行时' },
  ]
  selectedLessonId.value = 1
  await loadLessonDetail(1)
  lessonLoading.value = false
}

// 加载课程详情
async function loadLessonDetail(lessonId: number) {
  lessonLoading.value = true
  quizAnswers.value = {}
  try {
    const res = await fetch(`/api/grammar/course/lesson-detail?id=${lessonId}`)
    if (res.ok) {
      const data = await res.json()
      if (data.code === 200 && data.data) {
        lessonDetail.value = data.data
        lessonLoading.value = false
        return
      }
    }
  } catch {}

  // 本地保底渲染
  lessonDetail.value = {
    lesson: {
      id: lessonId,
      title: '现在时态（一）：一般现在时 vs 现在进行时',
      subtitle: '区别客观习惯与此时此刻正在发生的动作'
    },
    contents: [
      {
        content_type: 'mnemonic',
        title: '通俗白话速记口诀',
        content_body: '经常习惯用现单（一般现在时），主语单三动词变；此时此刻正发生（现在进行时），be加doing别忘记！'
      },
      {
        content_type: 'formula',
        title: '彩色结构公式',
        formula_boxes: [
          { name: '一般现在时', formula: '主语 + 动词原形 / 动词三单(s/es) + 宾语', tip: '表示经常性、规律性动作或客观真理' },
          { name: '现在进行时', formula: '主语 + am / is / are + 动词-ing + 宾语', tip: '表示说话瞬间正在进行的动作' }
        ]
      },
      {
        content_type: 'examples',
        title: '双语原声典型例句',
        examples: [
          { en: 'He plays basketball every Sunday.', cn: '他每个周日都打篮球。（日常习惯）', audio: 'He plays basketball every Sunday' },
          { en: 'He is playing basketball on the court right now.', cn: '他此刻正在球场上打篮球。（正在进行）', audio: 'He is playing basketball on the court right now' },
          { en: 'The sun rises in the east.', cn: '太阳从东方升起。（客观真理）', audio: 'The sun rises in the east' }
        ]
      }
    ],
    exercises: [
      {
        question: 'Look! The children ______ football on the playground.',
        options: ['plays', 'is playing', 'are playing', 'played'],
        correct_answer: 'are playing',
        explanation: '句首有标志词 Look!，表示说话时动作正在发生，应用现在进行时；主语 children 为复数，be 动词用 are。'
      },
      {
        question: 'My father usually ______ to work by subway every morning.',
        options: ['go', 'goes', 'is going', 'went'],
        correct_answer: 'goes',
        explanation: 'usually 和 every morning 是一般现在时标志；主语 My father 为第三人称单数，动词应用三单形式 goes。'
      }
    ]
  }
  lessonLoading.value = false
}

// 选中微测验选项
function handleSelectQuizOption(qIdx: number, opt: string) {
  quizAnswers.value[qIdx] = opt
}

// ==================== 2. 短句长难句四色切片解析模块 (保留现有能力) ====================
const inputText = ref('')
const loading = ref(false)
const requestingAi = ref(false)

const activeGrammar = ref<any>({
  sentence_en: 'Practice makes perfect.',
  sentence_cn: '熟能生巧。',
  structure: [
    { text: 'Practice', role: '主语', color: 'blue' },
    { text: 'makes', role: '谓语动词', color: 'green' },
    { text: 'perfect', role: '宾补/表语', color: 'amber' },
  ],
  tense: '一般现在时',
  clauses: '简单句 (主谓宾/主系表结构)',
  exam_tips: '经典高频谚语。考点提示：主语 Practice 为不可数名词，一般现在时中谓语动词采用单数第三人称形式 makes；搭配：make + adj. 构成使役或宾补结构。',
  source_type: 'admin_verified',
  can_request_ai: true,
})

const presetCategories = ref<any[]>([
  { id: 'all', label: '全部精选' },
  { id: 'exam', label: '中高考高频' },
  { id: 'fables', label: '经典名著' },
  { id: 'daily', label: '地道表达' },
])
const activeCategory = ref('all')
const isFetchingRecommendations = ref(false)

const FALLBACK_CURATED_SENTENCES = [
  {
    category: 'exam',
    sentence_en: 'The fact that he passed the examination pleased his parents.',
    sentence_cn: '他通过了考试这一事实使他的父母感到非常高兴。',
    tense: '一般过去时',
    clauses: '同位语从句 (that引导)',
    exam_tips: '考点：that 引导同位语从句解释 the fact 的具体内容，that 在从句中不充当任何句子成分，只起连接作用，不可省略。',
    structure: [
      { text: 'The fact', role: '主语核心词', color: 'blue' },
      { text: 'that he passed the examination', role: '同位语从句', color: 'purple' },
      { text: 'pleased', role: '谓语动词', color: 'green' },
      { text: 'his parents', role: '宾语', color: 'amber' },
    ],
  },
  {
    category: 'exam',
    sentence_en: 'The scientist who made the breakthrough received the Nobel Prize.',
    sentence_cn: '取得这一重大突破的科学家荣获了诺贝尔奖。',
    tense: '一般过去时',
    clauses: '限制性定语从句 (who引导)',
    exam_tips: '考点：先行词为指人的名词 the scientist，关系代词 who 在定语从句中作主语，修饰限制科学家。搭配：make a breakthrough (取得突破)。',
    structure: [
      { text: 'The scientist', role: '先行词/主语', color: 'blue' },
      { text: 'who made the breakthrough', role: '定语从句', color: 'purple' },
      { text: 'received', role: '谓语动词', color: 'green' },
      { text: 'the Nobel Prize', role: '宾语', color: 'amber' },
    ],
  },
  {
    category: 'fables',
    sentence_en: 'Slow and steady wins the race.',
    sentence_cn: '稳扎稳打方能取胜。（龟兔赛跑）',
    tense: '一般现在时',
    clauses: '并列主语简单句',
    exam_tips: '出自《伊索寓言》。考点：Slow and steady 表示单一概念“稳扎稳打”，作整体主语时谓语动词视作单数 wins。',
    structure: [
      { text: 'Slow and steady', role: '并列复合主语', color: 'blue' },
      { text: 'wins', role: '谓语动词', color: 'green' },
      { text: 'the race', role: '宾语', color: 'amber' },
    ],
  },
  {
    category: 'speeches',
    sentence_en: 'Stay hungry, stay foolish.',
    sentence_cn: '求知若饥，虚心若愚。（史蒂夫·乔布斯 斯坦福大学演讲）',
    tense: '祈使语气',
    clauses: '并列祈使句 (省略主语You)',
    exam_tips: '考点：系表结构的祈使句，stay 作为系动词表示“保持某种状态”，后接形容词 hungry 和 foolish 作表语。',
    structure: [
      { text: '(You)', role: '省略主语', color: 'blue' },
      { text: 'Stay', role: '系动词', color: 'green' },
      { text: 'hungry', role: '表语', color: 'amber' },
      { text: 'stay', role: '系动词', color: 'green' },
      { text: 'foolish', role: '表语', color: 'amber' },
    ],
  },
]

const curatedSentences = ref<any[]>(FALLBACK_CURATED_SENTENCES)

async function fetchRecommendations(category: string = 'all') {
  isFetchingRecommendations.value = true
  try {
    const res = await fetch(`/api/grammar/recommendations?type=sentence&category=${encodeURIComponent(category)}`)
    if (res.ok) {
      const json = await res.json()
      if (json.code === 200 && json.data) {
        if (Array.isArray(json.data.categories) && json.data.categories.length > 0) {
          presetCategories.value = json.data.categories
        }
        if (Array.isArray(json.data.list) && json.data.list.length > 0) {
          curatedSentences.value = json.data.list
          return
        }
      }
    }
  } catch {}
  finally {
    isFetchingRecommendations.value = false
  }
}

watch(activeCategory, (newCat) => {
  fetchRecommendations(newCat)
})

async function handleAnalyzeSentence(sentence?: string, sentenceCn?: string) {
  const target = (sentence || inputText.value).trim()
  if (!target) {
    Toast.warning('请输入需要分析图解的英文句子')
    return
  }
  inputText.value = target
  loading.value = true

  try {
    const res = await fetch(`/api/grammar/query?sentence=${encodeURIComponent(target)}&sentence_cn=${encodeURIComponent(sentenceCn || '')}`)
    if (res.ok) {
      const data = await res.json()
      if (data.code === 200 && data.data) {
        activeGrammar.value = data.data
        loading.value = false
        scrollToBreakdown()
        return
      }
    }
  } catch {}

  // 基础兜底拆解
  const words = target.split(/\s+/)
  activeGrammar.value = {
    sentence_en: target,
    sentence_cn: sentenceCn || '自主查询例句',
    structure: [
      { text: words[0] || '', role: '主语', color: 'blue' },
      { text: words.slice(1, -1).join(' ') || '', role: '谓语动词/核心部分', color: 'green' },
      { text: words[words.length - 1] || '', role: '宾语/修饰成分', color: 'amber' },
    ].filter(s => s.text),
    tense: '常用时态',
    clauses: '标准陈述句',
    exam_tips: '标准句式结构：遵循主谓宾基本语序，注意主谓一致与时态变化。',
    source_type: 'local_parsed',
  }
  loading.value = false
  scrollToBreakdown()
}

function scrollToBreakdown() {
  if (typeof document !== 'undefined') {
    const el = document.getElementById('grammar-breakdown-card')
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

function getSegmentBgClass(color: string) {
  switch (color) {
    case 'blue': return 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200'
    case 'green': return 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
    case 'amber': return 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
    case 'purple': return 'bg-purple-50 dark:bg-purple-950/50 border-purple-200 dark:border-purple-800 text-purple-900 dark:text-purple-200'
    case 'rose': return 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
    default: return 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
  }
}

function getSegmentBadgeClass(color: string) {
  switch (color) {
    case 'blue': return 'bg-blue-500 text-white'
    case 'green': return 'bg-emerald-500 text-white'
    case 'amber': return 'bg-amber-500 text-white'
    case 'purple': return 'bg-purple-500 text-white'
    case 'rose': return 'bg-rose-500 text-white'
    default: return 'bg-slate-500 text-white'
  }
}

onMounted(() => {
  if (typeof localStorage !== 'undefined') {
    try {
      const saved = localStorage.getItem('tw_learned_grammar_lessons')
      if (saved) learnedLessons.value = JSON.parse(saved)
    } catch {}
  }
  const queryParam = route.query.sentence as string
  if (queryParam) {
    activeViewTab.value = 'analyzer'
    handleAnalyzeSentence(queryParam)
  }
  loadCourseCategories()
  loadLessons('tenses')
  fetchRecommendations('all')
})
</script>

<template>
  <BasePage>
    <div class="max-w-6xl mx-auto px-4 py-6 md:py-8 space-y-8">
      <!-- 页面 Hero 标头 -->
      <div class="text-center space-y-2.5">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-50 dark:bg-cyan-950/40 border border-solid border-cyan-200 dark:border-cyan-800 text-cyan-700 dark:text-cyan-300 text-xs font-semibold">
          <span class="w-2 h-2 rounded-full bg-cyan-500 animate-pulse"></span>
          <span>16种时态时间轴 · 基础语法13课 · 进阶从句11课 · 长难句四色切片</span>
        </div>
        <h1 class="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          英语时态与语法体系课
        </h1>
        <p class="text-xs md:text-sm text-slate-500 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
          从单词规则到句子结构，按清晰路径系统学习。配合白话速记口诀、彩色公式与随堂微测，彻底攻克时态与长难句。
        </p>
      </div>

      <!-- 顶级双视图切换栏 -->
      <div class="flex items-center justify-center gap-3 border-b border-solid border-[var(--color-item-border)] pb-4">
        <button
          type="button"
          @click="activeViewTab = 'course'"
          :class="activeViewTab === 'course' ? 'bg-indigo-600 text-white shadow-md' : 'bg-[var(--color-second)] text-slate-600 dark:text-slate-300 hover:bg-[var(--color-third)]'"
          class="px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 cursor-pointer border border-solid border-transparent active:scale-95"
        >
          <span>📚 时态与语法体系课</span>
          <span class="text-xs px-2 py-0.5 rounded-full" :class="activeViewTab === 'course' ? 'bg-white/20 text-white' : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'">推荐·系统大纲</span>
        </button>

        <button
          type="button"
          @click="activeViewTab = 'analyzer'"
          :class="activeViewTab === 'analyzer' ? 'bg-indigo-600 text-white shadow-md' : 'bg-[var(--color-second)] text-slate-600 dark:text-slate-300 hover:bg-[var(--color-third)]'"
          class="px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 cursor-pointer border border-solid border-transparent active:scale-95"
        >
          <span>🔍 短句长难句四色切片</span>
          <span class="text-xs px-2 py-0.5 rounded-full" :class="activeViewTab === 'analyzer' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'">任意单句智能拆解</span>
        </button>
      </div>

      <!-- ==================== 视图 1: 时态与语法体系课 ==================== -->
      <div v-if="activeViewTab === 'course'" class="space-y-6">
        <!-- 推荐学习顺序流程导流条 -->
        <div class="bg-[var(--color-second)] p-4 rounded-2xl border border-solid border-[var(--color-item-border)] shadow-sm flex items-center justify-between flex-wrap gap-3">
          <span class="text-xs font-bold text-slate-500 dark:text-slate-400 pl-2">推荐学习路径：</span>
          <div class="flex items-center gap-2 text-xs font-bold">
            <span class="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-solid border-emerald-200 dark:border-emerald-800">
              ① 基础语法 (13课打底)
            </span>
            <span class="text-slate-400 font-bold">➔</span>
            <span class="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-solid border-amber-200 dark:border-amber-800">
              ② 16种时态 (8单元全景)
            </span>
            <span class="text-slate-400 font-bold">➔</span>
            <span class="px-3 py-1.5 rounded-lg bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-solid border-purple-200 dark:border-purple-800">
              ③ 进阶语法 (11课拔高)
            </span>
          </div>
        </div>

        <!-- 3 大分类板块卡片网格选择器 -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div
            v-for="cat in courseCategories"
            :key="cat.key"
            @click="switchCategory(cat.key)"
            :class="activeCategoryKey === cat.key ? 'border-indigo-600 ring-2 ring-indigo-500/20 shadow-md' : 'border-[var(--color-item-border)] hover:border-indigo-300'"
            class="bg-[var(--color-second)] p-5 rounded-2xl border border-solid transition-all cursor-pointer shadow-sm space-y-3 active:scale-98"
          >
            <div class="flex items-center justify-between">
              <span class="text-2xl">{{ cat.icon }}</span>
              <span class="text-xs px-2.5 py-0.5 rounded-full font-bold" :class="activeCategoryKey === cat.key ? 'bg-indigo-600 text-white' : 'bg-[var(--color-third)] text-slate-600 dark:text-slate-300'">
                {{ cat.badge || `${cat.lesson_count} 课` }}
              </span>
            </div>
            <div>
              <h3 class="text-lg font-bold text-slate-900 dark:text-white">{{ cat.title }}</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{{ cat.subtitle }}</p>
            </div>
          </div>
        </div>

        <!-- 课程互动大看板 (左侧小节目录 + 右侧课程内容精讲) -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <!-- 左侧：课程小节目录 (4列) -->
          <div class="lg:col-span-4 bg-[var(--color-second)] rounded-2xl border border-solid border-[var(--color-item-border)] p-4 shadow-sm space-y-2.5 max-h-[750px] overflow-y-auto">
            <div class="text-xs font-bold text-slate-500 dark:text-slate-400 px-2 pb-1 border-b border-solid border-[var(--color-item-border)]">
              目录清单 (共 {{ courseLessons.length }} 单元)
            </div>
            <div
              v-for="les in courseLessons"
              :key="les.id"
              @click="() => { selectedLessonId = les.id; loadLessonDetail(les.id); }"
              :class="selectedLessonId === les.id ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-500 text-indigo-700 dark:text-indigo-300 font-bold' : 'bg-[var(--color-third)] border-transparent text-slate-700 dark:text-slate-300 hover:border-slate-300'"
              class="p-3 rounded-xl border border-solid transition cursor-pointer flex items-center justify-between group active:scale-98"
            >
              <div class="space-y-0.5 pr-2">
                <div class="text-xs font-bold flex items-center gap-1.5">
                  <span>{{ les.title }}</span>
                  <span v-if="learnedLessons.includes(les.id)" class="text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/80 px-1.5 py-0.5 rounded font-medium">✓ 已学完</span>
                </div>
                <div class="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[200px]">{{ les.subtitle }}</div>
              </div>
              <span class="text-xs text-slate-400 group-hover:text-indigo-600 transition">›</span>
            </div>
          </div>

          <!-- 右侧：当前小节精讲工作台 (8列) -->
          <div class="lg:col-span-8 bg-[var(--color-second)] rounded-2xl border border-solid border-[var(--color-item-border)] p-6 shadow-sm space-y-6">
            <div v-if="lessonLoading" class="text-center py-16 space-y-3">
              <div class="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <div class="text-xs text-slate-500">课程图解加载中...</div>
            </div>

            <template v-else-if="lessonDetail">
              <!-- 课程标题 -->
              <div class="pb-4 border-b border-solid border-[var(--color-item-border)] flex items-start justify-between flex-wrap gap-3">
                <div class="space-y-1">
                  <span class="text-xs font-semibold px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                    当前课题 · 重点突破
                  </span>
                  <h2 class="text-xl font-black text-slate-900 dark:text-white mt-2">
                    {{ lessonDetail.lesson?.title }}
                  </h2>
                  <p class="text-xs text-slate-500 dark:text-slate-400">
                    {{ lessonDetail.lesson?.subtitle }}
                  </p>
                </div>
                <button
                  type="button"
                  @click="toggleLessonComplete(lessonDetail.lesson?.id || selectedLessonId)"
                  :class="learnedLessons.includes(Number(lessonDetail.lesson?.id || selectedLessonId)) ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 hover:bg-emerald-200' : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm'"
                  class="px-4 py-2 rounded-xl font-bold text-xs transition cursor-pointer active:scale-95 flex items-center gap-1.5 shrink-0"
                >
                  <span>{{ learnedLessons.includes(Number(lessonDetail.lesson?.id || selectedLessonId)) ? '✓ 本课已完成打卡' : '🌟 标记完成本课' }}</span>
                </button>
              </div>

              <!-- 课程主要模块 (口诀、公式、表格、例句) -->
              <div v-for="(block, idx) in lessonDetail.contents" :key="idx" class="space-y-3">
                <!-- 口诀卡片 -->
                <div v-if="block.content_type === 'mnemonic'" class="bg-amber-50/80 dark:bg-amber-950/40 border border-solid border-amber-200 dark:border-amber-800 rounded-2xl p-4 space-y-2">
                  <div class="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <span>💡 通俗白话速记口诀</span>
                  </div>
                  <div class="text-xs md:text-sm text-amber-900 dark:text-amber-200 font-medium leading-relaxed">
                    {{ block.content_body }}
                  </div>
                </div>

                <!-- 彩色公式卡片 -->
                <div v-else-if="block.content_type === 'formula'" class="space-y-3">
                  <div class="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                    <span>📐 核心语法公式</span>
                  </div>
                  <div class="grid grid-cols-1 gap-2.5">
                    <div
                      v-for="(f, fIdx) in (block.formula_boxes || [])"
                      :key="fIdx"
                      class="bg-[var(--color-third)] border border-dashed border-indigo-300 dark:border-indigo-800 rounded-xl p-3.5 space-y-1.5"
                    >
                      <div class="text-xs font-bold text-indigo-700 dark:text-indigo-300">{{ f.name }}</div>
                      <div class="font-mono text-xs md:text-sm font-bold text-slate-900 dark:text-white">{{ f.formula }}</div>
                      <div class="text-[11px] text-slate-500 dark:text-slate-400">{{ f.tip }}</div>
                    </div>
                  </div>
                </div>

                <!-- 典型双语原声例句 -->
                <div v-else-if="block.content_type === 'examples'" class="space-y-3">
                  <div class="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between">
                    <span>🗣️ 典型双语原声例句 (点击即可朗读)</span>
                    <span class="text-[11px] text-slate-400">支持标准发音与慢速跟读</span>
                  </div>
                  <div class="space-y-2">
                    <div
                      v-for="(ex, exIdx) in (block.examples || [])"
                      :key="exIdx"
                      class="p-3.5 rounded-xl bg-[var(--color-third)] border border-solid border-[var(--color-item-border)] flex items-start justify-between gap-3 group hover:border-indigo-300 transition"
                    >
                      <div class="space-y-1">
                        <div class="text-xs md:text-sm font-bold text-slate-900 dark:text-white leading-snug">{{ ex.en }}</div>
                        <div class="text-xs text-slate-500 dark:text-slate-400">{{ ex.cn }}</div>
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          @click="playAudio(ex.audio || ex.en)"
                          class="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer transition active:scale-95"
                        >
                          🔊 听
                        </button>
                        <button
                          type="button"
                          @click="playSlowAudio(ex.audio || ex.en)"
                          class="px-2.5 py-1.5 rounded-lg bg-[var(--color-second)] text-slate-600 dark:text-slate-300 hover:text-indigo-600 text-xs font-semibold cursor-pointer transition active:scale-95"
                        >
                          🐢 慢
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- 随堂互动微测验 (即学即练) -->
              <div v-if="lessonDetail.exercises && lessonDetail.exercises.length > 0" class="pt-4 border-t border-solid border-[var(--color-item-border)] space-y-4">
                <div class="flex items-center justify-between">
                  <div class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>📝 随堂即测即判 (共 {{ lessonDetail.exercises.length }} 题)</span>
                  </div>
                  <span class="text-xs text-slate-400">点击选项立即反馈对错与精解</span>
                </div>

                <div class="space-y-4">
                  <div
                    v-for="(quiz, qIdx) in lessonDetail.exercises"
                    :key="qIdx"
                    class="bg-[var(--color-third)] p-4 rounded-xl border border-solid border-[var(--color-item-border)] space-y-3"
                  >
                    <div class="text-xs md:text-sm font-bold text-slate-900 dark:text-white">
                      {{ qIdx + 1 }}. {{ quiz.question }}
                    </div>

                    <!-- 选项列表 -->
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        v-for="opt in quiz.options"
                        :key="opt"
                        type="button"
                        @click="handleSelectQuizOption(qIdx, opt)"
                        :class="[
                          quizAnswers[qIdx] === opt
                            ? (opt === quiz.correct_answer ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-rose-600 text-white border-rose-600')
                            : (quizAnswers[qIdx] && opt === quiz.correct_answer ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold' : 'bg-[var(--color-second)] text-slate-700 dark:text-slate-300 border-[var(--color-item-border)] hover:border-indigo-400')
                        ]"
                        class="p-2.5 rounded-lg border border-solid text-xs font-semibold text-left transition cursor-pointer flex items-center justify-between"
                      >
                        <span>{{ opt }}</span>
                        <span v-if="quizAnswers[qIdx] === opt">
                          {{ opt === quiz.correct_answer ? '✓ 正确' : '✕ 错误' }}
                        </span>
                      </button>
                    </div>

                    <!-- 答题后错题解析 -->
                    <div v-if="quizAnswers[qIdx]" class="p-3 rounded-lg text-xs font-medium space-y-1" :class="quizAnswers[qIdx] === quiz.correct_answer ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300' : 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300'">
                      <div>考点分析：{{ quiz.explanation }}</div>
                    </div>
                  </div>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>

      <!-- ==================== 视图 2: 短句长难句四色切片解析 (保留全部现有功能) ==================== -->
      <div v-if="activeViewTab === 'analyzer'" class="space-y-8">
        <!-- 搜索输入与快捷探索区 -->
        <div class="bg-[var(--color-second)] rounded-2xl border border-solid border-[var(--color-item-border)] p-4 md:p-6 shadow-sm space-y-4">
          <div class="flex flex-col sm:flex-row items-stretch gap-2.5">
            <div class="relative flex-1">
              <input
                v-model="inputText"
                @keyup.enter="handleAnalyzeSentence()"
                type="text"
                placeholder="输入或粘贴任意英文长难句，例如：The scientist who made the breakthrough received the Nobel Prize."
                class="w-full bg-[var(--color-third)] border border-solid border-[var(--color-item-border)] rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition font-sans"
              />
              <button
                v-if="inputText"
                @click="inputText = ''"
                type="button"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs"
              >
                ✕
              </button>
            </div>
            <button
              type="button"
              :disabled="loading"
              @click="handleAnalyzeSentence()"
              class="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-sm transition shadow-sm cursor-pointer flex items-center justify-center gap-2 shrink-0 active:scale-95"
            >
              <span v-if="loading" class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              <span>{{ loading ? '图解剖析中...' : '一键语法图解' }}</span>
            </button>
          </div>

          <!-- 分类筛选与动态长难句推荐 -->
          <div class="space-y-3 pt-2 border-t border-solid border-[var(--color-item-border)]">
            <div class="flex items-center justify-between flex-wrap gap-2">
              <div class="flex items-center gap-1.5 flex-wrap text-xs">
                <span class="font-medium text-slate-500 dark:text-slate-400 shrink-0">长难句常考分类：</span>
                <button
                  v-for="cat in presetCategories"
                  :key="cat.id"
                  type="button"
                  @click="activeCategory = cat.id"
                  :class="activeCategory === cat.id ? 'bg-indigo-600 text-white shadow-xs font-semibold' : 'bg-[var(--color-third)] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'"
                  class="px-2.5 py-1 rounded-lg border border-solid border-[var(--color-item-border)] transition cursor-pointer text-xs"
                >
                  {{ cat.label }}
                </button>
              </div>
              <span v-if="isFetchingRecommendations" class="text-xs text-indigo-500 flex items-center gap-1">
                <span class="w-3 h-3 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></span>
                <span>加载精选库中...</span>
              </span>
            </div>

            <!-- 经典长难句推荐卡片清单 -->
            <div class="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400">
              <button
                v-for="(st, idx) in curatedSentences.slice(0, 8)"
                :key="idx"
                type="button"
                @click="handleAnalyzeSentence(st.sentence_en, st.sentence_cn)"
                class="px-3 py-1.5 rounded-lg bg-[var(--color-third)] hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-300 border border-solid border-[var(--color-item-border)] transition cursor-pointer text-left truncate max-w-[260px] flex items-center gap-1.5"
                :title="st.sentence_en + (st.sentence_cn ? ' — ' + st.sentence_cn : '')"
              >
                <span class="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0"></span>
                <span class="truncate">{{ st.sentence_en }}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- 当前句子的四色语法图解大卡片 -->
        <div id="grammar-breakdown-card" class="bg-[var(--color-second)] rounded-2xl border border-solid border-[var(--color-item-border)] p-6 md:p-8 shadow-sm space-y-6">
          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-solid border-[var(--color-item-border)]">
            <div class="space-y-1">
              <span class="text-xs font-semibold px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                当前剖析对象
              </span>
              <h2 class="text-xl md:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {{ activeGrammar.sentence_en }}
              </h2>
              <p class="text-sm text-slate-500 dark:text-slate-400">
                {{ activeGrammar.sentence_cn }}
              </p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <button
                type="button"
                @click="playAudio(activeGrammar.sentence_en)"
                class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition shadow-sm cursor-pointer flex items-center gap-1 active:scale-95"
              >
                <span>🔊 原声朗读</span>
              </button>
            </div>
          </div>

          <!-- 四色成分切片 -->
          <div class="space-y-3">
            <div class="text-xs font-bold text-slate-700 dark:text-slate-300">
              🌈 主谓宾状从四色成分切片：
            </div>
            <div class="flex flex-wrap gap-2.5">
              <div
                v-for="(seg, sIdx) in activeGrammar.structure"
                :key="sIdx"
                :class="getSegmentBgClass(seg.color)"
                class="px-3.5 py-2.5 rounded-xl border border-solid flex flex-col gap-1 shadow-xs"
              >
                <div class="text-sm md:text-base font-bold">{{ seg.text }}</div>
                <div class="flex items-center gap-1.5">
                  <span :class="getSegmentBadgeClass(seg.color)" class="px-1.5 py-0.2 rounded text-[10px] font-bold">
                    {{ seg.role }}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <!-- 时态、句型与考点精解 -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div class="p-4 rounded-xl bg-[var(--color-third)] border border-solid border-[var(--color-item-border)] space-y-1">
              <div class="text-xs font-bold text-indigo-700 dark:text-indigo-300">⏳ 核心时态</div>
              <div class="text-sm font-bold text-slate-800 dark:text-slate-200">{{ activeGrammar.tense || '一般现在时' }}</div>
            </div>

            <div class="p-4 rounded-xl bg-[var(--color-third)] border border-solid border-[var(--color-item-border)] space-y-1">
              <div class="text-xs font-bold text-purple-700 dark:text-purple-300">📑 句式结构</div>
              <div class="text-sm font-bold text-slate-800 dark:text-slate-200">{{ activeGrammar.clauses || '简单句' }}</div>
            </div>
          </div>

          <!-- 考点精解 -->
          <div class="bg-amber-50/70 dark:bg-amber-950/40 border border-solid border-amber-200 dark:border-amber-800 rounded-xl p-4 space-y-1">
            <div class="text-xs font-bold text-amber-800 dark:text-amber-300">💡 考点与语法解析</div>
            <p class="text-xs md:text-sm text-amber-900 dark:text-amber-200 leading-relaxed font-medium">
              {{ activeGrammar.exam_tips }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </BasePage>
</template>
