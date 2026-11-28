<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import copy from 'copy-to-clipboard'
import QRCode from 'qrcode'
import dayjs from 'dayjs'
import isoWeek from 'dayjs/plugin/isoWeek'
import isBetween from 'dayjs/plugin/isBetween'
import { useBaseStore } from '@/core/stores/base'
import { usePracticeStore } from '@/core/stores/practice'
import { useSystemSettings } from '@/core/composables/useSystemSettings'
import { useUserStore } from '@/core/stores/user'
import { BaseButton, Dialog, Toast } from '@/base'
import { msToHourMinute, total } from '@/core/utils'
import { trackAnalyticsEvent } from '@/core/utils/analytics'

dayjs.extend(isoWeek)
dayjs.extend(isBetween)

export interface CustomPunchStats {
  todayWords?: number
  spendMs?: number
  wpm?: number
  accuracy?: number
  dictName?: string
  streak?: number
}

const props = defineProps<{
  customStats?: CustomPunchStats
  highlightedDates?: string[]
}>()

const model = defineModel<boolean>({ default: false })

const store = useBaseStore()
const statStore = usePracticeStore()
const { settings: systemSettings } = useSystemSettings()
const userStore = useUserStore()
const siteName = computed(() => {
  const name = systemSettings.value.site_name
  if (!name || name === '启灵英语' || name === '小半外语') return '记词猫'
  return name
})

// 3 种高颜值视觉主题
type ThemeType = 'dark' | 'light' | 'gold'
const currentTheme = ref<ThemeType>('dark')

// 20 条经典中英双语励志日签
const QUOTES = [
  { en: "Continuous effort, not strength or intelligence, is the key to unlocking our potential.", zh: "持续不断的努力，而非力量或智慧，才是释放潜能的钥匙。" },
  { en: "Small daily improvements over time lead to stunning results.", zh: "每日微小的进步，假以时日必将汇聚成惊人的质变。" },
  { en: "The expert in anything was once a beginner.", zh: "任何领域的专家，最初都曾是懵懂的初学者。" },
  { en: "Consistency is the DNA of mastery.", zh: "持之以恒，是通往极致造诣的基因。" },
  { en: "Action is the foundational key to all success.", zh: "行动，是一切成功的根本基石。" },
  { en: "The roots of education are bitter, but the fruit is sweet.", zh: "学问之根虽苦，其结出的果实却无比甘甜。" },
  { en: "Do something today that your future self will thank you for.", zh: "今天做点什么，让未来的自己心怀感激。" },
  { en: "Success is the sum of small efforts, repeated day in and day out.", zh: "成功就是日复一日不断重复的微小努力的汇聚。" },
  { en: "It always seems impossible until it is done.", zh: "在事情未完成之前，一切看似皆无可能。" },
  { en: "Every word you master is a new window into the world.", zh: "你掌握的每一个单词，都是通向广阔世界的新窗口。" },
  { en: "Discipline is choosing between what you want now and what you want most.", zh: "自律是在眼前所愿与心中挚爱之间的坚定抉择。" },
  { en: "Believe you can and you're halfway there.", zh: "坚信自己能做到，你便已走完了一半的征程。" },
  { en: "Words are the voice of the heart, the bridge of the mind.", zh: "词汇是心灵的声韵，更是思想交汇的桥梁。" },
  { en: "Great things are done by a series of small things brought together.", zh: "伟大的事业，是由一系列微小的事物汇聚而成。" },
  { en: "Focus on the step in front of you, not the whole staircase.", zh: "专注于脚下的这一步，而不是整段漫长的阶梯。" },
  { en: "Language is the roadmap of a culture.", zh: "语言，是一座文化最清晰的精神地图。" },
  { en: "Patience and persistence have a magical effect before which difficulties disappear.", zh: "耐心与坚持拥有神奇的力量，一切困难都将迎刃而解。" },
  { en: "Your only limit is your mind.", zh: "唯一能限制你的，只有你自己的思想。" },
  { en: "Learning is a treasure that will follow its owner everywhere.", zh: "知识是随身携带的无价宝藏，一生伴你同行。" },
  { en: "Wake up with determination, go to bed with satisfaction.", zh: "带着坚毅醒来，伴着充实入眠。" },
]

const quoteIndex = ref(Math.floor(Math.random() * QUOTES.length))
const currentQuote = computed(() => QUOTES[quoteIndex.value])

function nextQuote() {
  quoteIndex.value = (quoteIndex.value + 1) % QUOTES.length
}

// 二维码图片 Base64
const qrCodeUrl = ref('')
async function generateQrCode() {
  try {
    const siteUrl = typeof window !== 'undefined' ? (window.location.origin || 'https://tt.jingxialai.com') : 'https://tt.jingxialai.com'
    qrCodeUrl.value = await QRCode.toDataURL(siteUrl, {
      width: 120,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    })
  } catch (err) {
    console.error('QR code generation error:', err)
  }
}

// 统计计算
const allWordStatistics = computed(() => store.word?.bookList?.flatMap(book => book.statistics ?? []) ?? [])

const uniqueStudyDates = computed(() => {
  const set = new Set<string>(props.highlightedDates || [])
  for (const s of allWordStatistics.value) {
    if (s?.startDate) {
      set.add(dayjs(s.startDate).format('YYYY-MM-DD'))
    }
  }
  // 打开打卡海报时确保今日已打卡
  set.add(dayjs().format('YYYY-MM-DD'))
  return [...set]
})

// 连续打卡天数 (Streak) 计算
const streakDays = computed(() => {
  if (props.customStats?.streak !== undefined) {
    return props.customStats.streak
  }
  const datesSet = new Set(uniqueStudyDates.value)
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
    streak = 1 // 首次打开默认计第 1 天
  }
  return Math.max(1, streak)
})

// 今日学习单词数
const displayWordsCount = computed(() => {
  if (props.customStats?.todayWords !== undefined) {
    return props.customStats.todayWords
  }
  const todayStr = dayjs().format('YYYY-MM-DD')
  const todayStats = allWordStatistics.value.filter(s => dayjs(s.startDate).format('YYYY-MM-DD') === todayStr)
  const totalPersisted = todayStats.reduce((sum, item) => sum + (item.new || 0) + (item.review || 0), 0)
  const liveCount = (statStore.newWordNumber || 0) + (statStore.reviewWordNumber || 0)
  return Math.max(totalPersisted, liveCount, 10)
})

// 今日学习专注时间
const displaySpendText = computed(() => {
  if (props.customStats?.spendMs !== undefined) {
    return msToHourMinute(props.customStats.spendMs, true)
  }
  const todayStr = dayjs().format('YYYY-MM-DD')
  const todayStats = allWordStatistics.value.filter(s => dayjs(s.startDate).format('YYYY-MM-DD') === todayStr)
  const todayMs = total(todayStats, 'spend') + (statStore.spend || 0)
  if (!todayMs) return '5分钟'
  return msToHourMinute(todayMs, true)
})

// 打字手速 WPM
const displayWpm = computed(() => {
  if (props.customStats?.wpm !== undefined) return props.customStats.wpm
  const spendMs = props.customStats?.spendMs ?? statStore.spend
  const totalWords = props.customStats?.todayWords ?? statStore.total
  if (spendMs > 3000 && totalWords > 0) {
    const minutes = spendMs / 60000
    return Math.min(160, Math.max(20, Math.round(totalWords / minutes)))
  }
  return 45
})

// 正确率
const displayAccuracy = computed(() => {
  if (props.customStats?.accuracy !== undefined) return props.customStats.accuracy
  if (statStore.total > 0) {
    return Math.round(((statStore.total - statStore.wrong) / statStore.total) * 100)
  }
  return 96
})

// 当前词库名称
const currentDictName = computed(() => {
  return props.customStats?.dictName || store.sdict?.name || '大学英语四级官方核心大纲词汇'
})

// 用户展示名称（优先登录用户昵称/用户名，未登录降级为自律坚持者，坚决避免出现'学友'或固定文件夹名）
const username = computed(() => {
  if (userStore.userInfo?.nickname) return userStore.userInfo.nickname
  if (userStore.userInfo?.username) return userStore.userInfo.username
  if ((store as any)?.user?.nickname) return (store as any)?.user?.nickname
  if ((store as any)?.user?.username) return (store as any)?.user?.username
  return '自律坚持者'
})

// 本周 7 天打卡足迹 (周一至周日)
const weekTrack = computed(() => {
  const startOfWeek = dayjs().startOf('isoWeek')
  const datesSet = new Set(uniqueStudyDates.value)

  const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
  return days.map((label, idx) => {
    const dayObj = startOfWeek.add(idx, 'day')
    const targetDate = dayObj.format('YYYY-MM-DD')
    const isDone = datesSet.has(targetDate)
    const isCurrent = targetDate === dayjs().format('YYYY-MM-DD')
    return {
      label,
      dayNum: dayObj.format('D'),
      date: targetDate,
      done: isDone,
      isCurrent,
    }
  })
})

const weekDoneCount = computed(() => weekTrack.value.filter(d => d.done).length)

const posterRef = ref<HTMLDivElement | null>(null)
const generating = ref(false)

// 保存图片
async function handleDownloadPoster() {
  if (!posterRef.value) return
  generating.value = true
  try {
    await nextTick()
    const { toPng } = await import('html-to-image')
    const dataUrl = await toPng(posterRef.value, {
      pixelRatio: 2.5,
      cacheBust: true,
      quality: 0.98,
    })
    const dateStr = dayjs().format('YYYYMMDD')
    const fileName = `${siteName.value}_打卡_${dateStr}.png`
    
    // 浏览器原生下载兼容
    const link = document.createElement('a')
    link.download = fileName
    link.href = dataUrl
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    Toast.success('打卡海报已生成并下载！')

    // 记录打卡运营事件
    trackAnalyticsEvent({
      event_type: 'punch_card',
      dict_id: currentDictName.value,
      words_count: displayWordsCount.value,
      duration_sec: Math.max(1, Math.round(stats.value.spendMs / 1000)),
      meta: `streak_${streakDays.value}`,
    })
  } catch (err) {
    console.error('Download poster error:', err)
    Toast.error('海报生成失败，请重试')
  } finally {
    generating.value = false
  }
}

// 复制打卡文案
function handleCopyText() {
  const brand = siteName.value || '记词猫'
  const text = `🔥【${brand}】已连续打卡 ${streakDays.value} 天！今日完成 ${displayWordsCount.value} 个核心词，专注 ${displaySpendText.value}，打字速度 ${displayWpm.value} WPM，准确率 ${displayAccuracy.value}%！每一次敲击，都是通向熟练的坚实印记。\n\n每日打卡自律同行 👉 https://tt.jingxialai.com`
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      Toast.success('打卡文案已复制到剪贴板！')
    }).catch(() => {
      copy(text)
      Toast.success('打卡文案已复制到剪贴板！')
    })
  } else {
    copy(text)
    Toast.success('打卡文案已复制到剪贴板！')
  }

  // 记录打卡运营事件
  trackAnalyticsEvent({
    event_type: 'punch_card',
    dict_id: currentDictName.value,
    words_count: displayWordsCount.value,
    duration_sec: Math.max(1, Math.round(stats.value.spendMs / 1000)),
    meta: `streak_${streakDays.value}`,
  })
}

watch(model, (isOpen) => {
  if (isOpen) {
    generateQrCode()
  }
})

onMounted(() => {
  generateQrCode()
})
</script>

<template>
  <Dialog
    v-model="model"
    :close-on-click-bg="true"
    :header="false"
    :keyboard="true"
    :show-close="false"
  >
    <div class="punch-modal-wrapper max-w-[480px] mx-auto p-4 md:p-6 bg-[var(--bg-card-primary)] rounded-3xl flex flex-col items-center">
      <!-- 顶部控制栏：主题切换与日签刷新 -->
      <div class="w-full flex items-center justify-between gap-2 mb-4 pb-3 border-0 border-b border-solid border-slate-200 dark:border-slate-800">
        <div class="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl">
          <button
            type="button"
            class="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border-none transition"
            :class="currentTheme === 'dark' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 bg-transparent'"
            @click="currentTheme = 'dark'"
          >
            🌙 暗夜黑
          </button>
          <button
            type="button"
            class="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border-none transition"
            :class="currentTheme === 'light' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 dark:text-slate-400 bg-transparent'"
            @click="currentTheme = 'light'"
          >
            🌅 晨曦白
          </button>
          <button
            type="button"
            class="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border-none transition"
            :class="currentTheme === 'gold' ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 bg-transparent'"
            @click="currentTheme = 'gold'"
          >
            👑 荣耀金
          </button>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            class="px-2.5 py-1 rounded-lg text-xs font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 bg-transparent border border-solid border-slate-200 dark:border-slate-700 cursor-pointer transition flex items-center gap-1"
            @click="nextQuote"
            title="更换励志日签"
          >
            <span>🎲</span>
            <span>换日签</span>
          </button>
          <button
            type="button"
            class="w-7 h-7 rounded-full center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 border-none cursor-pointer transition"
            @click="model = false"
            title="关闭"
          >
            ✕
          </button>
        </div>
      </div>

      <!-- 打卡海报主体 (将被 html-to-image 截图) -->
      <div
        ref="posterRef"
        class="poster-card w-full rounded-2xl p-6 relative overflow-hidden transition-all shadow-xl select-none"
        :class="`theme-${currentTheme}`"
      >
        <!-- 3D 拟真光晕背景 -->
        <div class="poster-glow" aria-hidden="true"></div>

        <!-- 头部品牌与日期 -->
        <div class="relative z-1 flex items-start justify-between mb-4">
          <div>
            <div class="brand-title flex items-center gap-2 text-base font-extrabold tracking-tight">
              <span class="brand-badge text-xs px-2.5 py-1 rounded-lg font-bold">{{ siteName }}</span>
            </div>
            <div class="text-[11px] opacity-75 mt-0.5 font-mono">
              {{ dayjs().format('YYYY年MM月DD日') }} · {{ ['周日','周一','周二','周三','周四','周五','周六'][dayjs().day()] }}
            </div>
          </div>
          <div class="streak-badge flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold shadow-sm">
            <span>🔥</span>
            <span>DAY {{ streakDays }}</span>
          </div>
        </div>

        <!-- 核心连胜勋章与数字 -->
        <div class="relative z-1 my-3 text-center hero-section">
          <div class="text-xs uppercase tracking-widest opacity-80 font-bold mb-1">
            STREAK ACHIEVEMENT · 连续打卡
          </div>
          <div class="flex items-center justify-center gap-2">
            <span class="hero-streak-num font-mono font-black text-6xl leading-none">
              {{ streakDays }}
            </span>
            <span class="text-xl font-bold opacity-80 self-end mb-1">天</span>
          </div>
          <div class="text-xs opacity-80 mt-1 font-medium">
            日拱一卒，功不唐捐 · 见证每一次坚持与进步
          </div>
        </div>

        <!-- 4 维学习数据网格 -->
        <div class="relative z-1 grid grid-cols-2 gap-2.5 my-4">
          <div class="stat-cell p-2.5 rounded-xl border border-solid">
            <div class="stat-label text-[11px] opacity-75 flex items-center gap-1">
              <span>📝</span>
              <span>今日背词</span>
            </div>
            <div class="stat-val text-xl font-mono font-black mt-0.5">
              {{ displayWordsCount }} <span class="text-xs font-normal opacity-75">词</span>
            </div>
          </div>

          <div class="stat-cell p-2.5 rounded-xl border border-solid">
            <div class="stat-label text-[11px] opacity-75 flex items-center gap-1">
              <span>⏱️</span>
              <span>专注时长</span>
            </div>
            <div class="stat-val text-xl font-mono font-black mt-0.5">
              {{ displaySpendText }}
            </div>
          </div>

          <div class="stat-cell p-2.5 rounded-xl border border-solid">
            <div class="stat-label text-[11px] opacity-75 flex items-center gap-1">
              <span>⚡</span>
              <span>打字手速</span>
            </div>
            <div class="stat-val text-xl font-mono font-black mt-0.5">
              {{ displayWpm }} <span class="text-xs font-normal opacity-75">WPM</span>
            </div>
          </div>

          <div class="stat-cell p-2.5 rounded-xl border border-solid">
            <div class="stat-label text-[11px] opacity-75 flex items-center gap-1">
              <span>🎯</span>
              <span>准确率</span>
            </div>
            <div class="stat-val text-xl font-mono font-black mt-0.5">
              {{ displayAccuracy }}%
            </div>
          </div>
        </div>

        <!-- 当前词库标签 -->
        <div class="relative z-1 flex items-center gap-2 px-3 py-1.5 rounded-xl dict-bar text-xs my-3 border border-solid">
          <span class="opacity-70 shrink-0">📖 当前攻克：</span>
          <span class="font-bold truncate">{{ currentDictName }}</span>
        </div>

        <!-- 本周打卡足迹 -->
        <div class="relative z-1 my-3 week-track-box p-3.5 rounded-xl border border-solid">
          <div class="text-xs font-bold mb-2.5 flex items-center justify-between">
            <span class="flex items-center gap-1.5 tracking-wide">
              <span>📅</span>
              <span>本周打卡足迹</span>
            </span>
            <span class="text-[11px] font-medium opacity-85">
              已打卡 <span class="font-bold text-emerald-400">{{ weekDoneCount }}</span>/7 天
            </span>
          </div>
          <div class="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
            <div
              v-for="day in weekTrack"
              :key="day.date"
              class="flex flex-col items-center gap-1.5"
            >
              <div
                class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl center text-xs font-mono font-bold transition-all relative border border-solid"
                :class="[
                  day.done
                    ? 'day-done shadow-md font-black'
                    : 'day-empty',
                  day.isCurrent && !day.done ? 'day-current ring-2 ring-amber-400 ring-offset-1' : '',
                  day.isCurrent && day.done ? 'ring-2 ring-emerald-300 ring-offset-1' : ''
                ]"
              >
                <!-- 打卡完成：高对比度纯白对勾 SVG -->
                <svg
                  v-if="day.done"
                  class="w-4 h-4 text-white drop-shadow-xs"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="3"
                  viewBox="0 0 24 24"
                >
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <!-- 今日待打卡状态 -->
                <span v-else-if="day.isCurrent" class="text-[10px] text-amber-400 font-extrabold">
                  今日
                </span>
                <!-- 未打卡：清晰的日期数字 -->
                <span v-else class="text-[11px] opacity-40 font-mono">
                  {{ day.dayNum }}
                </span>
              </div>
              <span
                class="text-[10.5px] font-semibold"
                :class="day.isCurrent ? 'text-amber-400 font-bold' : 'opacity-80'"
              >
                {{ day.label }}
              </span>
            </div>
          </div>
        </div>

        <!-- 每日励志日签金句 -->
        <div class="relative z-1 quote-box p-3 rounded-xl border border-solid my-3">
          <div class="text-[11px] font-serif italic leading-snug">
            “{{ currentQuote.en }}”
          </div>
          <div class="text-[10px] opacity-80 mt-1 font-sans">
            {{ currentQuote.zh }}
          </div>
        </div>

        <!-- 底部版权与专属二维码 -->
        <div class="relative z-1 pt-3 border-0 border-t border-solid footer-border flex items-center justify-between mt-2">
          <div class="flex items-center gap-2">
            <div class="avatar-shield w-8 h-8 rounded-full center font-bold text-xs shadow-sm">
              {{ username.slice(0, 1).toUpperCase() }}
            </div>
            <div>
              <div class="text-xs font-bold">{{ username }}</div>
              <div class="text-[10px] opacity-60">坚持背词 · 每日打卡</div>
            </div>
          </div>

          <div class="flex items-center gap-2" v-if="qrCodeUrl">
            <div class="text-right">
              <div class="text-[10px] font-bold">微信扫码</div>
              <div class="text-[9px] opacity-60">打卡抗遗忘</div>
            </div>
            <img :src="qrCodeUrl" class="w-10 h-10 rounded-md bg-white p-0.5 shadow-sm" alt="二维码" />
          </div>
        </div>
      </div>

      <!-- 底部操作按钮 -->
      <div class="w-full flex items-center gap-3 mt-4">
        <BaseButton
          type="primary"
          class="flex-1 font-bold shadow-md hover:scale-[1.02] transition"
          :loading="generating"
          @click="handleDownloadPoster"
        >
          <span>📥 保存打卡图片</span>
        </BaseButton>

        <BaseButton
          type="info"
          class="flex-1 font-medium hover:border-indigo-500 transition"
          @click="handleCopyText"
        >
          <span>📋 复制打卡文案</span>
        </BaseButton>
      </div>
    </div>
  </Dialog>
</template>

<style scoped lang="scss">
/* 主题 1：极光暗夜黑 (Midnight Dark) */
.theme-dark {
  background: linear-gradient(150deg, #090d16 0%, #0f172a 45%, #1e1b4b 100%);
  color: #f8fafc;
  border: 1px solid rgba(255, 255, 255, 0.12);

  .poster-glow {
    position: absolute;
    top: -40px;
    right: -40px;
    width: 220px;
    height: 220px;
    background: radial-gradient(circle, rgba(99, 102, 241, 0.25) 0%, transparent 70%);
    pointer-events: none;
  }

  .brand-badge {
    background: linear-gradient(135deg, #4f46e5, #7c3aed);
    color: #ffffff;
  }

  .streak-badge {
    background: rgba(245, 158, 11, 0.18);
    border: 1px solid rgba(245, 158, 11, 0.4);
    color: #fbbf24;
  }

  .hero-streak-num {
    background: linear-gradient(180deg, #ffffff 0%, #fbbf24 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  .stat-cell {
    background: rgba(30, 41, 59, 0.55);
    border-color: rgba(255, 255, 255, 0.08);
  }

  .dict-bar {
    background: rgba(30, 41, 59, 0.4);
    border-color: rgba(255, 255, 255, 0.08);
  }

  .week-track-box {
    background: rgba(15, 23, 42, 0.75);
    border-color: rgba(255, 255, 255, 0.16);

    .day-done {
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      border-color: #34d399;
      color: #ffffff;
      box-shadow: 0 4px 12px rgba(16, 185, 129, 0.4);
    }
    .day-empty {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.16);
      color: #94a3b8;
    }
    .day-current {
      background: rgba(245, 158, 11, 0.15);
      border-color: #f59e0b;
    }
  }

  .quote-box {
    background: rgba(30, 41, 59, 0.45);
    border-color: rgba(99, 102, 241, 0.25);
    color: #e2e8f0;
  }

  .footer-border {
    border-color: rgba(255, 255, 255, 0.1);
  }

  .avatar-shield {
    background: linear-gradient(135deg, #6366f1, #a855f7);
    color: #ffffff;
  }
}

/* 主题 2：晨曦翡翠白 (Morning Dawn) */
.theme-light {
  background: linear-gradient(150deg, #ffffff 0%, #f0fdf4 45%, #f8fafc 100%);
  color: #0f172a;
  border: 1px solid rgba(16, 185, 129, 0.2);

  .poster-glow {
    position: absolute;
    top: -40px;
    right: -40px;
    width: 220px;
    height: 220px;
    background: radial-gradient(circle, rgba(16, 185, 129, 0.18) 0%, transparent 70%);
    pointer-events: none;
  }

  .brand-badge {
    background: #059669;
    color: #ffffff;
  }

  .streak-badge {
    background: rgba(245, 158, 11, 0.15);
    border: 1px solid rgba(245, 158, 11, 0.35);
    color: #b45309;
  }

  .hero-streak-num {
    background: linear-gradient(180deg, #0f172a 0%, #059669 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  .stat-cell {
    background: #ffffff;
    border-color: rgba(226, 232, 240, 0.9);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .dict-bar {
    background: rgba(241, 245, 249, 0.7);
    border-color: rgba(226, 232, 240, 0.9);
  }

  .week-track-box {
    background: #ffffff;
    border-color: rgba(226, 232, 240, 0.9);

    .day-done {
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      border-color: #059669;
      color: #ffffff;
      box-shadow: 0 4px 12px rgba(16, 185, 129, 0.35);
    }
    .day-empty {
      background: #f1f5f9;
      border-color: #cbd5e1;
      color: #64748b;
    }
    .day-current {
      background: #fffbeb;
      border-color: #f59e0b;
    }
  }

  .quote-box {
    background: rgba(240, 253, 244, 0.7);
    border-color: rgba(16, 185, 129, 0.25);
    color: #1e293b;
  }

  .footer-border {
    border-color: rgba(226, 232, 240, 0.8);
  }

  .avatar-shield {
    background: linear-gradient(135deg, #059669, #10b981);
    color: #ffffff;
  }
}

/* 主题 3：荣耀琥珀金 (Sunset Gold) */
.theme-gold {
  background: linear-gradient(150deg, #1c1917 0%, #292524 45%, #451a03 100%);
  color: #fef3c7;
  border: 1px solid rgba(245, 158, 11, 0.3);

  .poster-glow {
    position: absolute;
    top: -40px;
    right: -40px;
    width: 220px;
    height: 220px;
    background: radial-gradient(circle, rgba(245, 158, 11, 0.25) 0%, transparent 70%);
    pointer-events: none;
  }

  .brand-badge {
    background: linear-gradient(135deg, #d97706, #b45309);
    color: #ffffff;
  }

  .streak-badge {
    background: rgba(245, 158, 11, 0.25);
    border: 1px solid rgba(245, 158, 11, 0.5);
    color: #fef3c7;
  }

  .hero-streak-num {
    background: linear-gradient(180deg, #ffffff 0%, #f59e0b 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  .stat-cell {
    background: rgba(41, 37, 36, 0.65);
    border-color: rgba(245, 158, 11, 0.2);
  }

  .dict-bar {
    background: rgba(41, 37, 36, 0.5);
    border-color: rgba(245, 158, 11, 0.2);
  }

  .week-track-box {
    background: rgba(28, 25, 23, 0.8);
    border-color: rgba(245, 158, 11, 0.3);

    .day-done {
      background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
      border-color: #fbbf24;
      color: #ffffff;
      box-shadow: 0 4px 12px rgba(245, 158, 11, 0.4);
    }
    .day-empty {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.16);
      color: #a8a29e;
    }
    .day-current {
      background: rgba(245, 158, 11, 0.2);
      border-color: #fbbf24;
    }
  }

  .quote-box {
    background: rgba(69, 26, 3, 0.45);
    border-color: rgba(245, 158, 11, 0.35);
    color: #fde68a;
  }

  .footer-border {
    border-color: rgba(245, 158, 11, 0.2);
  }

  .avatar-shield {
    background: linear-gradient(135deg, #d97706, #f59e0b);
    color: #ffffff;
  }
}
</style>
