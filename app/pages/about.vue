<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { BasePage } from '@/base'
import LegalNav from '@/components/LegalNav.vue'
import LegalContent from '@/components/LegalContent.vue'
import { useSystemSettings } from '@/core/composables/useSystemSettings'
import { APP_NAME, Origin } from '@/core/config/env.ts'

const route = useRoute()
const { settings, fetchSettings } = useSystemSettings()

onMounted(() => {
  fetchSettings()
})

const pageTitle = computed(() => `${settings.value.site_name || APP_NAME} — 关于我们`)
const pageDesc = computed(() => `${settings.value.site_name || APP_NAME} 纯粹双语跟打与肌肉记忆学习理念`)

useSeoMeta({
  title: pageTitle.value,
  description: pageDesc.value,
  ogTitle: pageTitle.value,
  ogDescription: pageDesc.value,
  ogUrl: Origin + route.fullPath,
  twitterTitle: pageTitle.value,
  twitterDescription: pageDesc.value,
})

const defaultAboutText = `【平台定位】
记词猫是一款专注于沉浸式双语键盘跟打、肌肉记忆抗遗忘与原声双语伴读的现代化语言学习平台。

【核心设计理念】
我们坚决反对死记硬背与被动浏览。通过将标准键盘击键动作与发音、释义、例句精准结合，激活手指肌肉记忆，让单词记忆像盲打一样形成本能反射。

【核心功能体系】
1. 科学词库矩阵：全面覆盖中考、高考、大学四六级、考研、雅思托福及行业专业词库。
2. 原声跟打与盲听：原声纠音、音节拼读切片，强化听音反应。
3. 短句四色语法切片：语法考点可视化拆解，轻松攻克长难句。
4. 多端数据无缝云同步：PC 电脑端与微信小程序实时互通，随时随地开启高效背词。

【我们的愿景】
打造纯净、高效、无干扰的一站式语言学习工具，陪伴每一位外语爱好者日拱一卒，从量变迈向质变。`
</script>

<template>
  <BasePage>
    <div class="max-w-5xl mx-auto py-8 px-4">
      <LegalNav />

      <div class="card-white p-6 md:p-10 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800/80">
        <LegalContent
          tag="关于我们 / About Us"
          :title="`${settings.site_name || '记词猫'} · 打造纯粹高效的跟打记忆平台`"
          :subtitle="settings.web_footer_brand_desc || '汇聚全球优质外语词库与原声语料，提供全键盘沉浸式单词跟打、肌肉记忆抗遗忘与双语伴读精读。'"
          :content="settings.web_content_about"
          :fallback-content="defaultAboutText"
        >
          <template #bottom>
            <!-- 核心功能卡片 -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 my-8">
              <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                <div class="text-xl mb-1.5">📚</div>
                <div class="text-sm font-bold text-slate-800 dark:text-white mb-1">分级核心词典</div>
                <div class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  涵盖中考、高考、大学四六级、考研与雅思托福词表，支持单元测试与乱序抽测。
                </div>
              </div>
              <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                <div class="text-xl mb-1.5">⌨️</div>
                <div class="text-sm font-bold text-slate-800 dark:text-white mb-1">肌肉记忆跟打</div>
                <div class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  真实全键盘打字练习，配合按键音效、即时回退纠错与 WPM 测速，告别死记硬背。
                </div>
              </div>
              <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                <div class="text-xl mb-1.5">🌿</div>
                <div class="text-sm font-bold text-slate-800 dark:text-white mb-1">四色语法切片</div>
                <div class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  短句主谓宾定状补四色标注拆解，将复杂句型化繁为简，阅读理解轻松掌握。
                </div>
              </div>
              <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                <div class="text-xl mb-1.5">☁️</div>
                <div class="text-sm font-bold text-slate-800 dark:text-white mb-1">多端数据同步</div>
                <div class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  电脑网页端与微信小程序紧密协同，错词攻坚本与艾宾浩斯进度实时同步。
                </div>
              </div>
            </div>

            <!-- 开源鸣谢 -->
            <div class="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80 mb-6">
              <div class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <span>🤝</span>
                <span>开源鸣谢 / Special Thanks</span>
              </div>
              <div class="space-y-2.5">
                <a
                  href="https://github.com/zyronon/TypeWords"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="flex items-center justify-between p-3.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 hover:border-emerald-500 transition-all no-underline group"
                >
                  <div class="flex items-center gap-3">
                    <span class="text-lg">⌨️</span>
                    <div>
                      <div class="text-xs font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">
                        TypeWords 开源项目 (作者: zyronon)
                      </div>
                      <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        本平台网页端键盘跟打练习功能使用了 TypeWords 开源项目的优秀前端代码，在此向原作者致谢
                      </div>
                    </div>
                  </div>
                  <span class="text-xs text-slate-400 group-hover:text-emerald-600 font-mono">GitHub ↗</span>
                </a>
              </div>
            </div>

            <!-- 平台信息汇总 -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-400 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div class="flex items-center justify-between p-3 rounded-xl bg-slate-50/50 dark:bg-slate-800/30">
                <span class="text-slate-500">平台名称</span>
                <span class="font-bold text-slate-800 dark:text-slate-200">{{ settings.site_name || '记词猫' }}</span>
              </div>
              <div class="flex items-center justify-between p-3 rounded-xl bg-slate-50/50 dark:bg-slate-800/30">
                <span class="text-slate-500">官方网址</span>
                <a :href="Origin" target="_blank" class="text-emerald-600 dark:text-emerald-400 font-mono hover:underline">{{ Origin }}</a>
              </div>
            </div>
          </template>
        </LegalContent>
      </div>
    </div>
  </BasePage>
</template>

<style scoped>
.card-white {
  background: var(--color-second, #fff);
}
</style>