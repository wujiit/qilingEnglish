<script setup lang="ts">
import type { Word } from '@/core/types/types.ts'
import type { PracticeData } from '@/core/composables/practice-words/practice-word-session.ts'
import { ShortcutKey } from '@/core'
import { Tooltip } from '@/base'
import { useSettingStore } from '@/core/stores/setting.ts'
import { openWordSearch } from '@/core/hooks/useWordSearch'

const props = defineProps<{
  data: PracticeData
  isWordMasked: boolean
}>()

const emit = defineEmits<{
  prev: []
  next: [val: boolean]
  openNotice: []
}>()

const prevWord: Word | null = $computed(() => {
  return props.data.words?.[props.data.index - 1] ?? null
})
const nextWord: Word | null = $computed(() => {
  return props.data.words?.[props.data.index + 1] ?? null
})

const settingStore = useSettingStore()
</script>

<template>
  <!-- 前后单词自由切词导航 (支持桌面与触屏移动设备) -->
  <div
    class="fixed z-20 top-3 md:top-4 w-full flex justify-between items-center pointer-events-none px-2 md:px-0"
    style="left: calc(50vw + var(--aside-width) / 2 - var(--toolbar-width) / 2); width: var(--toolbar-width); max-width: 100vw;"
    v-if="settingStore.showNearWord"
  >
    <Tooltip :title="`上一个(${settingStore.shortcutKeyMap[ShortcutKey.Previous]})`">
      <div
        class="relative z-2 center gap-1.5 cp pointer-events-auto px-2.5 py-1 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 backdrop-blur-md border border-slate-200/60 dark:border-slate-700/60 shadow-sm text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all select-none"
        @click="emit('prev')"
        v-if="prevWord"
      >
        <IconFluentArrowLeft16Regular class="arrow shrink-0" width="18" />
        <div class="word truncate max-w-[100px]">{{ prevWord.word }}</div>
      </div>
      <div v-else class="w-8"></div>
    </Tooltip>

    <div class="center gap-4 absolute w-full pointer-events-none">
      <div class="center gap-1 cp pointer-events-auto" v-if="settingStore.showConflictNotice2" @click="emit('openNotice')">
        <IconFluentQuestionCircle20Regular />
        <span class="">无法输入？</span>
      </div>
      <div
        class="center gap-1.5 cp pointer-events-auto px-2 py-0.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20 transition-all font-medium text-xs border border-solid border-indigo-500/20 shadow-sm"
        @click="openWordSearch()"
        title="词典查词 (快捷键 Ctrl+K)"
      >
        <IconFluentSearch20Regular class="w-3.5 h-3.5" />
        <span>查词</span>
        <span class="text-[10px] px-1 rounded font-mono bg-indigo-500/20 hidden lg:inline">Ctrl K</span>
      </div>
    </div>

    <Tooltip :title="`下一个(${settingStore.shortcutKeyMap[ShortcutKey.Next]})`">
      <div
        class="relative z-2 center gap-1.5 cp pointer-events-auto px-2.5 py-1 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 backdrop-blur-md border border-slate-200/60 dark:border-slate-700/60 shadow-sm text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all select-none"
        @click="emit('next', false)"
      >
        <div class="word truncate max-w-[100px]" :class="isWordMasked && 'word-shadow'">
          {{ nextWord ? nextWord.word : '下一批 ›' }}
        </div>
        <IconFluentArrowRight16Regular class="arrow shrink-0" width="18" />
      </div>
    </Tooltip>
  </div>
</template>

<style scoped lang="scss"></style>
