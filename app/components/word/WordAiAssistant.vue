<script setup lang="ts">
/**
 * WordAiAssistant — AI 名师深度学习助记与词源解析组件
 *
 * 核心设计标准 (Fullstack Craft Perfection)：
 * 1. 深度适配亮色 (白天模式) 与暗色 (夜间模式)，消除背景发暗、文字模糊与 AI Slop 脏色调
 * 2. 具备符合 WCAG AAA 的高对比度排版，内容清晰锐利、赏心悦目
 * 3. 趣味口诀、词根透析、场景搭配、易混词辨析 4 大维度模块化色彩分区
 * 4. 平台共享缓存毫秒级即时展示 (cached: true 时 0 成本秒开)
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useUserStore } from '@/core/stores/user.ts'
import { useSystemSettings } from '@/core/composables/useSystemSettings'
import type { Word } from '@/core/types/types.ts'

interface IProps {
  word: Word
}

const props = defineProps<IProps>()
const userStore = useUserStore()
const { settings: systemSettings, fetchSettings } = useSystemSettings()

onMounted(() => {
  fetchSettings()
})

const isAiEnabled = computed(() => {
  return Boolean(systemSettings.value?.ai_text_enabled || systemSettings.value?.ai_image_enabled)
})

interface AiAnalysisData {
  mnemonic?: string
  etymology?: string
  context_example?: string
  confusing_words?: string
}

const isExpanded = ref(false)
const loading = ref(false)
const errorMsg = ref('')
const analysis = ref<AiAnalysisData | null>(null)
const modelName = ref('')
const isCached = ref(false)
const imageUrl = ref('')
const rawImageUrl = ref('')
const imageLoading = ref(false)
const isImageCached = ref(false)
const imageStatusMsg = ref('')
const showImageModal = ref(false)

// 监听当前学习单词切换，重置或预加载
watch(
  () => props.word?.word,
  newWord => {
    analysis.value = null
    imageUrl.value = ''
    rawImageUrl.value = ''
    imageLoading.value = false
    isImageCached.value = false
    imageStatusMsg.value = ''
    errorMsg.value = ''
    loading.value = false
    // 切换单词时，若处于展开状态且开启了 AI 则自动加载新词解析
    if (isExpanded.value && newWord && isAiEnabled.value) {
      loadAiAnalysis()
    }
  },
  { immediate: true }
)

async function toggleExpand() {
  if (!isAiEnabled.value) return
  isExpanded.value = !isExpanded.value
  if (isExpanded.value && (!analysis.value && !imageUrl.value) && !loading.value) {
    loadAiAnalysis()
  }
}

function getWordMeaningStr(): string {
  const t = props.word?.trans?.[0]
  if (!t) return ''
  if (typeof t === 'string') return t
  if (typeof t === 'object') {
    return (t as any).cn || (t as any).text || (t as any).trans || ''
  }
  return String(t)
}

async function loadAiAnalysis() {
  const currentWord = props.word?.word?.trim()
  if (!currentWord || !isAiEnabled.value) return

  loading.value = true
  errorMsg.value = ''

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    if (userStore.token) {
      headers['Authorization'] = `Bearer ${userStore.token}`
    }

    // 1. 若开启了文本解析，请求文本大模型深度解析
    if (systemSettings.value?.ai_text_enabled) {
      const query = new URLSearchParams({
        word: currentWord,
        meaning: getWordMeaningStr(),
        sentence: props.word?.sentences?.[0]?.c || '',
      })

      const res = await fetch(`/api/ai/word-analysis?${query.toString()}`, { headers })
      const data = await res.json()

      if (res.status === 401 || data.code === 401) {
        errorMsg.value = '未登录'
        loading.value = false
        return
      }

      if (data.code === 200 && data.data?.analysis) {
        analysis.value = data.data.analysis
        modelName.value = data.data.model || 'AI 大模型'
        isCached.value = !!data.data.cached
      } else if (data.code === 202) {
        errorMsg.value = data.message || 'AI 正在深度解析中，请稍候片刻刷新'
      } else if (data.data?.disabled) {
        // 后台文本解析已关闭
      } else {
        errorMsg.value = data.message || '暂无可用解析'
      }
    }

    // 2. 若开启了视觉生图，仅查询是否有现成已生成的插画 (绝不自动调用外部大模型，杜绝资源浪费)
    if (systemSettings.value?.ai_image_enabled) {
      checkCachedAiImage(currentWord, headers)
    }
  } catch (err: any) {
    errorMsg.value = '网络请求异常，请稍后重试'
  } finally {
    loading.value = false
  }
}

// 仅检查是否已存在现成插画 (静默轻量，不消耗生图 API 配额)
async function checkCachedAiImage(currentWord: string, headers: Record<string, string>) {
  try {
    const imgQuery = new URLSearchParams({
      word: currentWord,
      only_cached: '1',
    })
    const res = await fetch(`/api/ai/word-image?${imgQuery.toString()}`, { headers })
    const data = await res.json()
    if (data.code === 200 && data.data?.image_url) {
      imageUrl.value = data.data.thumb_url || data.data.image_url
      rawImageUrl.value = data.data.raw_url || data.data.image_url
      isImageCached.value = !!data.data.cached
    } else {
      imageUrl.value = ''
      rawImageUrl.value = ''
      isImageCached.value = false
    }
  } catch (e) {
    imageUrl.value = ''
    rawImageUrl.value = ''
  }
}

// 用户主动点击触发 AI 插画生成 (按需生成，杜绝浪费)
async function generateAiImage() {
  const currentWord = props.word?.word?.trim()
  if (!currentWord) return
  if (!userStore.token) {
    handleLoginClick()
    return
  }
  imageLoading.value = true
  imageStatusMsg.value = ''
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${userStore.token}`,
    }
    const imgQuery = new URLSearchParams({
      word: currentWord,
      meaning: getWordMeaningStr(),
      sentence: props.word?.sentences?.[0]?.c || '',
    })
    const res = await fetch(`/api/ai/word-image?${imgQuery.toString()}`, { headers })
    const data = await res.json()
    if (data.code === 200 && data.data?.image_url) {
      imageUrl.value = data.data.thumb_url || data.data.image_url
      rawImageUrl.value = data.data.raw_url || data.data.image_url
      isImageCached.value = !!data.data.cached
    } else if (data.code === 202) {
      imageStatusMsg.value = '插画正在排队生成中...'
    } else if (data.data?.hint) {
      imageStatusMsg.value = data.data.hint
    } else {
      imageStatusMsg.value = data.message || '生成未完成，请稍后重试'
    }
  } catch (e) {
    imageStatusMsg.value = '生图网络请求异常，请稍后重试'
  } finally {
    imageLoading.value = false
  }
}

function handleLoginClick() {
  userStore.openLogin()
}

defineExpose({
  toggleExpand,
  loadAiAnalysis,
  isExpanded,
})
</script>

<template>
  <div v-if="isAiEnabled" class="ai-assistant-wrap my-3">
    <!-- 折叠栏触发器 / 顶部智感操作条 (完美兼容明暗双模式) -->
    <div
      class="ai-trigger-bar flex items-center justify-between px-3.5 py-2.5 rounded-xl cursor-pointer select-none transition-all duration-200 border"
      :class="isExpanded
        ? 'bg-indigo-50 border-indigo-200 text-indigo-900 shadow-sm dark:bg-indigo-950/40 dark:border-indigo-800/60 dark:text-indigo-200'
        : 'bg-slate-50 hover:bg-indigo-50/60 border-slate-200 text-slate-700 hover:text-indigo-900 hover:border-indigo-200 dark:bg-slate-900/60 dark:hover:bg-slate-800 dark:border-slate-800 dark:text-slate-300'"
      @click="toggleExpand"
    >
      <div class="flex items-center gap-2">
        <span class="ai-badge flex items-center justify-center w-6 h-6 rounded-lg bg-gradient-to-tr from-indigo-600 to-violet-600 text-white shadow-sm text-xs flex-shrink-0">
          {{ systemSettings?.ai_image_enabled && !systemSettings?.ai_text_enabled ? '🎨' : '✨' }}
        </span>
        <span class="text-xs font-bold tracking-wide">
          {{ systemSettings?.ai_image_enabled && !systemSettings?.ai_text_enabled ? 'AI 视觉助记插画' : 'AI 名师深度解析' }}
        </span>

      </div>

      <div class="flex items-center gap-1.5 text-xs font-medium">
        <span class="text-[11px]">{{ isExpanded ? '收起' : '展开名师讲堂' }}</span>
        <span class="transform transition-transform duration-200 text-[10px]" :class="{ 'rotate-180': isExpanded }">
          ▼
        </span>
      </div>
    </div>

    <!-- 展开后的 AI 解析卡片主体 (极高对比度、双模式高雅清爽排版) -->
    <transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="transform opacity-0 -translate-y-1"
      enter-to-class="transform opacity-100 translate-y-0"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="transform opacity-100 translate-y-0"
      leave-to-class="transform opacity-0 -translate-y-1"
    >
      <div
        v-if="isExpanded"
        class="ai-content-card mt-2.5 p-4 sm:p-5 rounded-2xl border bg-white border-slate-200 shadow-xl shadow-slate-200/50 dark:bg-slate-900 dark:border-slate-800 dark:shadow-none"
      >
        <!-- 1. 加载中高对比状态 (白天模式高对比亮洁，夜间模式沉浸暗黑) -->
        <div v-if="loading" class="flex flex-col gap-3.5 py-4">
          <div class="flex items-center gap-2.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            <span class="inline-block animate-spin text-sm">🪄</span>
            <span>AI 私教正在深度剖析单词「<b class="underline decoration-indigo-400">{{ word.word }}</b>」构词与趣味口诀...</span>
          </div>
          <div class="h-3 bg-slate-100 dark:bg-slate-800 rounded-full w-4/5 animate-pulse"></div>
          <div class="h-3 bg-slate-100 dark:bg-slate-800 rounded-full w-3/5 animate-pulse"></div>
          <div class="h-3 bg-slate-100 dark:bg-slate-800 rounded-full w-2/3 animate-pulse"></div>
        </div>

        <!-- 2. 未登录拦截提示 -->
        <div v-else-if="errorMsg === '未登录'" class="flex flex-col items-center justify-center py-5 text-center">
          <div class="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-3 text-xl shadow-sm">
            🔒
          </div>
          <div class="text-sm font-bold text-slate-800 dark:text-slate-100 mb-1">
            登录后免费体验 AI 大模型深度解析
          </div>
          <div class="text-xs text-slate-600 dark:text-slate-400 max-w-sm mb-4 leading-relaxed">
            为您呈现由阿里云通义千问 / DeepSeek 驱动的趣味记忆口诀、词根词缀结构剖析与典型易混词精析
          </div>
          <button
            @click="handleLoginClick"
            class="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-xs font-bold shadow-md shadow-indigo-600/30 transition-all cursor-pointer"
          >
            立即登录 / 注册 (秒级体验)
          </button>
        </div>

        <!-- 3. 错误或生成中提示 -->
        <div v-else-if="errorMsg" class="flex items-center justify-between py-3 px-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 dark:bg-rose-950/30 dark:border-rose-900/40 dark:text-rose-300 text-xs">
          <span class="font-medium">{{ errorMsg }}</span>
          <button
            @click="loadAiAnalysis"
            class="px-3 py-1 rounded-lg bg-white border border-rose-300 hover:bg-rose-100 text-rose-900 font-medium text-xs transition dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            重试
          </button>
        </div>

        <!-- 4. 解析结果展示区 (无任何 AI-Slop，清晰分层，锐利文字) -->
        <div v-else-if="analysis || imageUrl" class="flex flex-col gap-3.5 text-xs">
          <!-- 模块 1: 趣味记忆口诀 (暖杏黄卡片) -->
          <div v-if="systemSettings?.ai_text_enabled && analysis?.mnemonic" class="mnemonic-box p-3.5 rounded-xl bg-amber-50/90 border border-amber-200 dark:bg-amber-950/20 dark:border-amber-900/40 text-slate-900 dark:text-amber-100">
            <div class="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-400 mb-1.5 text-xs">
              <span class="text-sm">💡</span>
              <span>趣味联想 / 助记口诀</span>
            </div>
            <div class="text-[13px] font-semibold text-amber-950 dark:text-amber-100 leading-relaxed pl-5">
              {{ analysis.mnemonic }}
            </div>
          </div>

          <!-- 模块 2: 构词透析与词根拆解 (清透紫晶卡片) -->
          <div v-if="systemSettings?.ai_text_enabled && analysis?.etymology" class="etymology-box p-3.5 rounded-xl bg-indigo-50/90 border border-indigo-200 dark:bg-indigo-950/20 dark:border-indigo-900/40 text-slate-900 dark:text-slate-100">
            <div class="flex items-center gap-1.5 font-bold text-indigo-800 dark:text-indigo-400 mb-1.5 text-xs">
              <span class="text-sm">🔍</span>
              <span>构词透析与词根拆解</span>
            </div>
            <div class="text-[13px] text-slate-800 dark:text-slate-200 leading-relaxed pl-5">
              {{ analysis.etymology }}
            </div>
          </div>

          <!-- 模块 3: 高频自然语境例句 (翡翠绿卡片) -->
          <div v-if="systemSettings?.ai_text_enabled && analysis?.context_example" class="context-box p-3.5 rounded-xl bg-emerald-50/90 border border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-900/40 text-slate-900 dark:text-slate-100">
            <div class="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-400 mb-1.5 text-xs">
              <span class="text-sm">📖</span>
              <span>典型语境与高频搭配</span>
            </div>
            <div class="text-[13px] text-slate-800 dark:text-slate-200 leading-relaxed pl-5">
              {{ analysis.context_example }}
            </div>
          </div>

          <!-- 模块 4: 形近易混词辨析 (青莲紫卡片) -->
          <div v-if="systemSettings?.ai_text_enabled && analysis?.confusing_words" class="confusing-box p-3.5 rounded-xl bg-purple-50/90 border border-purple-200 dark:bg-purple-950/20 dark:border-purple-900/40 text-slate-900 dark:text-slate-100">
            <div class="flex items-center gap-1.5 font-bold text-purple-800 dark:text-purple-400 mb-1.5 text-xs">
              <span class="text-sm">⚖️</span>
              <span>形近易混词辨析</span>
            </div>
            <div class="text-[13px] text-slate-800 dark:text-slate-200 leading-relaxed pl-5">
              {{ analysis.confusing_words }}
            </div>
          </div>

          <!-- 模块 5: AI 视觉记忆插画 (图像记忆法强化卡) -->
          <div v-if="systemSettings?.ai_image_enabled" class="ai-image-section mt-1 p-3.5 rounded-xl bg-slate-50 border border-slate-200 dark:bg-slate-800/40 dark:border-slate-800">
            <div class="flex items-center justify-between mb-2">
              <div class="flex items-center gap-1.5 font-bold text-sky-700 dark:text-sky-400 text-xs">
                <span class="text-sm">🎨</span>
                <span>AI 视觉记忆插画 (3D 助记卡)</span>

              </div>
              <span v-if="imageLoading" class="text-[11px] text-sky-600 dark:text-sky-400 animate-pulse flex items-center gap-1 font-medium">
                <span class="inline-block animate-spin">⏳</span> AI 画师正在绘制中...
              </span>
            </div>

            <!-- 5.1 图像已就绪展示区 -->
            <div v-if="imageUrl" class="flex flex-col sm:flex-row items-center gap-3.5 pt-1">
              <div
                class="relative w-36 h-36 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-md group cursor-pointer flex-shrink-0 bg-slate-100 dark:bg-slate-800"
                @click="showImageModal = true"
              >
                <img :src="imageUrl" :alt="word.word" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                <div class="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-medium transition-opacity">
                  🔍 点击放大
                </div>
              </div>
              <div class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed flex-1">
                <div class="font-semibold text-slate-800 dark:text-slate-100 mb-1">
                  💡 视觉表象锁定：
                </div>
                <div>
                  通过具象化 3D 视觉场景锁定单词「<b class="text-sky-600 dark:text-sky-400">{{ word.word }}</b>」的深层记忆痕迹。
                </div>
              </div>
            </div>

            <!-- 5.2 正在生成中的动效反馈 -->
            <div v-else-if="imageLoading" class="flex items-center gap-3 py-3 px-3.5 rounded-xl bg-sky-50/70 border border-sky-100 dark:bg-sky-950/30 dark:border-sky-900/40">
              <div class="w-12 h-12 rounded-xl bg-sky-100 dark:bg-sky-900/60 flex items-center justify-center text-xl flex-shrink-0 animate-pulse">
                🎨
              </div>
              <div class="text-xs text-sky-900 dark:text-sky-200">
                <div class="font-bold mb-0.5">AI 正在为「{{ word.word }}」定制 3D 助记插画...</div>
                <div class="text-[11px] text-sky-700/80 dark:text-sky-400/80">耗时通常需 15~30 秒，完成后自动呈现并永久入库全站共享</div>
              </div>
            </div>

            <!-- 5.3 未生成状态提示条与按需生图按钮 -->
            <div v-else class="flex items-center justify-between py-2.5 px-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400">
              <span class="text-[11px]">{{ imageStatusMsg || '该词暂未生成插画，若有需要可按需生成' }}</span>
              <button
                v-if="!userStore.token"
                @click="handleLoginClick"
                class="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-[11px] transition cursor-pointer"
              >
                登录后生成
              </button>
              <button
                v-else
                @click="generateAiImage"
                class="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium text-[11px] transition cursor-pointer flex items-center gap-1 shadow-sm active:scale-95"
              >
                <span>🎨</span>
                <span>AI 生成助记插画</span>
              </button>
            </div>
          </div>

          <!-- 底部工具栏与重载 -->
          <div class="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
            <span>由 AI 语言大模型提供专属助记</span>
            <button
              @click="loadAiAnalysis"
              title="重新获取该单词的 AI 深度解析"
              class="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 dark:hover:bg-slate-700 dark:hover:text-indigo-300 transition cursor-pointer font-medium"
            >
              <span>🔄</span>
              <span>重新生成</span>
            </button>
          </div>
        </div>
      </div>
    </transition>

    <!-- 图片放大预览弹窗 -->
    <div
      v-if="showImageModal && imageUrl"
      class="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 backdrop-blur-sm"
      @click="showImageModal = false"
    >
      <div class="max-w-md w-full bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl" @click.stop>
        <img :src="rawImageUrl || imageUrl" :alt="word.word" class="w-full rounded-xl object-contain max-h-[75vh]" />
        <div class="text-center text-xs font-medium text-slate-600 dark:text-slate-300 mt-2.5">
          单词「<b class="text-indigo-600 dark:text-indigo-400">{{ word.word }}</b>」专属 AI 助记插画
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.ai-assistant-wrap {
  width: 100%;
}
</style>
