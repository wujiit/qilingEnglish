<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useSystemSettings } from '@/core/composables/useSystemSettings'

const { settings, fetchSettings } = useSystemSettings()

onMounted(() => {
  fetchSettings()
})

const currentYear = computed(() => new Date().getFullYear())

const policeBeianUrl = computed(() => {
  if (settings.value.police_beian_url) {
    return settings.value.police_beian_url
  }
  const code = settings.value.police_beian_code || '50024002000094'
  return `http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=${code}`
})
</script>

<template>
  <footer
    class="app-global-footer pt-8 pb-6 px-4 border-0 border-t border-solid border-slate-200/80 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/60 mt-auto shrink-0 select-none transition-colors"
  >
    <div class="max-w-6xl mx-auto">
      <!-- 网页端专属现代四栏卡片布局 (严格复刻参考设计，100% 后台动态配置，绝不写死) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6 text-left">
        <!-- 第 1 栏：品牌标识与平台使命简介 -->
        <div class="footer-card bg-white dark:bg-slate-800/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/60 shadow-xs flex flex-col justify-between">
          <div>
            <div class="flex items-center gap-2.5 mb-2.5">
              <div class="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white text-xs font-bold shadow-xs shrink-0">
                <span>🐱</span>
              </div>
              <span class="text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
                {{ settings.site_name || '记词猫' }}
              </span>
            </div>
            <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed m-0">
              {{ settings.web_footer_brand_desc || '汇聚全球优质外语词库与原声语料，提供全键盘沉浸式单词跟打、肌肉记忆抗遗忘与双语伴读精读，打造纯净、高效、极简的一站式语言学习平台。' }}
            </p>
          </div>
          <div class="text-[11px] text-slate-400 dark:text-slate-500 mt-4">
            {{ settings.site_subtitle || '双语肌肉记忆跟打平台' }}
          </div>
        </div>

        <!-- 第 2 栏：服务说明与五大合规专页直达链接 -->
        <div class="footer-card bg-white dark:bg-slate-800/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/60 shadow-xs">
          <div class="text-emerald-700 dark:text-emerald-400 font-bold text-sm mb-3 flex items-center gap-1.5">
            <span>{{ settings.web_footer_col2_title || '服务说明' }}</span>
          </div>
          <div class="flex flex-col space-y-2 text-xs">
            <RouterLink
              to="/help"
              class="text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:underline transition-colors no-underline font-medium inline-block"
            >
              新手帮助与常见问题
            </RouterLink>
            <RouterLink
              to="/terms"
              class="text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:underline transition-colors no-underline font-medium inline-block"
            >
              服务条款
            </RouterLink>
            <RouterLink
              to="/privacy"
              class="text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:underline transition-colors no-underline font-medium inline-block"
            >
              隐私政策
            </RouterLink>
            <RouterLink
              to="/copyright"
              class="text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:underline transition-colors no-underline font-medium inline-block"
            >
              版权声明
            </RouterLink>
            <RouterLink
              to="/about"
              class="text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:underline transition-colors no-underline font-medium inline-block"
            >
              关于我们
            </RouterLink>
            <RouterLink
              to="/contact"
              class="text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:underline transition-colors no-underline font-medium inline-block"
            >
              联系我们
            </RouterLink>
            <a
              v-if="settings.github_url || settings.web_opensource_url"
              :href="settings.github_url || settings.web_opensource_url"
              target="_blank"
              rel="noopener noreferrer"
              class="text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:underline transition-colors no-underline font-medium inline-flex items-center gap-1 pt-0.5"
            >
              <span>{{ settings.web_opensource_title || 'GitHub 开源项目' }}</span>
              <span class="text-[10px] opacity-70">↗</span>
            </a>
          </div>
        </div>

        <!-- 第 3 栏：微信客服卡片 (带二维码与微信号) -->
        <div class="footer-card bg-white dark:bg-slate-800/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/60 shadow-xs">
          <div class="text-emerald-700 dark:text-emerald-400 font-bold text-sm mb-3">
            {{ settings.web_contact_wechat_title || '微信客服' }}
          </div>
          <div class="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80 flex items-center gap-3">
            <div class="w-14 h-14 bg-white dark:bg-slate-800 rounded-lg p-1 border border-slate-200 dark:border-slate-700 shrink-0 flex items-center justify-center overflow-hidden">
              <img
                v-if="settings.web_contact_qrcode"
                :src="settings.web_contact_qrcode"
                class="w-full h-full object-contain"
                alt="微信客服二维码"
              >
              <div v-else class="w-full h-full bg-emerald-50 dark:bg-emerald-950/40 rounded flex items-center justify-center text-emerald-600 text-lg">
                💬
              </div>
            </div>
            <div class="min-w-0">
              <div class="text-xs font-bold text-slate-700 dark:text-slate-300 truncate">
                {{ settings.web_contact_wechat_subtitle || '微信客服' }}
              </div>
              <div class="text-sm font-extrabold text-slate-900 dark:text-white font-mono mt-0.5 tracking-tight select-all">
                {{ settings.web_contact_wechat || '19577566' }}
              </div>
              <div class="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                {{ settings.web_contact_tip || '联系时注明来意' }}
              </div>
            </div>
          </div>
        </div>

        <!-- 第 4 栏：官方交流 QQ 群与支持邮箱 -->
        <div class="footer-card bg-white dark:bg-slate-800/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/60 shadow-xs">
          <div class="text-emerald-700 dark:text-emerald-400 font-bold text-sm mb-3">
            {{ settings.web_contact_qq_title || '交流 QQ 群' }}
          </div>
          <div class="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <div class="text-[11px] text-slate-400 dark:text-slate-500 font-medium">官方交流群</div>
            <div class="text-base font-extrabold text-slate-900 dark:text-white font-mono tracking-wide select-all">
              {{ settings.web_contact_qq_group || '591117073' }}
            </div>
            <div class="text-xs text-slate-600 dark:text-slate-400 font-mono pt-1">
              客服 QQ: <span class="select-all text-slate-800 dark:text-slate-200 font-medium">{{ settings.web_contact_qq || '19577566' }}</span>
            </div>
            <div class="text-xs text-slate-600 dark:text-slate-400 font-mono truncate">
              邮箱: <span class="select-all text-slate-800 dark:text-slate-200 font-medium">{{ settings.web_contact_email || settings.contact_email || '19577566@qq.com' }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 底部版权、ICP 备案与公安网安备 -->
      <div class="border-0 border-t border-solid border-slate-200/60 dark:border-slate-800/60 pt-4 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-2 text-center text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
        <span class="font-medium text-slate-700 dark:text-slate-300">
          © 2024-{{ currentYear }} {{ settings.site_name || '记词猫' }} · 保留所有权利
        </span>

        <!-- 分隔符 -->
        <span class="opacity-30 text-slate-400 dark:text-slate-600">·</span>

        <!-- 公安网安备 -->
        <a
          v-if="settings.police_beian"
          :href="policeBeianUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1.5 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors no-underline text-inherit group cursor-pointer"
          title="全国公安机关互联网站安全管理服务平台备案查询"
        >
          <img
            src="/police-badge.png"
            class="w-4 h-4 inline-block align-middle shrink-0 group-hover:scale-105 transition-transform"
            alt="公安网安备"
            loading="lazy"
            decoding="async"
          >
          <span class="group-hover:underline underline-offset-2">{{ settings.police_beian }}</span>
        </a>

        <!-- 分隔符 -->
        <span v-if="settings.police_beian && settings.icp_beian" class="opacity-30 text-slate-400 dark:text-slate-600">·</span>

        <!-- 工信部 ICP 备案 -->
        <a
          v-if="settings.icp_beian"
          :href="settings.icp_beian_url || 'https://beian.miit.gov.cn/'"
          target="_blank"
          rel="noopener noreferrer"
          class="hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline underline-offset-2 transition-colors no-underline text-inherit cursor-pointer"
          title="工信部域名信息备案管理系统查询"
        >
          <span>ICP备案: {{ settings.icp_beian }}</span>
        </a>

        <!-- 开源项目 / 代码仓库链接 (GitHub / Gitee) -->
        <template v-if="settings.github_url || settings.web_opensource_url">
          <span class="opacity-30 text-slate-400 dark:text-slate-600">·</span>
          <a
            :href="settings.github_url || settings.web_opensource_url"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1.5 hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline underline-offset-2 transition-colors no-underline text-inherit cursor-pointer group"
            :title="settings.web_opensource_title || '开源代码仓库'"
          >
            <svg class="w-3.5 h-3.5 fill-current shrink-0 group-hover:scale-110 transition-transform" viewBox="0 0 24 24" aria-hidden="true">
              <path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
            </svg>
            <span class="group-hover:underline underline-offset-2">{{ settings.web_opensource_title || 'GitHub 开源项目' }}</span>
          </a>
        </template>

        <!-- 底部自定义附加标语 / 提示文案 -->
        <template v-if="settings.web_footer_extra_tip">
          <span class="opacity-30 text-slate-400 dark:text-slate-600">·</span>
          <span class="text-slate-600 dark:text-slate-300 font-medium">{{ settings.web_footer_extra_tip }}</span>
        </template>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.app-global-footer a {
  text-decoration: none;
}
.footer-card {
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.footer-card:hover {
  transform: translateY(-1px);
}
</style>