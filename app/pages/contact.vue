<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { BasePage } from '@/base'
import LegalNav from '@/components/LegalNav.vue'
import LegalContent from '@/components/LegalContent.vue'
import { useSystemSettings } from '@/core/composables/useSystemSettings'
import { APP_NAME, Origin } from '@/core/config/env.ts'

const route = useRoute()
const { settings, fetchSettings } = useSystemSettings()
const copiedTip = ref('')

onMounted(() => {
  fetchSettings()
})

const pageTitle = computed(() => `${settings.value.site_name || APP_NAME} — 联系我们`)
const pageDesc = computed(() => `${settings.value.site_name || APP_NAME} 官方微信客服、QQ学习群、官方支持邮箱与意见反馈`)

useSeoMeta({
  title: pageTitle.value,
  description: pageDesc.value,
  ogTitle: pageTitle.value,
  ogDescription: pageDesc.value,
  ogUrl: Origin + route.fullPath,
  twitterTitle: pageTitle.value,
  twitterDescription: pageDesc.value,
})

function copyToClipboard(text: string, label: string) {
  if (!text) return
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      copiedTip.value = `已复制 ${label}: ${text}`
      setTimeout(() => { copiedTip.value = '' }, 2500)
    })
  } else {
    prompt(`请手动复制 ${label}:`, text)
  }
}

const defaultContactText = `【官方联系与服务支持】
感谢您对记词猫的关注与支持！无论是功能使用建议、词库勘误、商务合作还是技术交流，欢迎通过以下官方渠道与我们取得联系：

【一、微信在线客服】
• 客服微信号：19577566
• 服务时间：周一至周日 09:00 - 21:00
• 添加说明：添加好友时请注明“记词猫使用咨询”，以便我们快速通过并为您解答。

【二、官方交流 QQ 群】
• 交流群号：591117073
• 群内交流：欢迎加入官方学习群，与全国英语学习者一同打卡交流、交流击键心得并抢先体验最新功能。

【三、官方电子邮箱】
• 咨询与合作邮箱：19577566@qq.com
• 适合场景：商务合作、媒体接洽、机构词库定制部署及知识产权投诉反馈。

【四、网页端一键意见反馈】
您也可以直接点击网页顶部菜单中的「意见反馈」，随时向我们提交您的改进建议与故障报告，我们的产品团队每日均会审阅并持续优化迭代！`
</script>

<template>
  <BasePage>
    <div class="max-w-5xl mx-auto py-8 px-4">
      <LegalNav />

      <!-- 复制成功浮动提示 -->
      <transition name="fade">
        <div v-if="copiedTip" class="fixed top-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs shadow-lg flex items-center gap-2">
          <span>✓</span>
          <span>{{ copiedTip }}</span>
        </div>
      </transition>

      <div class="card-white p-6 md:p-10 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800/80">
        <LegalContent
          tag="客户支持与联系 / Contact Us"
          :title="`${settings.site_name || '记词猫'} · 官方联系与客服渠道`"
          subtitle="随时倾听您的声音，竭诚为您的语言学习与跟打练习提供专业的技术与内容支持"
          :content="settings.web_content_contact"
          :fallback-content="defaultContactText"
        >
          <!-- 顶部 3 张大联系方式卡片 -->
          <template #top>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 my-6">
              <!-- 微信客服卡 -->
              <div class="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shadow-xs flex flex-col justify-between">
                <div>
                  <div class="flex items-center justify-between mb-3">
                    <span class="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <span>💬</span>
                      <span>{{ settings.web_contact_wechat_title || '微信在线客服' }}</span>
                    </span>
                    <span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 font-medium">响应迅速</span>
                  </div>
                  <div class="flex items-center gap-3 mb-3">
                    <div class="w-14 h-14 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1 shrink-0 flex items-center justify-center overflow-hidden">
                      <img
                        v-if="settings.web_contact_qrcode"
                        :src="settings.web_contact_qrcode"
                        class="w-full h-full object-contain"
                        alt="客服二维码"
                      >
                      <div v-else class="text-xl">💬</div>
                    </div>
                    <div class="min-w-0">
                      <div class="text-xs text-slate-500">{{ settings.web_contact_wechat_subtitle || '客服微信号' }}</div>
                      <div class="text-base font-extrabold text-slate-900 dark:text-white font-mono select-all">
                        {{ settings.web_contact_wechat || '19577566' }}
                      </div>
                      <div class="text-[11px] text-slate-400 truncate">{{ settings.web_contact_tip || '联系时注明来意' }}</div>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  @click="copyToClipboard(settings.web_contact_wechat || '19577566', '微信号')"
                  class="w-full py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/40 dark:text-emerald-300 text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>📋 复制客服微信号</span>
                </button>
              </div>

              <!-- QQ 交流群卡 -->
              <div class="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shadow-xs flex flex-col justify-between">
                <div>
                  <div class="flex items-center justify-between mb-3">
                    <span class="text-xs font-bold text-sky-700 dark:text-sky-400 flex items-center gap-1.5">
                      <span>🐧</span>
                      <span>{{ settings.web_contact_qq_title || '官方交流 QQ 群' }}</span>
                    </span>
                    <span class="text-[10px] px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/40 text-sky-600 font-medium">交流学习</span>
                  </div>
                  <div class="space-y-1.5 mb-3">
                    <div class="text-xs text-slate-500">官方交流群号</div>
                    <div class="text-xl font-extrabold text-slate-900 dark:text-white font-mono select-all tracking-wide">
                      {{ settings.web_contact_qq_group || '591117073' }}
                    </div>
                    <div class="text-xs text-slate-500 font-mono">
                      客服 QQ: <span class="text-slate-800 dark:text-slate-200 font-medium">{{ settings.web_contact_qq || '19577566' }}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  @click="copyToClipboard(settings.web_contact_qq_group || '591117073', 'QQ群号')"
                  class="w-full py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:hover:bg-sky-900/40 dark:text-sky-300 text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>📋 复制官方交流群号</span>
                </button>
              </div>

              <!-- 邮箱与意见反馈卡 -->
              <div class="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shadow-xs flex flex-col justify-between">
                <div>
                  <div class="flex items-center justify-between mb-3">
                    <span class="text-xs font-bold text-indigo-700 dark:text-indigo-400 flex items-center gap-1.5">
                      <span>📧</span>
                      <span>官方支持与合作邮箱</span>
                    </span>
                    <span class="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 font-medium">商务/版权</span>
                  </div>
                  <div class="space-y-1.5 mb-3">
                    <div class="text-xs text-slate-500">电子邮箱地址</div>
                    <div class="text-sm font-extrabold text-slate-900 dark:text-white font-mono select-all truncate">
                      {{ settings.web_contact_email || settings.contact_email || '19577566@qq.com' }}
                    </div>
                    <div class="text-[11px] text-slate-400">服务时间：周一至周日 09:00 - 21:00</div>
                  </div>
                </div>
                <div class="grid grid-cols-2 gap-2">
                  <a
                    :href="'mailto:' + (settings.web_contact_email || settings.contact_email || '19577566@qq.com')"
                    class="py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/40 dark:text-indigo-300 text-xs font-bold transition text-center no-underline"
                  >
                    发邮件 ↗
                  </a>
                  <RouterLink
                    to="/feedback"
                    class="py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-200 text-xs font-bold transition text-center no-underline"
                  >
                    意见反馈
                  </RouterLink>
                </div>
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
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.3s ease;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
}
</style>