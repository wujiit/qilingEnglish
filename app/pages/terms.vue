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

const pageTitle = computed(() => `${settings.value.site_name || APP_NAME} — 服务条款与免责声明`)
const pageDesc = computed(() => `${settings.value.site_name || APP_NAME} 用户使用协议、知识产权保护规范与免责声明`)

useSeoMeta({
  title: pageTitle.value,
  description: pageDesc.value,
  ogTitle: pageTitle.value,
  ogDescription: pageDesc.value,
  ogUrl: Origin + route.fullPath,
  twitterTitle: pageTitle.value,
  twitterDescription: pageDesc.value,
})

const defaultTermsText = `【一、协议接纳与服务范围】
欢迎访问记词猫！本《服务条款与免责声明》（以下简称“本协议”）是您与记词猫平台之间就使用本平台服务所达成的法律契约。当您访问、浏览或注册使用本平台即代表您已充分阅读并完全同意本协议的所有条款。

【二、用户行为规范】
1. 用户在平台内进行打字跟打、词库学习与评论互动时，必须遵守国家相关法律法规。
2. 严禁利用任何自动化脚本、外挂软件或技术漏洞干扰平台的正常运行或刷取打卡数据。
3. 用户自行导入的自定义词库仅供个人离线学习使用，用户须确保享有合法权利，不得上传含有违法违规或侵犯第三方合法知识产权的内容。

【三、账号安全与管理】
1. 用户应当妥善保管个人账号及登录密码，不得将账号出借、转让或与他人共用。
2. 凡使用该账号进行的各项操作与练习数据，均视为用户本人的行为，由此产生的后果由用户自行承担。

【四、免责声明】
1. 本平台提供的词汇释义、双语例句、语法解析及发音音频均尽可能核实校对，但仅作为外语学习辅助参考，不作为官方考试考评或法律依据。
2. 因不可抗力、服务器维护、网络运营商故障或第三方 API 响应波动导致的偶发性服务中断，平台将全力抢修，但不承担间接赔偿责任。

【五、协议更新与终止】
平台有权根据业务发展及法律法规适时修订本条款，修改后的内容将在网页端公示即生效。如您继续使用本平台，视为已接受更新后的协议。`
</script>

<template>
  <BasePage>
    <div class="max-w-5xl mx-auto py-8 px-4">
      <LegalNav />

      <div class="card-white p-6 md:p-10 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800/80">
        <LegalContent
          tag="法律契约 / Terms of Service"
          :title="`${settings.site_name || '记词猫'} · 服务条款与免责声明`"
          subtitle="请仔细阅读本使用协议，了解您在平台学习与使用各项功能时的权利、义务与免责条款"
          :content="settings.web_content_terms"
          :fallback-content="defaultTermsText"
        >
          <template #bottom>
            <div class="mt-8 pt-6 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <div>
                <span>生效与更新日期：2024年10月（随平台业务与国家法规持续更新）</span>
              </div>
              <div class="flex items-center gap-3">
                <RouterLink to="/privacy" class="text-emerald-600 dark:text-emerald-400 hover:underline">
                  阅读《隐私政策》
                </RouterLink>
                <span>·</span>
                <RouterLink to="/contact" class="text-emerald-600 dark:text-emerald-400 hover:underline">
                  客服咨询通道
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