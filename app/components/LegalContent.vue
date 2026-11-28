<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  title: string
  subtitle?: string
  tag?: string
  content?: string
  fallbackContent?: string
}>()

interface ParagraphItem {
  type: 'heading' | 'bullet' | 'text'
  text: string
  headingText?: string
}

const paragraphs = computed<ParagraphItem[]>(() => {
  const raw = (props.content && props.content.trim()) ? props.content : (props.fallbackContent || '')
  if (!raw) return []

  return raw
    .split(/\n+/)
    .map(line => line.trim())
    .filter(Boolean)
    .map(text => {
      // 匹配 【标题】 或 一、 二、 三、 等章节大标题
      if (text.startsWith('【') && text.endsWith('】')) {
        return {
          type: 'heading',
          text,
          headingText: text.slice(1, -1)
        }
      }
      if (/^[一二三四五六七八九十]+[、.]\s*/.test(text)) {
        return {
          type: 'heading',
          text,
          headingText: text
        }
      }
      if (text.startsWith('• ') || text.startsWith('- ') || /^\d+\.\s*/.test(text)) {
        return {
          type: 'bullet',
          text
        }
      }
      return {
        type: 'text',
        text
      }
    })
})
</script>

<template>
  <div class="legal-content-container max-w-4xl mx-auto py-6 px-4">
    <!-- 头部标题区 -->
    <div class="text-center mb-8 pb-6 border-b border-slate-200/80 dark:border-slate-800/80">
      <div v-if="tag" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 mb-3">
        <span>✨</span>
        <span>{{ tag }}</span>
      </div>
      <h1 class="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight m-0">
        {{ title }}
      </h1>
      <p v-if="subtitle" class="text-sm md:text-base text-slate-500 dark:text-slate-400 mt-2 m-0 leading-relaxed max-w-2xl mx-auto">
        {{ subtitle }}
      </p>
    </div>

    <!-- 扩展插槽：放置快捷操作、卡片等 -->
    <slot name="top" />

    <!-- 正文段落展示 -->
    <div class="legal-body space-y-4 text-slate-700 dark:text-slate-300 text-sm md:text-base leading-relaxed">
      <template v-for="(item, idx) in paragraphs" :key="idx">
        <!-- 章节大标题 -->
        <div v-if="item.type === 'heading'" class="pt-4 first:pt-0">
          <h2 class="text-base md:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 m-0 mb-2 border-l-4 border-emerald-600 dark:border-emerald-500 pl-3">
            <span>{{ item.headingText || item.text }}</span>
          </h2>
        </div>

        <!-- 列表项目 -->
        <div v-else-if="item.type === 'bullet'" class="pl-4 py-1 text-slate-600 dark:text-slate-300 flex items-start gap-2">
          <span class="text-emerald-600 dark:text-emerald-400 font-bold shrink-0 mt-0.5">•</span>
          <span class="flex-1">{{ item.text.replace(/^[•\-]\s*|^\d+\.\s*/, '') }}</span>
        </div>

        <!-- 普通正文 -->
        <p v-else class="m-0 text-slate-600 dark:text-slate-300 leading-relaxed indent-0 text-justify">
          {{ item.text }}
        </p>
      </template>
    </div>

    <!-- 底部插槽：放置额外卡片、联系卡、开源鸣谢等 -->
    <slot name="bottom" />
  </div>
</template>

<style scoped>
.legal-content-container {
  min-height: 480px;
}
</style>