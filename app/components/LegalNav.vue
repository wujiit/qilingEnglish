<script setup lang="ts">
import { useRoute } from 'vue-router'

const route = useRoute()

const tabs = [
  { path: '/about', label: '关于我们', icon: '📖' },
  { path: '/terms', label: '服务条款', icon: '📜' },
  { path: '/privacy', label: '隐私政策', icon: '🔒' },
  { path: '/copyright', label: '版权声明', icon: '⚖️' },
  { path: '/contact', label: '联系我们', icon: '💬' }
]
</script>

<template>
  <div class="legal-nav-bar flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-2xl bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 max-w-2xl mx-auto mb-8 shadow-xs">
    <RouterLink
      v-for="tab in tabs"
      :key="tab.path"
      :to="tab.path"
      class="px-4 py-2 rounded-xl text-xs md:text-sm font-medium transition-all no-underline inline-flex items-center gap-1.5"
      :class="[
        route.path === tab.path
          ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-400 shadow-xs font-bold'
          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-700/50'
      ]"
    >
      <span>{{ tab.icon }}</span>
      <span>{{ tab.label }}</span>
    </RouterLink>
  </div>
</template>

<style scoped>
.legal-nav-bar a {
  text-decoration: none;
}
</style>