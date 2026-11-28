<script setup lang="ts">
import { ref, computed } from 'vue'
import { BasePage, Toast } from '@/base'
import { APP_NAME, Origin } from '@/core/config/env.ts'
import { useUserStore } from '@/core/stores/user'
import { useSystemSettings } from '@/core/composables/useSystemSettings'
import SlideVerify from '@/components/common/SlideVerify.vue'

const route = useRoute()
const userStore = useUserStore()
const { settings: systemSettings } = useSystemSettings()

const title = APP_NAME + ' — 用户意见与建议反馈'
useSeoMeta({
  title: title,
  description: '欢迎向记词猫提交您的宝贵建议、功能需求或问题反馈。',
  ogTitle: title,
  ogDescription: '欢迎向记词猫提交您的宝贵建议、功能需求或问题反馈。',
  ogUrl: Origin + route.fullPath,
})

const feedbackType = ref('suggestion')
const feedbackContent = ref('')
const feedbackContact = ref('')
const captchaToken = ref('')
const isSubmitting = ref(false)
const isSubmitted = ref(false)
const slideVerifyRef = ref<any>(null)

const feedbackTypes = computed(() => {
  if (Array.isArray(systemSettings.value.feedback_types) && systemSettings.value.feedback_types.length > 0) {
    return systemSettings.value.feedback_types
  }
  return [
    { value: 'suggestion', label: '💡 功能建议', placeholder: '请详细描述您期望新增的功能、改进建议或用户体验优化想法...' },
    { value: 'content_correction', label: '📖 词库/读物勘误', placeholder: '请提供有误的词目、例句或篇章名称，以及您认为更准确的译文或音标...' },
    { value: 'bug_report', label: '🛠️ 系统故障', placeholder: '请描述偶现或必现的异常现象、触发步骤，以便我们快速为您定位排查...' },
    { value: 'other', label: '💬 其它反馈', placeholder: '欢迎畅所欲言，我们的运营团队会认真审阅每一条反馈...' },
  ]
})

const currentPlaceholder = computed(() => {
  const found = feedbackTypes.value.find(t => t.value === feedbackType.value)
  return found?.placeholder || '请在此详细描述您遇到的问题、建议或反馈内容，不少于 5 个字...'
})

async function submitFeedback() {
  const content = feedbackContent.value.trim()
  if (!content) {
    Toast.error('请输入详细的反馈内容')
    return
  }
  if (content.length < 5) {
    Toast.error('反馈内容请至少输入 5 个字，以便我们准确理解')
    return
  }

  // 必须完成滑块人机安全验证
  if (!captchaToken.value) {
    Toast.error('请先按住滑块拖动到最右边完成安全验证')
    return
  }

  isSubmitting.value = true
  try {
    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        user_id: userStore.userInfo?.id || null,
        type: feedbackType.value,
        content: content,
        contact: feedbackContact.value.trim(),
        captcha_token: captchaToken.value,
      }),
    })
    const data = await res.json()
    if (res.ok && data.code === 200) {
      isSubmitted.value = true
      feedbackContent.value = ''
      feedbackContact.value = ''
      captchaToken.value = ''
      Toast.success('反馈提交成功！感谢您的宝贵建议！')
    } else {
      Toast.error(data.message || '提交失败，请稍后重试')
      if (slideVerifyRef.value) {
        slideVerifyRef.value.reset()
      }
    }
  } catch (err: any) {
    Toast.error('网络请求异常，请检查服务器连接')
    if (slideVerifyRef.value) {
      slideVerifyRef.value.reset()
    }
  } finally {
    isSubmitting.value = false
  }
}

function resetForm() {
  isSubmitted.value = false
  feedbackContent.value = ''
  feedbackContact.value = ''
  captchaToken.value = ''
  if (slideVerifyRef.value) {
    slideVerifyRef.value.reset()
  }
}
</script>

<template>
  <BasePage>
    <div class="center py-6 px-4">
      <div class="card-white w-full max-w-2xl p-6 md:p-10 rounded-2xl shadow-sm border border-slate-200/80 dark:border-white/10 dark:bg-slate-900">
        
        <!-- 顶部标题 -->
        <div class="mb-8 text-center">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-semibold mb-2">
            <span>💬</span>
            <span>{{ $t('feedback_banner_tag') }}</span>
          </div>
          <h1 class="text-2xl md:text-3xl font-bold text-slate-800 dark:text-white m-0">
            {{ $t('feedback_title') }}
          </h1>
          <p class="text-xs md:text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-lg mx-auto">
            {{ $t('feedback_desc') }}
          </p>
        </div>

        <!-- 提交成功后反馈 -->
        <div v-if="isSubmitted" class="text-center py-10 animate-fade-in">
          <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-3xl">
            ✓
          </div>
          <h2 class="text-xl font-bold text-slate-800 dark:text-white mb-2">
            {{ $t('feedback_success') }}
          </h2>
          <p class="text-xs md:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-6">
            我们已收到您的反馈，官方团队会认真阅读并评估您的每一条建议。
          </p>
          <div class="flex justify-center gap-3">
            <button
              @click="resetForm"
              class="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
            >
              再次提交一条
            </button>
            <NuxtLink
              to="/"
              class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white no-underline transition"
            >
              返回背单词首页
            </NuxtLink>
          </div>
        </div>

        <!-- 反馈表单 -->
        <form v-else class="space-y-6" @submit.prevent="submitFeedback">
          <!-- 反馈类型选择 -->
          <div>
            <label class="block text-xs md:text-sm font-bold text-slate-700 dark:text-slate-200 mb-2.5">
              1. {{ $t('feedback_type') }} <span class="text-rose-500">*</span>
            </label>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div
                v-for="t in feedbackTypes"
                :key="t.value"
                @click="feedbackType = t.value"
                class="p-3.5 rounded-xl border text-center cursor-pointer transition select-none flex flex-col justify-center items-center gap-1.5"
                :class="[
                  feedbackType === t.value
                    ? 'border-indigo-600 bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-bold ring-2 ring-indigo-500/25 shadow-xs'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-600 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-2xs'
                ]"
              >
                <div class="text-xs md:text-sm font-semibold tracking-tight">{{ t.label || (t.i18nKey ? $t(t.i18nKey) : t.value) }}</div>
              </div>
            </div>
          </div>

          <!-- 反馈详细内容 -->
          <div>
            <label class="block text-xs md:text-sm font-bold text-slate-700 dark:text-slate-200 mb-2">
              2. {{ $t('feedback_content') }} <span class="text-rose-500">*</span>
            </label>
            <textarea
              v-model="feedbackContent"
              rows="5"
              class="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 text-sm leading-relaxed transition shadow-2xs"
              :placeholder="currentPlaceholder"
              required
            ></textarea>
            <div class="text-[11px] text-slate-400 text-right mt-1 font-mono">
              {{ feedbackContent.length }} 字
            </div>
          </div>

          <!-- 联系方式 -->
          <div>
            <label class="block text-xs md:text-sm font-bold text-slate-700 dark:text-slate-200 mb-2">
              3. {{ $t('feedback_contact') }}
            </label>
            <input
              v-model="feedbackContact"
              type="text"
              class="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 text-sm transition shadow-2xs"
              placeholder="微信 / 手机号 / 邮箱"
            />
          </div>

          <!-- 4. 滑块安全人机验证 (防止恶意脚本灌水与刷垃圾反馈) -->
          <div>
            <label class="block text-xs md:text-sm font-bold text-slate-700 dark:text-slate-200 mb-2">
              4. 安全验证 <span class="text-rose-500">*</span>
            </label>
            <SlideVerify
              ref="slideVerifyRef"
              v-model="captchaToken"
              @fail="(msg) => Toast.error(msg)"
            />
          </div>

          <!-- 提交按钮 -->
          <div class="pt-2">
            <button
              type="submit"
              :disabled="isSubmitting || !captchaToken"
              class="w-full py-3.5 rounded-xl font-bold text-sm transition-all duration-200 flex items-center justify-center gap-2 border-none"
              :class="[
                !captchaToken || isSubmitting
                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed shadow-none'
                  : 'bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] text-white shadow-lg shadow-indigo-600/30 cursor-pointer'
              ]"
            >
              <svg v-if="isSubmitting" class="w-4 h-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
              </svg>
              <span v-if="!captchaToken" class="text-xs font-normal">（拖动滑块验证后解锁提交）</span>
              <span>{{ isSubmitting ? '正在提交...' : $t('feedback_submit') }}</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  </BasePage>
</template>
