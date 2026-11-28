<script setup lang="ts">
import { watch } from "vue";
import type { DictResource } from '@/core/types';
import DictList from "./DictList.vue";

const props = defineProps<{
  category: string,
  groupByTag: Record<string, DictResource[]>,
  selectId: string
}>()

const emit = defineEmits<{
  selectDict: [val: { dict: DictResource, index: number }]
  detail: [],
}>()

// 提取当前分类下的所有词典（去重）
const allDicts = $computed(() => {
  const map = new Map<string | number, DictResource>()
  for (const list of Object.values(props.groupByTag || {})) {
    if (Array.isArray(list)) {
      for (const d of list) {
        if (d && (d.id || d.enName || d.url)) {
          map.set(d.url || d.id || d.enName, d)
        }
      }
    }
  }
  return Array.from(map.values())
})

const tagKeys = $computed(() => Object.keys(props.groupByTag || {}))
let currentTag = $ref('全部')

let list = $computed(() => {
  if (currentTag === '全部' || !props.groupByTag[currentTag]) {
    return allDicts
  }
  return props.groupByTag[currentTag] || []
})

watch(() => props.groupByTag, () => {
  currentTag = '全部'
})
</script>

<template>
  <div class="dict-group mb-8">
    <div class="flex items-center flex-wrap gap-2 pt-2">
      <div class="category shrink-0 font-bold text-base text-slate-800 dark:text-slate-100 mr-1">{{ category }}：</div>
      <div class="tags flex items-center flex-wrap gap-2 my-2">
        <div
          class="tag cursor-pointer select-none"
          :class="currentTag === '全部' && 'active'"
          @click="currentTag = '全部'"
        >
          全部 ({{ allDicts.length }})
        </div>
        <div
          class="tag cursor-pointer select-none"
          :class="i === currentTag && 'active'"
          @click="currentTag = i"
          v-for="i in tagKeys"
          :key="i"
        >
          {{ i }} ({{ groupByTag[i]?.length || 0 }})
        </div>
      </div>
    </div>

    <DictList
      @selectDict="e => emit('selectDict', e)"
      :list="list"
      :select-id="selectId"
    />
  </div>
</template>

<style scoped lang="scss">
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0.5rem 0 1rem;

  .tag {
    color: #475569;
    background: #f1f5f9;
    border: 1px solid #cbd5e1;
    cursor: pointer;
    padding: 0.35rem 0.9rem;
    border-radius: 9999px;
    font-size: 0.82rem;
    font-weight: 500;
    line-height: 1.2;
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);

    &:hover {
      background: #e2e8f0;
      color: #1e293b;
      transform: translateY(-1px);
    }

    &.active {
      color: #ffffff !important;
      background: #4f46e5 !important;
      border-color: #4f46e5 !important;
      font-weight: 600;
      box-shadow: 0 4px 12px rgba(79, 70, 229, 0.35);
    }
  }
}

:deep(html.dark) .tags .tag,
:global(html.dark) .tags .tag {
  color: #94a3b8;
  background: #1e293b;
  border-color: #334155;

  &:hover {
    background: #334155;
    color: #f1f5f9;
  }

  &.active {
    color: #ffffff !important;
    background: #6366f1 !important;
    border-color: #6366f1 !important;
    box-shadow: 0 4px 12px rgba(99, 102, 241, 0.45);
  }
}
</style>
