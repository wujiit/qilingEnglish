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

const pageTitle = computed(() => `${settings.value.site_name || APP_NAME} — 版权声明与开源鸣谢`)
const pageDesc = computed(() => `${settings.value.site_name || APP_NAME} 知识产权声明、开源协议鸣谢与侵权投诉通道`)

useSeoMeta({
  title: pageTitle.value,
  description: pageDesc.value,
  ogTitle: pageTitle.value,
  ogDescription: pageDesc.value,
  ogUrl: Origin + route.fullPath,
  twitterTitle: pageTitle.value,
  twitterDescription: pageDesc.value,
})

const defaultCopyrightText = `【一、平台原创知识产权声明】
1. 记词猫平台的软件架构、特色功能设计、UI 视觉设计、四色切片语法解析体系、平台商标及相关图形标识，均受中华人民共和国著作权法、商标法及相关知识产权法规的保护。
2. 未经平台明确许可，任何单位或个人不得对本平台的专有界面、交互设计或特色数据进行商业抄袭、恶意爬取或盗用。

【二、开源生态鸣谢与致敬】
记词猫积极拥抱开源与技术共享，在此向相关开源项目致以诚挚敬意：
1. TypeWords 开源项目（作者：zyronon）：本平台网页端键盘跟打练习功能使用了 TypeWords 开源项目的优秀前端代码，在此向原作者致以诚挚感谢。
2. ECDICT 开源词典：提供了丰富详实的开源英汉释义数据底座。

【三、用户导入词库的版权约定】
1. 本平台支持用户导入自定义词库（JSON / 文本），该类内容仅保存在用户本地浏览器或经授权的私有存储空间，版权归原作者所有。
2. 用户导入词库时需承诺不侵犯他人的著作权。因用户个人违规上传受版权保护的内容而引起的纠纷，由上传者自行承担全部法律后果。

【四、知识产权侵权投诉通道】
若任何权利人认为本站收录的某项词表、例句或音频涉嫌侵犯其合法权益，请将权属证明材料发送至我们的官方侵权投诉邮箱（19577566@qq.com）。我们将在核实后 48 小时内依法采取下架、屏蔽或断开链接等必要措施。`
</script>

<template>
  <BasePage>
    <div class="max-w-5xl mx-auto py-8 px-4">
      <LegalNav />

      <div class="card-white p-6 md:p-10 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800/80">
        <LegalContent
          tag="知识产权与合规 / Copyright & Open Source"
          :title="`${settings.site_name || '记词猫'} · 版权声明与开源鸣谢`"
          subtitle="尊重知识产权，拥抱开源共享，规范合法使用，携手维护健康的在线学习生态"
          :content="settings.web_content_copyright"
          :fallback-content="defaultCopyrightText"
        >
          <!-- 投诉与快速反馈卡片 -->
          <template #bottom>
            <div class="mt-8 p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <div class="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2 mb-2">
                <span>🛡️</span>
                <span>侵权投诉与绿色申诉通道</span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed m-0 mb-3">
                若权利人认为本站收录的某项词表、例句或音频涉嫌侵犯其合法权益，请将包含权属证明材料、被侵权内容具体链接及有效身份证明的邮件发送至下方邮箱，我们将优先在 48 小时内完成核实并采取相应保护措施。
              </p>
              <div class="flex flex-wrap items-center gap-3 text-xs">
                <div class="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-slate-700 dark:text-slate-300">
                  侵权处理专线：<span class="text-emerald-600 dark:text-emerald-400 font-bold">{{ settings.web_contact_email || settings.contact_email || '19577566@qq.com' }}</span>
                </div>
                <div class="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-slate-700 dark:text-slate-300">
                  响应时效：48 小时内紧急处理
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
</style>