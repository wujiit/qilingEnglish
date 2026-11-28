<script setup lang="ts">
/**
 * KidsImmersiveMode — 无干扰儿童大屏模式（全方位体验进化版）
 * 专为儿童与外语学习者量身定制：
 * 1. 纯净沉浸大屏：Teleport 置于 body 顶层，彻底杜绝侧边栏穿透
 * 2. 明确真实词库：顶部高亮展示用户选择的真实词库名、单元及单词进度
 * 3. 拒绝赶场（人本化交互）：
 *    - 打完一个单词/句子后，默认不自动跳题！
 *    - 拼写成功后自动清晰再朗读 1 次发音，强化听力与发音记忆
 *    - 界面弹出欢庆反馈与大号【下一题 ➔ (Enter/空格)】按钮，让学生从容吸收
 *    - 顶部/底部提供【⏱️ 自动翻页】自由开关（默认关闭）
 * 4. 效果音质感彻底升级：
 *    - 错误音：温和低频橡胶顿音（180Hz->110Hz），绝不刺耳，不惩罚学生
 *    - 完成音：璀璨悦耳的 4 音上升和弦水晶铃声（C5->E5->G5->C6），成就感拉满
 *    - 错误音与完成音天壤之别，100% 鲜明可辨
 *    - 工具栏提供【🔔 效果音: 开 / 🔕 效果音: 关】一键直观开关，完美同步设置
 * 5. 模式感知智能「提示」按钮（彻底解决跟写模式下点击无区别的疑惑）：
 *    - 【有示例跟写】模式：按钮显示为【💡 慢速发音】，点击慢速 0.75x 播放音标与发音
 *    - 【默认背写】模式：按钮显示为【👁️ 答案提示 / 🙈 隐藏提示】，点击隐藏下划线瞬间金光浮现答案字母（按空格亦可偷看）
 * 6. 句子排版重构：
 *    - 权威中文整句置顶卡片，下方英文字句严格统一 baseline 基线对齐，行云流水
 * 7. 底部工具栏全深色高对比度防白化保护，100% 清晰可见
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { Word } from '@/core/types/types.ts'
import { usePlayBeep, usePlayCorrect, usePlayKeyboardAudio, usePlayWordAudio, useTTsPlayAudio } from '@/core/hooks/sound.ts'
import { useSettingStore } from '@/core/stores/setting.ts'
import { useBaseStore } from '@/core/stores/base.ts'
import { usePracticeStore } from '@/core/stores/practice.ts'
import { Toast } from '@/base'

interface IProps {
  words: Word[]
  currentIndex: number
  dictTitle?: string
  dict?: any
}

const props = withDefaults(defineProps<IProps>(), {
  words: () => [],
  currentIndex: 0,
  dictTitle: '记词猫',
})

const emit = defineEmits<{
  'update:currentIndex': [val: number]
  close: []
  next: []
  prev: []
}>()

const settingStore = useSettingStore()
const baseStore = useBaseStore()
const statStore = usePracticeStore()

const playKeyboardAudio = usePlayKeyboardAudio()
const playBeep = usePlayBeep()
const playCorrect = usePlayCorrect()
const playWordAudio = usePlayWordAudio()
const ttsPlay = useTTsPlayAudio()

// --- 状态定义 ---
const isFullscreen = ref(false)
const currentWordIndex = ref(props.currentIndex)
const isSpeaking = ref(false)
const isCollected = ref(false)
const showHintTemporary = ref(false) // 背写模式下临时显示提示

// --- 自动翻页控制（默认关闭，给孩子充分吸收与听读时间） ---
const autoAdvance = ref(false)
const countdownSec = ref(3)
let countdownTimer: ReturnType<typeof setInterval> | null = null

// --- 模式控制 ---
// 1. 打字引导模式：'follow'（有示例跟写） vs 'dictation'（无示例背写/默写）
const guideMode = ref<'follow' | 'dictation'>('follow')

// 2. 练习内容类型：'word'（核心单词打字） vs 'sentence'（文章例句整句打字）
const contentMode = ref<'word' | 'sentence'>('word')

// --- 单词打字状态 ---
const wordInput = ref('')
const isWordCompleted = ref(false)

// --- 句子打字分词槽状态 ---
interface SentenceToken {
  raw: string
  clean: string
  punct: string
  input: string
  completed: boolean
}
const sentenceSlots = ref<SentenceToken[]>([])
const activeWordSlotIndex = ref(0)
const isSentenceCompleted = ref(false)

// --- 当前词与词典元数据计算 ---
const currentWord = computed<Word | null>(() => {
  return props.words[currentWordIndex.value] ?? null
})

// 真实词库名称
const realDictName = computed(() => {
  return (
    props.dict?.name ||
    baseStore.sdict?.name ||
    props.dictTitle ||
    '当前词库'
  )
})

// 分组与单元
const groupIndex = computed(() => {
  return Math.floor(currentWordIndex.value / 10) + 1
})

// 当前词是否包含例句
const hasSentences = computed(() => {
  return Boolean(currentWord.value?.sentences && currentWord.value.sentences.length > 0)
})

// 当前活跃句子
const currentSentence = computed(() => {
  if (currentWord.value?.sentences && currentWord.value.sentences.length > 0) {
    return currentWord.value.sentences[0]
  }
  return null
})

// 是否日语词库
const isJapanese = computed(() => {
  const w = currentWord.value?.word || ''
  const lang = currentWord.value?.langType || props.dict?.language
  return (
    lang === 'ja' ||
    lang === 'ja-JP' ||
    /[\u3040-\u309F\u30A0-\u30FF]/.test(w) ||
    Boolean(props.dict?.enName?.toLowerCase().includes('japan'))
  )
})

// 目标击键字符串
const targetWordText = computed(() => {
  if (!currentWord.value) return ''
  return currentWord.value.word.trim()
})

// 学习计时格式化 (分:秒)
const formattedTimer = computed(() => {
  const secTotal = Math.floor(statStore.spend / 1000)
  const m = Math.floor(secTotal / 60)
  const s = secTotal % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
})

// --- 句子分词解析 ---
function parseSentenceTokens(sentenceText: string): SentenceToken[] {
  if (!sentenceText) return []
  const rawTokens = sentenceText.trim().split(/\s+/)
  return rawTokens.map(token => {
    const match = token.match(/^([a-zA-Z0-9'-]+)([^a-zA-Z0-9'-]*)$/)
    if (match) {
      return {
        raw: token,
        clean: match[1],
        punct: match[2] || '',
        input: '',
        completed: false,
      }
    }
    const clean = token.replace(/[^a-zA-Z0-9'-]/g, '')
    const punct = token.replace(/[a-zA-Z0-9'-]/g, '')
    return {
      raw: token,
      clean,
      punct,
      input: '',
      completed: clean.length === 0,
    }
  })
}

// 初始化句子槽
function initSentenceSlots() {
  clearAutoAdvanceCountdown()
  const sent = currentSentence.value
  if (!sent || !sent.c) {
    sentenceSlots.value = []
    activeWordSlotIndex.value = 0
    isSentenceCompleted.value = false
    return
  }

  sentenceSlots.value = parseSentenceTokens(sent.c)
  activeWordSlotIndex.value = 0
  isSentenceCompleted.value = false
}

// 初始化单词槽
function initWordSlots() {
  clearAutoAdvanceCountdown()
  wordInput.value = ''
  isWordCompleted.value = false
}

// 加载当前词
function loadCurrent() {
  clearAutoAdvanceCountdown()
  if (!currentWord.value) return
  isCollected.value = Boolean((baseStore as any).isWordCollect?.(currentWord.value))
  showHintTemporary.value = false

  if (contentMode.value === 'sentence' && hasSentences.value) {
    initSentenceSlots()
  } else {
    contentMode.value = 'word'
    initWordSlots()
  }

  // 初始播读发音
  playPronunciation(false)
}

// 发音朗读（支持指定语速，例如 0.75x 慢速）
function playPronunciation(force = false, rate?: number) {
  if (isSpeaking.value && !force) return
  isSpeaking.value = true

  const onEnd = () => {
    isSpeaking.value = false
  }

  const playRate = rate ?? 1.0

  if (contentMode.value === 'sentence' && currentSentence.value?.c) {
    ttsPlay(currentSentence.value.c, { onEnd, rate: playRate })
  } else if (currentWord.value) {
    const w = currentWord.value.word
    const phonetic = currentWord.value.notation || currentWord.value.phonetic0
    const lang = isJapanese.value ? 'ja' : 'en'

    if (rate && rate < 1.0) {
      ttsPlay(w, { onEnd, rate: playRate, lang: isJapanese.value ? 'ja' : 'en' })
    } else {
      playWordAudio(w, true, onEnd, undefined, { lang, phonetic })
    }
  } else {
    isSpeaking.value = false
  }
}

// 自动翻页倒计时
function startAutoAdvanceCountdown() {
  if (!autoAdvance.value) return
  clearAutoAdvanceCountdown()
  countdownSec.value = 3
  countdownTimer = setInterval(() => {
    countdownSec.value--
    if (countdownSec.value <= 0) {
      clearAutoAdvanceCountdown()
      next()
    }
  }, 1000)
}

function clearAutoAdvanceCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
}

// 单词拼写完成
function finishWord() {
  isWordCompleted.value = true
  playCorrect() // 播放全新悦耳和弦音

  // 拼写完成后，发音再清晰完整重读 1 次！
  setTimeout(() => {
    playPronunciation(true)
  }, 260)

  if (autoAdvance.value) {
    startAutoAdvanceCountdown()
  }
}

// 句子拼写完成
function finishSentence() {
  isSentenceCompleted.value = true
  playCorrect() // 播放全新悦耳和弦音

  // 例句整句打完后，发音再朗读一遍整句！
  setTimeout(() => {
    playPronunciation(true)
  }, 260)

  if (autoAdvance.value) {
    startAutoAdvanceCountdown()
  }
}

// 句子词槽推进
function advanceSentenceSlot() {
  if (activeWordSlotIndex.value < sentenceSlots.value.length - 1) {
    activeWordSlotIndex.value++
    while (
      activeWordSlotIndex.value < sentenceSlots.value.length &&
      !sentenceSlots.value[activeWordSlotIndex.value].clean
    ) {
      sentenceSlots.value[activeWordSlotIndex.value].completed = true
      activeWordSlotIndex.value++
    }
    if (activeWordSlotIndex.value >= sentenceSlots.value.length) {
      finishSentence()
    }
  } else {
    finishSentence()
  }
}

// 键盘事件处理
function handleKeyDown(e: KeyboardEvent) {
  // ESC 退出大屏
  if (e.key === 'Escape') {
    e.preventDefault()
    exitMode()
    return
  }

  // 完成状态下的键盘响应：Enter / 空格 翻页；R 键重听
  if (isWordCompleted.value || isSentenceCompleted.value) {
    if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') {
      e.preventDefault()
      next()
      return
    }
    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault()
      playPronunciation(true)
      return
    }
  }

  // 左右方向键翻页
  if (e.key === 'ArrowLeft') {
    e.preventDefault()
    prev()
    return
  }
  if (e.key === 'ArrowRight') {
    e.preventDefault()
    next()
    return
  }

  // Tab 键切换【跟写】与【背写】模式
  if (e.key === 'Tab') {
    e.preventDefault()
    toggleGuideMode()
    return
  }

  // F1 或 Ctrl+P 朗读
  if (e.code === 'F1' || (e.ctrlKey && e.code === 'KeyP')) {
    e.preventDefault()
    playPronunciation(true)
    return
  }

  // --- A. 单词模式打字 ---
  if (contentMode.value === 'word' && currentWord.value) {
    if (isWordCompleted.value) return
    const target = targetWordText.value

    if (e.key === 'Backspace') {
      e.preventDefault()
      wordInput.value = wordInput.value.slice(0, -1)
      return
    }

    if (e.key === ' ' || e.code === 'Space') {
      const targetChar = target[wordInput.value.length]
      if (targetChar !== ' ') {
        e.preventDefault()
        handleHintAction()
        return
      }
    }

    if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault()
      const targetChar = target[wordInput.value.length]
      const inputChar = e.key

      if (targetChar && targetChar.toLowerCase() === inputChar.toLowerCase()) {
        wordInput.value += targetChar
        playKeyboardAudio()

        // 单词敲完
        if (wordInput.value.length >= target.length) {
          finishWord()
        }
      } else {
        playBeep()
      }
    }
  }

  // --- B. 句子模式打字 ---
  else if (contentMode.value === 'sentence' && sentenceSlots.value.length > 0) {
    if (isSentenceCompleted.value) return
    const currentSlot = sentenceSlots.value[activeWordSlotIndex.value]
    if (!currentSlot) return

    if (e.key === 'Backspace') {
      e.preventDefault()
      if (currentSlot.input.length > 0) {
        currentSlot.input = currentSlot.input.slice(0, -1)
      } else if (activeWordSlotIndex.value > 0) {
        activeWordSlotIndex.value--
        const prevSlot = sentenceSlots.value[activeWordSlotIndex.value]
        if (prevSlot) prevSlot.completed = false
      }
      return
    }

    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault()
      if (currentSlot.input.length >= currentSlot.clean.length) {
        currentSlot.completed = true
        advanceSentenceSlot()
      } else {
        handleHintAction()
      }
      return
    }

    if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault()
      const targetChar = currentSlot.clean[currentSlot.input.length]
      const inputChar = e.key

      const isMatch = targetChar && targetChar.toLowerCase() === inputChar.toLowerCase()
      if (isMatch) {
        currentSlot.input += targetChar
        playKeyboardAudio()

        if (currentSlot.input.length >= currentSlot.clean.length) {
          currentSlot.completed = true
          advanceSentenceSlot()
        }
      } else {
        playBeep()
      }
    }
  }
}

// 切换【跟写】与【背写】模式
function toggleGuideMode() {
  guideMode.value = guideMode.value === 'follow' ? 'dictation' : 'follow'
  showHintTemporary.value = false
  Toast.info(guideMode.value === 'follow' ? '已切换为：【有示例跟写】模式（显示示例照着打）' : '已切换为：【默认背写】模式（下划线留白考验默写）')
}

// 切换【核心单词】与【文章例句】
function toggleContentMode() {
  if (!hasSentences.value) {
    Toast.info('当前单词暂无读物例句')
    contentMode.value = 'word'
    return
  }
  contentMode.value = contentMode.value === 'word' ? 'sentence' : 'word'
  if (contentMode.value === 'sentence') {
    initSentenceSlots()
  } else {
    initWordSlots()
  }
  playPronunciation(true)
}

// 切换自动翻页
function toggleAutoAdvance() {
  autoAdvance.value = !autoAdvance.value
  if (!autoAdvance.value) {
    clearAutoAdvanceCountdown()
    Toast.info('已关闭自动翻页，拼写完成后请按 Enter 或点击【下一题】')
  } else {
    Toast.success('已开启自动翻页（完成后 3 秒自动进入下一题）')
    if (isWordCompleted.value || isSentenceCompleted.value) {
      startAutoAdvanceCountdown()
    }
  }
}

// 效果音开关切换（与 settingStore.effectSound 真实同步联动）
function toggleEffectSound() {
  settingStore.effectSound = !settingStore.effectSound
  if (settingStore.effectSound) {
    playCorrect() // 试听一次悦耳和弦音
    Toast.success('已开启效果音（包含敲错提示与完成和弦音）')
  } else {
    Toast.info('已关闭效果音')
  }
}

// 模式感知提示动作（彻底解决“提示看不出任何区别”的困惑）
function handleHintAction() {
  if (guideMode.value === 'follow') {
    // 【跟写模式】：示例字母已经在屏幕上展示，点击提供慢速发音强化
    playPronunciation(true, 0.75)
    Toast.info('提示：当前为跟写模式，示例字母已在屏幕上；已为您慢速发音（若需默写可点击左侧徽章切换为【默认背写】）')
  } else {
    // 【背写模式】：原本隐藏的下划线处金光浮现答案字母！
    showHintTemporary.value = !showHintTemporary.value
    if (showHintTemporary.value) {
      Toast.info('已浮现提示字母（按空格也可偷看提示）')
    }
  }
}

// 翻页
function prev() {
  clearAutoAdvanceCountdown()
  if (currentWordIndex.value > 0) {
    currentWordIndex.value--
    emit('update:currentIndex', currentWordIndex.value)
    emit('prev')
    loadCurrent()
  } else {
    Toast.info('已经是第一题啦~')
  }
}

function next() {
  clearAutoAdvanceCountdown()
  if (currentWordIndex.value < props.words.length - 1) {
    currentWordIndex.value++
    emit('update:currentIndex', currentWordIndex.value)
    emit('next')
    loadCurrent()
  } else {
    Toast.success('恭喜完成本单元全部练习！')
    exitMode()
  }
}

function skip() {
  next()
}

function repeatCurrent() {
  clearAutoAdvanceCountdown()
  if (contentMode.value === 'sentence') {
    initSentenceSlots()
  } else {
    initWordSlots()
  }
  playPronunciation(true)
}

function toggleCollect() {
  isCollected.value = !isCollected.value
  Toast.success(isCollected.value ? '已加入生词本 ⭐' : '已取消收藏')
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().then(() => {
      isFullscreen.value = true
    }).catch(() => {})
  } else {
    document.exitFullscreen().then(() => {
      isFullscreen.value = false
    }).catch(() => {})
  }
}

function exitMode() {
  clearAutoAdvanceCountdown()
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {})
  }
  emit('close')
}

watch(() => props.currentIndex, val => {
  if (val !== currentWordIndex.value) {
    currentWordIndex.value = val
    loadCurrent()
  }
})

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown)
  toggleFullscreen()
  loadCurrent()
})

onUnmounted(() => {
  clearAutoAdvanceCountdown()
  window.removeEventListener('keydown', handleKeyDown)
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {})
  }
})
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[99999999] w-screen h-screen bg-[#0a0e17] text-white flex flex-col justify-between overflow-hidden select-none font-sans">
      
      <!-- 1. 顶部状态与控制栏 -->
      <header class="flex justify-between items-center px-6 md:px-12 py-3 border-b border-white/10 bg-slate-900/90 backdrop-blur-md shrink-0">
        <!-- 左侧：真实词库名、单元与当前词号 -->
        <div class="flex items-center gap-3">
          <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
          <div class="flex flex-wrap items-center gap-2">
            <!-- 真实词库名 -->
            <span class="text-xs md:text-sm px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-semibold flex items-center gap-1.5">
              <svg class="w-4 h-4 text-indigo-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg>
              <span>{{ realDictName }}</span>
            </span>

            <!-- 分组单元 -->
            <span class="text-xs md:text-sm px-2.5 py-0.5 rounded-full bg-white/5 text-slate-300 font-medium">
              第 {{ groupIndex }} 组
            </span>

            <!-- 单词进度 -->
            <span class="text-xs text-slate-400 font-mono hidden sm:inline-block">
              词汇 {{ currentWordIndex + 1 }} / {{ words.length }}
            </span>
          </div>
        </div>

        <!-- 右侧：学习时长、跟写/背写切换、例句切换、自动翻页、全屏与退出 -->
        <div class="flex items-center gap-2 md:gap-3">
          <!-- 计时器 -->
          <div class="hidden sm:flex items-center gap-1.5 text-xs md:text-sm font-mono text-slate-400 bg-white/5 px-2.5 py-1 rounded-full">
            <svg class="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            <span>{{ formattedTimer }}</span>
          </div>

          <!-- 模式切换：【有示例跟写】 vs 【默认背写】 -->
          <button
            @click="toggleGuideMode"
            class="kids-tool-btn text-xs md:text-sm !h-8 !px-3"
            :class="guideMode === 'follow' ? '!bg-emerald-600/40 !text-emerald-300 !border-emerald-500/40' : '!bg-amber-600/40 !text-amber-300 !border-amber-500/40'"
            title="点击切换：有示例看词跟写 / 无示例背写默写 (Tab)"
          >
            <svg v-if="guideMode === 'follow'" class="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
            <svg v-else class="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/></svg>
            <span>{{ guideMode === 'follow' ? $t('guide_mode_follow') : $t('guide_mode_dictation') }}</span>
          </button>

          <!-- 内容切换：【核心单词】 vs 【文章例句】 -->
          <button
            v-if="hasSentences"
            @click="toggleContentMode"
            class="hidden md:flex kids-tool-btn text-xs md:text-sm !h-8 !bg-indigo-600/30 !text-indigo-200 !border-indigo-400/30 hover:!bg-indigo-600/60 !px-3"
            :title="contentMode === 'word' ? '切换为整句例句练习' : '切换回核心单词练习'"
          >
            <svg class="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
            <span>{{ contentMode === 'word' ? $t('switch_to_sentence') : $t('switch_to_word') }}</span>
          </button>

          <!-- 自动翻页状态开关 -->
          <button
            @click="toggleAutoAdvance"
            class="kids-tool-btn text-xs md:text-sm !h-8 !px-3"
            :class="autoAdvance ? '!bg-emerald-600/30 !text-emerald-300 !border-emerald-500/40' : '!bg-slate-800 !text-slate-400 !border-slate-700'"
            :title="autoAdvance ? '自动翻页开启中' : '自动翻页已关闭'"
          >
            <svg class="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            <span>{{ autoAdvance ? $t('auto_advance_on') : $t('auto_advance_off') }}</span>
          </button>

          <!-- 喇叭发音 -->
          <button
            @click="playPronunciation(true)"
            class="kids-tool-btn kids-tool-btn-icon !h-8 !w-8"
            title="朗读当前发音"
          >
            <svg class="w-4 h-4" :class="isSpeaking && 'animate-spin'" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"/></svg>
          </button>

          <!-- 全屏开关 -->
          <button
            @click="toggleFullscreen"
            class="kids-tool-btn kids-tool-btn-icon !h-8 !w-8"
            title="全屏模式"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 8V4m0 0h4M4 4l5 5m11-5h-4m4 0v4m0-4l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"/></svg>
          </button>

          <!-- 退出大屏 (ESC) -->
          <button
            @click="exitMode"
            class="kids-tool-btn !h-8 !bg-rose-950/60 hover:!bg-rose-600 !text-rose-200 hover:!text-white !border-rose-800/60 text-xs md:text-sm !px-3"
          >
            <svg class="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
            <span>退出</span>
          </button>
        </div>
      </header>

      <!-- 2. 中间大屏核心学习区 -->
      <main class="flex-1 flex flex-col justify-center items-center px-6 md:px-16 max-w-6xl mx-auto w-full my-auto pb-8 overflow-y-auto">
        
        <!-- ================= A. 核心单词打字模式（默认模式） ================= -->
        <template v-if="contentMode === 'word' && currentWord">
          <!-- 顶部词义、注音与音标展示 -->
          <div class="flex flex-col items-center text-center mb-6 md:mb-10">
            <!-- 日语假名注音 -->
            <div v-if="isJapanese" class="text-2xl md:text-4xl text-rose-400 font-semibold mb-2">
              {{ currentWord.notation || currentWord.phonetic0 }}
            </div>

            <!-- 中文释义 (大字展示，确保清晰易读) -->
            <h1 class="text-3xl md:text-5xl font-bold text-white tracking-wide mb-3 max-w-3xl leading-snug">
              {{ currentWord.trans?.[0]?.cn || currentWord.word }}
            </h1>

            <!-- 英文音标与词性 -->
            <div v-if="!isJapanese" class="flex items-center gap-3 text-base md:text-xl text-slate-400 font-mono">
              <span v-if="currentWord.trans?.[0]?.pos" class="italic text-indigo-400 font-semibold">
                {{ currentWord.trans[0].pos }}
              </span>
              <span v-if="currentWord.phonetic1 || currentWord.phonetic0">
                / {{ currentWord.phonetic1 || currentWord.phonetic0 }} /
              </span>
            </div>
          </div>

          <!-- 单词击键槽 (跟写与背写两种模式) -->
          <div class="flex flex-col items-center gap-6 w-full max-w-2xl">
            <div
              class="relative flex items-center justify-center min-w-[16rem] px-8 pb-3 border-b-4 transition-all duration-200"
              :class="isWordCompleted ? 'border-emerald-400 bg-emerald-500/10 rounded-t-xl' : 'border-indigo-400'"
            >
              <!-- 1. 有示例跟写模式 (Follow): 目标字母以清晰灰色呈现，打对变翠绿 -->
              <template v-if="guideMode === 'follow'">
                <span class="text-4xl md:text-6xl font-bold tracking-widest font-mono">
                  <span class="text-emerald-400">{{ wordInput }}</span>
                  <span v-if="!isWordCompleted" class="inline-block w-1.5 h-9 md:h-12 bg-cyan-400 animate-pulse align-middle mx-0.5"></span>
                  <span class="text-slate-400/80">{{ targetWordText.slice(wordInput.length) }}</span>
                </span>
              </template>

              <!-- 2. 默认背写模式 (Dictation): 目标字母隐藏为整齐下划线；点击提示时亮金浮现！ -->
              <template v-else>
                <span class="text-4xl md:text-6xl font-bold tracking-widest font-mono" :class="isWordCompleted ? 'text-emerald-400' : 'text-white'">
                  {{ wordInput }}
                </span>
                <span v-if="!isWordCompleted" class="inline-block w-1.5 h-9 md:h-12 bg-cyan-400 animate-pulse ml-1 align-middle"></span>

                <!-- 背写未完成状态：点击查看提示时金光浮现答案，否则显示留白下划线 -->
                <template v-if="!isWordCompleted">
                  <span
                    v-if="showHintTemporary"
                    class="text-4xl md:text-6xl font-bold font-mono tracking-widest text-amber-300 bg-amber-500/20 px-3 py-0.5 rounded-xl border border-amber-400/40 ml-2 animate-pulse"
                    title="当前为提示字母"
                  >
                    {{ targetWordText.slice(wordInput.length) }}
                  </span>
                  <span
                    v-else
                    class="text-4xl md:text-6xl font-bold font-mono tracking-widest underline decoration-slate-600 decoration-4 text-transparent ml-2"
                  >
                    {{ targetWordText.slice(wordInput.length) }}
                  </span>
                </template>
              </template>
            </div>

            <!-- 完成反馈区：不立刻跳走！提示拼写成功、再读一次并提供【下一题】大按钮 -->
            <div v-if="isWordCompleted" class="flex flex-col items-center gap-3 animate-fade-in">
              <div class="text-emerald-400 text-lg md:text-xl font-bold flex items-center gap-2">
                <svg class="w-6 h-6 text-emerald-400 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                <span>{{ $t('spelling_correct_praise') }}</span>
              </div>
              <div class="flex items-center gap-3 mt-1">
                <button
                  @click="next"
                  class="kids-tool-btn !h-11 !px-7 !bg-emerald-600 hover:!bg-emerald-500 !text-white text-base font-bold shadow-lg shadow-emerald-600/30"
                >
                  <span>{{ $t('next_word_step') }}</span>
                  <svg class="w-4 h-4 ml-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7"/></svg>
                  <span class="text-xs opacity-80 ml-1.5">(Enter / Space)</span>
                </button>
                <button
                  @click="playPronunciation(true)"
                  class="kids-tool-btn !h-11 !px-4 !bg-slate-800 hover:!bg-indigo-600 !text-white text-sm"
                  title="再听一次发音 (R)"
                >
                  <svg class="w-4 h-4 mr-1.5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"/></svg>
                  <span>{{ $t('replay_voice') }}</span>
                </button>
                <button
                  @click="repeatCurrent"
                  class="kids-tool-btn !h-11 !px-4 !bg-slate-800 hover:!bg-slate-700 !text-slate-300 hover:!text-white text-sm"
                  title="重新拼写本题"
                >
                  <svg class="w-4 h-4 mr-1.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                  <span>{{ $t('repeat_practice') }}</span>
                </button>
              </div>
              <!-- 自动翻页倒计时提示（仅当用户开启了自动翻页时显示） -->
              <div v-if="autoAdvance" class="text-xs text-slate-400 flex items-center gap-1.5 mt-1">
                <svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                <span>将在 {{ countdownSec }} 秒后自动进入下一题...</span>
                <button @click="autoAdvance = false" class="underline text-indigo-400 hover:text-indigo-300 ml-1">取消自动</button>
              </div>
            </div>

            <!-- 提示与状态辅助说明 -->
            <div v-else class="flex items-center gap-4 text-xs md:text-sm text-slate-400">
              <span v-if="guideMode === 'follow'" class="text-emerald-400/90 font-medium">
                【有示例跟写】：照着示例字母敲击键盘
              </span>
              <span v-else class="text-amber-400/90 font-medium">
                【默认背写】：凭记忆默写敲击（卡住点击【答案提示】或按空格看答案）
              </span>
            </div>

            <!-- 附带例句小卡片预览 (点击可直接切换为整句打字) -->
            <div
              v-if="hasSentences && currentSentence && !isWordCompleted"
              @click="toggleContentMode"
              class="mt-3 px-5 py-3 rounded-xl bg-white/5 border border-white/10 hover:border-indigo-400/50 max-w-2xl text-center cursor-pointer transition hover:scale-102"
              title="点击可直接切换为读物例句整句打字"
            >
              <div class="text-xs text-indigo-300 font-semibold mb-1 flex items-center justify-center gap-1.5">
                <svg class="w-3.5 h-3.5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg>
                <span>读物例句（点击切换为整句练习）：</span>
              </div>
              <div class="text-sm md:text-base text-white/90 font-medium">{{ currentSentence.c }}</div>
              <div class="text-xs text-slate-400 mt-0.5">{{ currentSentence.cn }}</div>
            </div>
          </div>
        </template>


        <!-- ================= B. 文章例句整句打字模式（优雅排版，流式对齐） ================= -->
        <template v-else-if="contentMode === 'sentence' && currentSentence">
          <!-- 顶部大卡片：整句中文释义与核心单词小标 -->
          <div class="text-center max-w-4xl mx-auto mb-8">
            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs md:text-sm font-medium mb-3">
              <span class="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
              <span>核心单词：</span>
              <span class="font-bold text-white">{{ currentWord?.word }}</span>
              <span class="text-slate-300">{{ currentWord?.trans?.[0]?.cn ? `(${currentWord.trans[0].cn})` : '' }}</span>
            </div>
            <!-- 中文整句（大字清晰显示，解决单个单词机翻不准的问题） -->
            <h1 class="text-2xl md:text-4xl font-bold text-white tracking-wide leading-relaxed drop-shadow">
              {{ currentSentence.cn }}
            </h1>
          </div>

          <!-- 英文字句流式击键槽（统一 baseline 对齐，行云流水，彻底告别错位混乱） -->
          <div class="flex flex-wrap justify-center items-baseline gap-x-3 md:gap-x-4 gap-y-5 max-w-5xl mx-auto my-4 text-2xl md:text-4xl font-mono leading-relaxed">
            <div
              v-for="(slot, idx) in sentenceSlots"
              :key="idx"
              class="inline-flex items-baseline relative px-2.5 py-1 rounded-xl transition-all cursor-pointer select-none"
              :class="[
                activeWordSlotIndex === idx && !isSentenceCompleted
                  ? 'bg-indigo-600/30 ring-2 ring-indigo-400 shadow-lg shadow-indigo-500/20'
                  : slot.completed
                  ? 'text-emerald-400'
                  : 'text-slate-400/80 hover:bg-white/5'
              ]"
              @click="activeWordSlotIndex = idx"
            >
              <!-- 1. 有示例跟写模式 (Follow): 目标字母完整可读，敲对变高亮翠绿 -->
              <template v-if="guideMode === 'follow'">
                <!-- 已完成单词 -->
                <span v-if="slot.completed" class="text-emerald-400 font-bold">
                  {{ slot.raw }}
                </span>
                <!-- 正在输入的当前单词 -->
                <span v-else-if="activeWordSlotIndex === idx" class="font-bold">
                  <span class="text-emerald-400">{{ slot.input }}</span>
                  <span class="inline-block w-1 h-6 md:h-8 bg-cyan-400 animate-pulse align-middle mx-0.5"></span>
                  <span class="text-slate-400/70">{{ slot.clean.slice(slot.input.length) }}</span>
                  <span v-if="slot.punct" class="text-slate-500">{{ slot.punct }}</span>
                </span>
                <!-- 待输入后续单词 -->
                <span v-else class="text-slate-400/70 font-medium">
                  {{ slot.raw }}
                </span>
              </template>

              <!-- 2. 默认背写模式 (Dictation): 纯靠记忆默写；点击提示时亮金浮现！ -->
              <template v-else>
                <!-- 已完成单词 -->
                <span v-if="slot.completed" class="text-emerald-400 font-bold">
                  {{ slot.raw }}
                </span>
                <!-- 正在输入的当前单词 -->
                <span v-else-if="activeWordSlotIndex === idx" class="font-bold">
                  <span class="text-white">{{ slot.input }}</span>
                  <span class="inline-block w-1 h-6 md:h-8 bg-cyan-400 animate-pulse align-middle mx-0.5"></span>
                  <!-- 提示开启时显示高亮黄色答案字母 -->
                  <span
                    v-if="showHintTemporary"
                    class="text-amber-300 bg-amber-500/20 px-1.5 py-0.5 rounded border border-amber-400/40 animate-pulse"
                  >
                    {{ slot.clean.slice(slot.input.length) }}
                  </span>
                  <span
                    v-else
                    class="underline decoration-slate-600 decoration-3 text-transparent tracking-widest"
                  >
                    {{ slot.clean.slice(slot.input.length) }}
                  </span>
                  <span v-if="slot.punct" class="text-slate-500">{{ slot.punct }}</span>
                </span>
                <!-- 待输入后续单词 -->
                <span v-else class="tracking-widest">
                  <span
                    v-if="showHintTemporary"
                    class="text-amber-300/80"
                  >
                    {{ slot.clean }}
                  </span>
                  <span
                    v-else
                    class="underline decoration-slate-600 decoration-3 text-transparent"
                  >
                    {{ slot.clean }}
                  </span>
                  <span v-if="slot.punct" class="text-slate-500">{{ slot.punct }}</span>
                </span>
              </template>
            </div>
          </div>

          <!-- 句子完成后的控制区：同样不立刻跳走！提供整句朗读、重练与大号【下一题】按钮 -->
          <div v-if="isSentenceCompleted" class="flex flex-col items-center gap-3 mt-8 animate-fade-in">
            <div class="text-emerald-400 text-lg md:text-xl font-bold flex items-center gap-2">
              <svg class="w-6 h-6 text-emerald-400 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              <span>{{ $t('spelling_correct_praise') }}</span>
            </div>
            <div class="flex items-center gap-3 mt-1">
              <button
                @click="next"
                class="kids-tool-btn !h-11 !px-7 !bg-emerald-600 hover:!bg-emerald-500 !text-white text-base font-bold shadow-lg shadow-emerald-600/30"
              >
                <span>{{ $t('next_word_step') }}</span>
                <svg class="w-4 h-4 ml-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7"/></svg>
                <span class="text-xs opacity-80 ml-1.5">(Enter / Space)</span>
              </button>
              <button
                @click="playPronunciation(true)"
                class="kids-tool-btn !h-11 !px-4 !bg-slate-800 hover:!bg-indigo-600 !text-white text-sm"
                title="再读整句 (R)"
              >
                <svg class="w-4 h-4 mr-1.5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"/></svg>
                <span>{{ $t('replay_voice') }}</span>
              </button>
              <button
                @click="repeatCurrent"
                class="kids-tool-btn !h-11 !px-4 !bg-slate-800 hover:!bg-slate-700 !text-slate-300 hover:!text-white text-sm"
                title="重新练习本句"
              >
                <svg class="w-4 h-4 mr-1.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                <span>{{ $t('repeat_practice') }}</span>
              </button>
            </div>
            <!-- 自动翻页倒计时提示 -->
            <div v-if="autoAdvance" class="text-xs text-slate-400 flex items-center gap-1.5 mt-1">
              <svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              <span>将在 {{ countdownSec }} 秒后自动进入下一题...</span>
              <button @click="autoAdvance = false" class="underline text-indigo-400 hover:text-indigo-300 ml-1">取消自动</button>
            </div>
          </div>

          <!-- 句子未完成状态辅助说明 -->
          <div v-else class="text-xs md:text-sm text-slate-400 mt-6 text-center">
            <span v-if="guideMode === 'follow'" class="text-emerald-400/90 font-medium inline-flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              <span>照着例句字母敲击键盘，打完一个词按空格推进</span>
            </span>
            <span v-else class="text-amber-400/90 font-medium inline-flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
              <span>凭记忆默写句子，按空格推进下一个词（点击【答案提示】或按空格看答案）</span>
            </span>
          </div>
        </template>

      </main>

      <!-- 3. 底部悬浮胶囊工具栏 (分组化、高质感、矢量 SVG 图标) -->
      <footer class="pb-6 flex justify-center items-center shrink-0">
        <div class="flex items-center gap-3 px-6 py-2.5 rounded-full bg-slate-900/95 backdrop-blur-xl border border-white/15 shadow-2xl">
          
          <!-- 分组 1：翻题导航 -->
          <div class="flex items-center gap-1.5">
            <button
              @click="prev"
              class="kids-tool-btn kids-tool-btn-icon"
              title="上一个 (←)"
            >
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15 19l-7-7 7-7"/></svg>
            </button>
            <button
              @click="next"
              class="kids-tool-btn kids-tool-btn-icon"
              title="下一个 (→)"
            >
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7"/></svg>
            </button>
          </div>

          <div class="w-px h-6 bg-white/15"></div>

          <!-- 分组 2：模式切换与智能提示 -->
          <div class="flex items-center gap-2">
            <button
              @click="toggleGuideMode"
              class="kids-tool-btn !bg-indigo-600 hover:!bg-indigo-500 !text-white !border-indigo-400/50 shadow-md shadow-indigo-600/30 !px-4"
              :title="`当前为：${guideMode === 'follow' ? $t('guide_mode_follow') : $t('guide_mode_dictation')}，点击切换 (Tab)`"
            >
              <svg v-if="guideMode === 'follow'" class="w-4 h-4 mr-1.5 text-indigo-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
              <svg v-else class="w-4 h-4 mr-1.5 text-amber-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/></svg>
              <span class="text-xs md:text-sm font-semibold">
                {{ guideMode === 'follow' ? $t('guide_mode_follow') : $t('guide_mode_dictation') }}
              </span>
            </button>

            <!-- 模式自适应提示按钮 -->
            <button
              @click="handleHintAction"
              class="kids-tool-btn"
              :class="[
                guideMode === 'dictation' && showHintTemporary
                  ? '!bg-amber-500 !text-black !border-amber-400 font-bold'
                  : '!bg-amber-500/20 hover:!bg-amber-500/40 !text-amber-300 !border-amber-500/40'
              ]"
              :title="guideMode === 'follow' ? '慢速清晰发音 (0.75x)' : '偷看提示字母 (空格)'"
            >
              <template v-if="guideMode === 'follow'">
                <svg class="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                <span class="text-xs md:text-sm">{{ $t('slow_pronunciation') }}</span>
              </template>
              <template v-else>
                <svg v-if="!showHintTemporary" class="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                <svg v-else class="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"/></svg>
                <span class="text-xs md:text-sm">{{ showHintTemporary ? $t('hint_hide_answer') : $t('hint_show_answer') }}</span>
              </template>
            </button>
          </div>

          <div class="w-px h-6 bg-white/15"></div>

          <!-- 分组 3：音频与练习操作 -->
          <div class="flex items-center gap-1.5">
            <!-- 发音 -->
            <button
              @click="playPronunciation(true)"
              class="kids-tool-btn kids-tool-btn-icon"
              title="发音朗读 (F1)"
            >
              <svg class="w-4 h-4" :class="isSpeaking && 'animate-spin'" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"/></svg>
            </button>

            <!-- 效果音开关 -->
            <button
              @click="toggleEffectSound"
              class="kids-tool-btn kids-tool-btn-icon"
              :class="!settingStore.effectSound && 'opacity-60'"
              :title="settingStore.effectSound ? '效果音：已开启' : '效果音：已关闭'"
            >
              <svg v-if="settingStore.effectSound" class="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>
              <svg v-else class="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15zM17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"/></svg>
            </button>

            <!-- 收藏 -->
            <button
              @click="toggleCollect"
              class="kids-tool-btn kids-tool-btn-icon"
              :class="isCollected && 'active-star'"
              title="加入生词本"
            >
              <svg class="w-4 h-4" :fill="isCollected ? '#fbbf24' : 'none'" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"/></svg>
            </button>

            <!-- 重练 -->
            <button
              @click="repeatCurrent"
              class="kids-tool-btn kids-tool-btn-icon"
              title="重练本题"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
            </button>

            <!-- 自动翻页开关 -->
            <button
              @click="toggleAutoAdvance"
              class="kids-tool-btn !px-3"
              :class="autoAdvance ? '!bg-emerald-600/30 !text-emerald-300 !border-emerald-500/40' : '!bg-slate-800 !text-slate-400 !border-slate-700'"
              :title="autoAdvance ? '自动翻页开启中，点击切换为手动翻页' : '自动翻页关闭中，点击开启'"
            >
              <svg class="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              <span class="text-xs">{{ autoAdvance ? $t('auto_advance_on') : $t('auto_advance_off') }}</span>
            </button>
          </div>

        </div>
      </footer>

    </div>
  </Teleport>
</template>

<style scoped>
/* 彻底覆盖全局 button 样式，确保高对比度深色模式，绝不变成白色方块或浅灰隐形文字 */
.kids-tool-btn {
  background-color: #1e293b !important;
  color: #ffffff !important;
  border: 1px solid rgba(255, 255, 255, 0.16) !important;
  border-radius: 9999px !important;
  height: 42px !important;
  min-width: 42px !important;
  padding: 0 12px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  font-size: 0.875rem !important;
  font-weight: 600 !important;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.35) !important;
  cursor: pointer !important;
  user-select: none !important;
  outline: none !important;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1) !important;
}

.kids-tool-btn:hover {
  background-color: #4338ca !important;
  color: #ffffff !important;
  border-color: rgba(165, 180, 252, 0.6) !important;
  transform: translateY(-1px) scale(1.05) !important;
  box-shadow: 0 6px 14px rgba(67, 56, 202, 0.35) !important;
}

.kids-tool-btn:active {
  transform: translateY(0) scale(0.96) !important;
}

.kids-tool-btn-icon {
  width: 42px !important;
  min-width: 42px !important;
  padding: 0 !important;
}

.kids-tool-btn.active-star {
  color: #fbbf24 !important;
  border-color: rgba(251, 191, 36, 0.5) !important;
}

.kids-tool-btn.active-auto {
  background-color: #059669 !important;
  color: #ffffff !important;
  border-color: rgba(52, 211, 153, 0.5) !important;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-fade-in {
  animation: fadeIn 0.25s ease-out forwards;
}

* {
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
</style>
