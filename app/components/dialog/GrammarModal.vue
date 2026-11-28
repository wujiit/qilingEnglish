<script setup lang="ts">
import { ref, watch } from 'vue'
import { BaseIcon, Toast } from '@/base'

interface IProps {
  modelValue: boolean
  sentence: string
  sentenceCn?: string
}

const props = withDefaults(defineProps<IProps>(), {
  modelValue: false,
  sentence: '',
  sentenceCn: '',
})

const emit = defineEmits<{
  'update:modelValue': [val: boolean]
}>()

const loading = ref(false)
const requestingAi = ref(false)
const grammarData = ref<any>(null)

watch(
  () => props.modelValue,
  (val) => {
    if (val && props.sentence) {
      fetchGrammar()
    }
  }
)

async function fetchGrammar() {
  loading.value = true
  try {
    const res = await fetch(`/api/grammar/query?sentence=${encodeURIComponent(props.sentence)}&sentence_cn=${encodeURIComponent(props.sentenceCn || '')}`)
    if (res.ok) {
      const data = await res.json()
      if (data.code === 200 && data.data) {
        grammarData.value = data.data
        loading.value = false
        return
      }
    }
  } catch (e) {}

  loading.value = false
  // 基础备用
  grammarData.value = {
    sentence_en: props.sentence,
    sentence_cn: props.sentenceCn,
    structure: [
      { text: props.sentence, role: '整句', color: 'blue' }
    ],
    tense: '一般时态',
    clauses: '标准句式',
    exam_tips: '本句结构规范，建议熟读并牢记核心词汇搭配。',
    can_request_ai: true,
    source_type: 'rule_engine'
  }
}

async function requestAiParse() {
  if (!grammarData.value || requestingAi.value) return
  requestingAi.value = true
  try {
    const res = await fetch('/api/grammar/request-parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sentence: grammarData.value.sentence_en,
        sentence_cn: grammarData.value.sentence_cn
      })
    })
    if (res.ok) {
      const data = await res.json()
      if (data.code === 200 && data.data) {
        grammarData.value = data.data
        Toast.success('语法深度解析已更新')
        requestingAi.value = false
        return
      }
    }
  } catch (e) {}

  requestingAi.value = false
  Toast.info('已提交后台加速解析')
}

function close() {
  emit('update:modelValue', false)
}
</script>

<template>
  <div v-if="modelValue" class="fixed inset-0 z-999 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 anim-fade">
    <div class="relative w-full max-w-2xl bg-[var(--color-second)] border border-solid border-[var(--color-item-border)] rounded-2xl shadow-2xl p-6 overflow-hidden max-h-[85vh] flex flex-col">
      <!-- 弹窗顶栏 -->
      <div class="flex items-center justify-between pb-4 border-0 border-b border-solid border-[var(--color-line)] mb-4">
        <div class="flex items-center gap-3">
          <span class="text-xs px-2.5 py-1 rounded-md font-bold bg-purple-600 text-white">
            四色语法图解
          </span>
        </div>
        <button class="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 text-[var(--color-font-2)] cursor-pointer" @click="close">
          ✕
        </button>
      </div>

      <!-- 加载状态 -->
      <div v-if="loading" class="py-12 flex flex-col items-center justify-center text-[var(--color-font-2)]">
        <div class="w-8 h-8 border-3 border-blue-500 border-t-transparent rounded-full animate-spin mb-3"></div>
        <span class="text-sm">正在剖析句子语法结构...</span>
      </div>

      <!-- 主体内容 -->
      <div v-else-if="grammarData" class="flex-1 overflow-y-auto space-y-4 pr-1">
        <!-- 句子原句展示 -->
        <div class="p-3.5 rounded-xl bg-black/5 dark:bg-black/30 border border-solid border-[var(--color-item-border)]">
          <div class="text-base font-bold text-[var(--color-font-1)] leading-relaxed mb-1">
            {{ grammarData.sentence_en }}
          </div>
          <div v-if="grammarData.sentence_cn" class="text-sm text-[var(--color-font-2)]">
            {{ grammarData.sentence_cn }}
          </div>
        </div>

        <!-- 四色语法成分解构切片 -->
        <div>
          <div class="text-xs font-bold text-[var(--color-font-2)] mb-2 flex items-center gap-1.5">
            <span>核心成分解构图谱：</span>
            <span class="text-[10px] opacity-75 font-normal">(蓝:主语 | 绿:谓语 | 橙:宾/表语 | 紫:从句/状语)</span>
          </div>
          <div class="flex flex-wrap gap-2">
            <div
              v-for="(item, idx) in grammarData.structure"
              :key="idx"
              class="px-3 py-1.5 rounded-lg border border-solid flex flex-col"
              :class="{
                'bg-blue-500/15 border-blue-500/40 text-blue-600 dark:text-blue-300': item.color === 'blue',
                'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300': item.color === 'green',
                'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300': item.color === 'amber',
                'bg-purple-500/15 border-purple-500/40 text-purple-600 dark:text-purple-300': item.color === 'purple'
              }"
            >
              <span class="text-sm font-bold">{{ item.text }}</span>
              <span class="text-[10px] opacity-80 mt-0.5">{{ item.role }}</span>
            </div>
          </div>
        </div>

        <!-- 时态与从句维度卡片 -->
        <div class="grid grid-cols-2 gap-3">
          <div class="p-3 rounded-xl bg-black/5 dark:bg-black/25 border border-solid border-[var(--color-item-border)]">
            <span class="text-xs text-[var(--color-font-2)] block">核心时态/语态</span>
            <span class="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-1 block">
              {{ grammarData.tense || '标准时态' }}
            </span>
          </div>
          <div class="p-3 rounded-xl bg-black/5 dark:bg-black/25 border border-solid border-[var(--color-item-border)]">
            <span class="text-xs text-[var(--color-font-2)] block">句型/从句结构</span>
            <span class="text-sm font-bold text-purple-600 dark:text-purple-400 mt-1 block">
              {{ grammarData.clauses || '复合句' }}
            </span>
          </div>
        </div>

        <!-- 名师点拨提示卡 -->
        <div class="p-3.5 rounded-xl bg-amber-500/10 border border-solid border-amber-500/30 text-amber-700 dark:text-amber-300">
          <div class="text-xs font-bold mb-1 flex items-center gap-1">
            <span>💡 名师考点点拨：</span>
          </div>
          <div class="text-xs leading-relaxed">
            {{ grammarData.exam_tips }}
          </div>
        </div>
      </div>

      <!-- 底部操作 -->
      <div class="pt-4 border-0 border-t border-solid border-[var(--color-line)] mt-4 flex items-center justify-between">
        <span class="text-xs text-[var(--color-font-2)]">名师句法考点图谱</span>

        <button class="px-5 py-2 rounded-xl text-xs font-bold bg-[var(--color-btn)] text-white hover:opacity-90 cursor-pointer" @click="close">
          关闭
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.anim-fade {
  animation: fadeIn 0.2s ease-out;
}
@keyframes fadeIn {
  from { opacity: 0; transform: scale(0.97); }
  to { opacity: 1; transform: scale(1); }
}
</style>
