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

const pageTitle = computed(() => `${settings.value.site_name || APP_NAME} — 隐私政策与个人信息保护指引`)
const pageDesc = computed(() => `${settings.value.site_name || APP_NAME} 个人信息收集、存储安全、本地缓存与隐私保护承诺`)

useSeoMeta({
  title: pageTitle.value,
  description: pageDesc.value,
  ogTitle: pageTitle.value,
  ogDescription: pageDesc.value,
  ogUrl: Origin + route.fullPath,
  twitterTitle: pageTitle.value,
  twitterDescription: pageDesc.value,
})

const defaultPrivacyText = `【引言与承诺】
记词猫非常重视用户的个人隐私与信息安全。本《隐私政策与个人信息保护指引》旨在向您清晰说明我们如何收集、使用、存储及保护您的个人信息，以及您所享有的相关权利。

【一、我们收集的信息范围】
1. 账号注册与登录：当您注册账号时，我们会收集您的用户名、邮箱地址及加密后的密码散列值，用于身份验证与账号找回。
2. 学习进度与练习记录：为了向您提供艾宾浩斯抗遗忘复习、错词攻坚及打卡成就统计服务，系统会记录您的背词进度、击键速度（WPM）、正确率及错词记录。
3. 设备本地存储（IndexedDB / LocalStorage）：为了提升跟打性能与离线可用性，您的自定义词库、键盘音效设置、明暗主题偏好均保存在您的本地浏览器中。

【二、我们如何使用您的信息】
1. 仅用于向您提供和优化跟打学习、进度分析及错词复习功能。
2. 严禁且绝不会将您的个人身份信息出售、出租或非法共享给任何商业广告公司或第三方机构。

【三、信息存储与安全保护措施】
1. 全站采用 SSL/TLS (HTTPS) 高强度加密传输，杜绝网络嗅探与中间人攻击。
2. 用户密码采用业界标准不可逆哈希加盐算法加密存储，即使数据库运维人员也无法获取您的明文密码。
3. 系统设有严格的数据库访问权限控制与定期安全审计机制。

【四、您的个人信息权利】
1. 您有权随时在「用户中心」查阅、修改您的个人资料及学习偏好。
2. 您有权导出个人错词本或自主清空本地练习缓存。
3. 如需彻底注销账号并删除所有云端学习记录，可联系客服支持，我们将在核实身份后及时处理。`
</script>

<template>
  <BasePage>
    <div class="max-w-5xl mx-auto py-8 px-4">
      <LegalNav />

      <div class="card-white p-6 md:p-10 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800/80">
        <LegalContent
          tag="个人信息保护 / Privacy Policy"
          :title="`${settings.site_name || '记词猫'} · 隐私政策与个人信息保护指引`"
          subtitle="我们致力于保护您的个人数据隐私，恪守最小必要原则，杜绝商业窥探与数据滥用"
          :content="settings.web_content_privacy"
          :fallback-content="defaultPrivacyText"
        >
          <!-- 顶部安全特性小卡片 -->
          <template #top>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 my-6">
              <div class="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-500/20 text-center">
                <div class="text-2xl mb-1">🔐</div>
                <div class="text-xs font-bold text-slate-800 dark:text-slate-200">传输加密</div>
                <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">全站 HTTPS / TLS 高强度加密通道</div>
              </div>
              <div class="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-500/20 text-center">
                <div class="text-2xl mb-1">🛡️</div>
                <div class="text-xs font-bold text-slate-800 dark:text-slate-200">零第三方画像</div>
                <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">绝无商业广告跟踪与数据售卖行为</div>
              </div>
              <div class="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-500/20 text-center">
                <div class="text-2xl mb-1">💾</div>
                <div class="text-xs font-bold text-slate-800 dark:text-slate-200">本地存储优先</div>
                <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">练习音频与偏好存储于设备 IndexedDB</div>
              </div>
            </div>
          </template>

          <template #bottom>
            <div class="mt-8 pt-6 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <div>
                <span>版本号：v2.5 · 适用对象：全体记词猫 Web 端注册与访客用户</span>
              </div>
              <div class="flex items-center gap-3">
                <RouterLink to="/terms" class="text-emerald-600 dark:text-emerald-400 hover:underline">
                  阅读《服务条款》
                </RouterLink>
                <span>·</span>
                <RouterLink to="/contact" class="text-emerald-600 dark:text-emerald-400 hover:underline">
                  隐私问题反馈
                </RouterLink>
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