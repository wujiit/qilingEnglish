<script setup lang="ts">
import { APP_NAME, Origin } from '@/core/config/env.ts'
</script>

<template>
  <div class="about-container max-w-xl mx-auto py-6 px-4">
    <!-- 品牌标志与名称 -->
    <div class="flex items-center gap-3 mb-4">
      <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white text-2xl font-bold shadow-lg shadow-emerald-500/20">
        🐱
      </div>
      <div>
        <h1 class="text-2xl font-bold text-slate-800 dark:text-white m-0 tracking-wide">{{ APP_NAME }}</h1>
        <p class="text-xs text-emerald-600 dark:text-emerald-400 font-medium m-0 mt-0.5">{{ $t('about_platform_desc') }}</p>
      </div>
    </div>

    <!-- 品牌简介 -->
    <p class="text-sm md:text-base text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
      {{ $t('about_thanks') }}
    </p>

    <!-- 核心功能卡片网格 -->
    <div class="grid grid-cols-2 gap-3 mb-6">
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10">
        <div class="text-lg mb-1">📚</div>
        <div class="text-xs font-bold text-slate-800 dark:text-white mb-0.5">{{ $t('about_feat_dict') }}</div>
        <div class="text-[11px] text-slate-500 dark:text-slate-400">{{ $t('about_feat_dict_desc') }}</div>
      </div>
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10">
        <div class="text-lg mb-1">🖥️</div>
        <div class="text-xs font-bold text-slate-800 dark:text-white mb-0.5">{{ $t('about_feat_kids') }}</div>
        <div class="text-[11px] text-slate-500 dark:text-slate-400">{{ $t('about_feat_kids_desc') }}</div>
      </div>
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10">
        <div class="text-lg mb-1">📖</div>
        <div class="text-xs font-bold text-slate-800 dark:text-white mb-0.5">{{ $t('about_feat_lessons') }}</div>
        <div class="text-[11px] text-slate-500 dark:text-slate-400">{{ $t('about_feat_lessons_desc') }}</div>
      </div>
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10">
        <div class="text-lg mb-1">☁️</div>
        <div class="text-xs font-bold text-slate-800 dark:text-white mb-0.5">{{ $t('about_feat_sync') }}</div>
        <div class="text-[11px] text-slate-500 dark:text-slate-400">{{ $t('about_feat_sync_desc') }}</div>
      </div>
    </div>

    <!-- 开源鸣谢 -->
    <div class="mb-6">
      <div class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
        <span>🤝</span>
        <span>开源鸣谢 / Special Thanks</span>
      </div>
      <div class="space-y-2.5">
        <!-- TypeWords -->
        <a
          href="https://github.com/zyronon/TypeWords"
          target="_blank"
          rel="noopener noreferrer"
          class="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100/80 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200/80 dark:border-white/10 transition-all group"
        >
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-sm shrink-0">
              ⌨️
            </div>
            <div>
              <div class="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                <span>TypeWords 开源项目</span>
                <span class="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-normal">
                  zyronon
                </span>
              </div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-normal">
                本平台网页端键盘跟打练习功能使用了 TypeWords 开源项目的优秀前端代码，向原作者致谢
              </div>
            </div>
          </div>
          <span class="text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 text-xs font-mono ml-2 shrink-0">
            GitHub ↗
          </span>
        </a>
      </div>
    </div>

    <!-- 官方信息列表 -->
    <div class="flex flex-col gap-2.5 text-xs text-slate-600 dark:text-slate-400 border-t border-slate-200 dark:border-white/10 pt-5">
      <div class="flex items-center justify-between">
        <span class="text-slate-500">{{ $t('official_website') }}</span>
        <a :href="Origin" target="_blank" class="text-indigo-600 dark:text-indigo-400 hover:underline font-mono">{{ Origin }}</a>
      </div>
      <div class="flex items-center justify-between">
        <span class="text-slate-500">{{ $t('platform_version') }}</span>
        <span class="font-mono text-slate-700 dark:text-slate-300">记词猫 v2.5 正式版</span>
      </div>
      <div class="flex items-center justify-between">
        <span class="text-slate-500">{{ $t('faq_and_guide') }}</span>
        <RouterLink to="/help" class="text-indigo-600 dark:text-indigo-400 hover:underline">{{ $t('view_faq_guide') }}</RouterLink>
      </div>
      <div class="flex items-center justify-between">
        <span class="text-slate-500">{{ $t('submit_feedback') }}</span>
        <RouterLink to="/feedback" class="text-indigo-600 dark:text-indigo-400 hover:underline">{{ $t('submit_product_feedback') }}</RouterLink>
      </div>
    </div>
  </div>
</template>

<style scoped>
.about-container {
  line-height: 1.6;
}
</style>
