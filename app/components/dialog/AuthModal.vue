<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'
import { Toast } from '@/base'
import { useUserStore } from '@/core/stores/user'
import { useAccountSync } from '@/core/composables/useAccountSync'
import SlideVerify from '@/components/common/SlideVerify.vue'

const userStore = useUserStore()
const accountSync = useAccountSync()

// 视图模式：'login' | 'register' | 'forgot'
type ViewMode = 'login' | 'register' | 'forgot'
const viewMode = ref<ViewMode>('login')

const loading = ref(false)
const errorMessage = ref('')
const registerCaptchaToken = ref('')
const slideVerifyRef = ref<any>(null)

// 注册/登录表单
const form = ref({
  username: '',
  password: '',
  nickname: '',
  email: '',
  security_question: '',
  security_answer: '',
})

// 是否展开密保问题选填区域
const showSecurityQuestionSetting = ref(false)

// 预设安全密保问题清单（保护隐私、趣味易记、避免个人敏感信息泄露）
const presetQuestions = [
  '您出生在哪个城市？',
  '您最喜欢的一道美食是？',
  '您最向往的旅游城市是？',
  '您最喜欢的一部电影或书籍是？',
  '您最喜欢的一首歌是？',
  '您拥有的第一只宠物名字？',
  '您童年最喜欢的动画片？',
]

// 用户名严格规则实时校验：只能是数字、字母或数字+字母组合，不能用中文
const usernameValidationError = computed(() => {
  if (viewMode.value !== 'register') return ''
  const u = form.value.username.trim()
  if (!u) return ''
  // 检查是否包含中文字符
  if (/[\u4e00-\u9fa5]/.test(u)) {
    return '用户名不可使用中文！仅支持 3-32 位英文字母与数字组合，中文请填写在下方“个性昵称”中。'
  }
  // 检查非法字符（空格、标点、特殊符号）
  if (!/^[a-zA-Z0-9]+$/.test(u)) {
    return '用户名仅支持英文字母(A-Z/a-z)和数字(0-9)，不能包含空格或特殊符号。'
  }
  if (u.length < 3 || u.length > 32) {
    return '用户名长度须在 3-32 位之间。'
  }
  return ''
})

// 邮箱格式简单校验
const emailValidationError = computed(() => {
  if (viewMode.value !== 'register') return ''
  const em = form.value.email.trim()
  if (!em) return ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
    return '邮箱格式不正确，如不需要可留空。'
  }
  return ''
})

// 密保答案校验
const securityAnswerError = computed(() => {
  if (viewMode.value !== 'register') return ''
  if (form.value.security_question && !form.value.security_answer.trim()) {
    return '您已选择密保问题，请填写密保答案。'
  }
  if (form.value.security_answer.trim() && !form.value.security_question) {
    return '请先选择上方的密保问题。'
  }
  return ''
})

// 注册安全前置校验：用户名合法、密码至少 6 位、密保配对合法后方可解锁拖动滑块
const isFormReady = computed(() => {
  if (viewMode.value === 'login') return true
  const u = form.value.username.trim()
  const p = form.value.password.trim()
  if (!u || usernameValidationError.value || u.length < 3 || p.length < 6) {
    return false
  }
  if (emailValidationError.value) {
    return false
  }
  if (securityAnswerError.value) {
    return false
  }
  return true
})

const formValidationTip = computed(() => {
  const u = form.value.username.trim()
  const p = form.value.password.trim()
  if (!u) return '请先输入 3-32 位英文字母/数字用户名'
  if (usernameValidationError.value) return usernameValidationError.value
  if (!p) return '请先输入至少 6 位登录密码'
  if (p.length < 6) return '登录密码长度至少需要 6 位'
  if (emailValidationError.value) return emailValidationError.value
  if (securityAnswerError.value) return securityAnswerError.value
  return '请按住滑块，拖动到最右边完成安全验证'
})

// 用户修改了注册核心凭证后重置滑块验证
watch(
  () => [form.value.username, form.value.password, form.value.security_question, form.value.security_answer],
  () => {
    if (registerCaptchaToken.value) {
      registerCaptchaToken.value = ''
      if (slideVerifyRef.value) {
        slideVerifyRef.value.reset()
      }
    }
  }
)

// 响应弹窗唤起与初始选项卡
watch(
  () => userStore.showAuthModal,
  async val => {
    if (val) {
      // 动态核验后台是否开放网页端新用户注册
      try {
        const res = await fetch('/api/system/settings')
        const data = await res.json()
        if (data.code === 200 && data.data && data.data.web_registration_enabled !== undefined) {
          userStore.webRegistrationEnabled = data.data.web_registration_enabled !== false
        }
      } catch (e) {}

      viewMode.value = (userStore.authTab === 'register' && userStore.webRegistrationEnabled) ? 'register' : 'login'
      errorMessage.value = ''
      registerCaptchaToken.value = ''
      form.value.password = ''
      resetForgotState()
      if (slideVerifyRef.value) {
        slideVerifyRef.value.reset()
      }
    }
  }
)

function switchTab(mode: ViewMode) {
  viewMode.value = mode
  errorMessage.value = ''
  registerCaptchaToken.value = ''
  if (mode === 'forgot') {
    resetForgotState()
  }
  if (slideVerifyRef.value) {
    slideVerifyRef.value.reset()
  }
}

// ---------------------------
// 忘记密码找回流程状态
// ---------------------------
const forgotStep = ref<1 | 2 | 3>(1) // 1: 查询账号找回方式, 2: 验证身份, 3: 设置新密码
const forgotAccount = ref('')
const forgotLoading = ref(false)
const forgotError = ref('')

const resetMethods = ref<{
  username: string
  has_email: boolean
  masked_email: string
  has_question: boolean
  security_question: string
  has_wechat: boolean
  can_human_appeal: boolean
} | null>(null)

// 身份验证手段: 'question' | 'email' | 'manual'
const activeVerifyMethod = ref<'question' | 'email' | 'manual'>('question')
const forgotSecurityAnswer = ref('')
const forgotEmailCode = ref('')
const emailCountdown = ref(0)
let emailCountdownTimer: any = null

// 重置密码凭证
const resetToken = ref('')
const newPassword = ref('')
const confirmNewPassword = ref('')

function resetForgotState() {
  forgotStep.value = 1
  forgotAccount.value = ''
  forgotLoading.value = false
  forgotError.value = ''
  resetMethods.value = null
  activeVerifyMethod.value = 'question'
  forgotSecurityAnswer.value = ''
  forgotEmailCode.value = ''
  resetToken.value = ''
  newPassword.value = ''
  confirmNewPassword.value = ''
  if (emailCountdownTimer) {
    clearInterval(emailCountdownTimer)
    emailCountdownTimer = null
  }
  emailCountdown.value = 0
}

onUnmounted(() => {
  if (emailCountdownTimer) {
    clearInterval(emailCountdownTimer)
  }
})

// 找回密码 Step 1: 查询可用找回方式
async function handleCheckResetMethods() {
  const acc = forgotAccount.value.trim()
  if (!acc) {
    forgotError.value = '请输入需要找回密码的用户名或绑定邮箱'
    return
  }

  forgotLoading.value = true
  forgotError.value = ''

  try {
    const res = await fetch('/api/auth/reset/check-methods', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account: acc }),
    })
    const data = await res.json()
    if (data.code === 200 && data.data) {
      resetMethods.value = data.data
      forgotStep.value = 2
      // 智能选中最合适的验证方式
      if (data.data.has_question) {
        activeVerifyMethod.value = 'question'
      } else if (data.data.has_email) {
        activeVerifyMethod.value = 'email'
      } else {
        activeVerifyMethod.value = 'manual'
      }
    } else {
      forgotError.value = data.message || '未找到该账号，请确认用户名输入是否正确'
    }
  } catch (err: any) {
    forgotError.value = '网络请求失败，请稍后重试: ' + err.message
  } finally {
    forgotLoading.value = false
  }
}

// 找回密码 Step 2-A: 验证密保
async function handleVerifyQuestion() {
  const ans = forgotSecurityAnswer.value.trim()
  if (!ans) {
    forgotError.value = '请输入密保问题的答案'
    return
  }

  forgotLoading.value = true
  forgotError.value = ''

  try {
    const res = await fetch('/api/auth/reset/verify-question', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        account: resetMethods.value?.username || forgotAccount.value.trim(),
        answer: ans,
      }),
    })
    const data = await res.json()
    if (data.code === 200 && data.data?.reset_token) {
      resetToken.value = data.data.reset_token
      forgotStep.value = 3
      forgotError.value = ''
      Toast.success('密保验证通过！请设置新密码')
    } else {
      forgotError.value = data.message || '密保答案不正确，请重新输入'
    }
  } catch (err: any) {
    forgotError.value = '验证失败: ' + err.message
  } finally {
    forgotLoading.value = false
  }
}

// 找回密码 Step 2-B: 发送邮箱验证码
async function handleSendEmailCode() {
  if (emailCountdown.value > 0) return

  forgotLoading.value = true
  forgotError.value = ''

  try {
    const res = await fetch('/api/auth/reset/send-email-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        account: resetMethods.value?.username || forgotAccount.value.trim(),
      }),
    })
    const data = await res.json()
    if (data.code === 200) {
      Toast.success('验证码已发送至您的绑定邮箱')
      emailCountdown.value = 60
      if (emailCountdownTimer) clearInterval(emailCountdownTimer)
      emailCountdownTimer = setInterval(() => {
        emailCountdown.value--
        if (emailCountdown.value <= 0) {
          clearInterval(emailCountdownTimer)
          emailCountdownTimer = null
        }
      }, 1000)
    } else {
      forgotError.value = data.message || '验证码发送失败，请稍后重试'
    }
  } catch (err: any) {
    forgotError.value = '发送请求失败: ' + err.message
  } finally {
    forgotLoading.value = false
  }
}

// 找回密码 Step 2-B: 验证邮箱验证码
async function handleVerifyEmailCode() {
  const code = forgotEmailCode.value.trim()
  if (!code || code.length !== 6) {
    forgotError.value = '请输入 6 位邮箱验证码'
    return
  }

  forgotLoading.value = true
  forgotError.value = ''

  try {
    const res = await fetch('/api/auth/reset/verify-email-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        account: resetMethods.value?.username || forgotAccount.value.trim(),
        code: code,
      }),
    })
    const data = await res.json()
    if (data.code === 200 && data.data?.reset_token) {
      resetToken.value = data.data.reset_token
      forgotStep.value = 3
      forgotError.value = ''
      Toast.success('邮箱核验通过！请设置新密码')
    } else {
      forgotError.value = data.message || '验证码无效或已过期'
    }
  } catch (err: any) {
    forgotError.value = '核验失败: ' + err.message
  } finally {
    forgotLoading.value = false
  }
}

// 找回密码 Step 3: 提交新密码
async function handleSetNewPassword() {
  const p1 = newPassword.value.trim()
  const p2 = confirmNewPassword.value.trim()

  if (!p1 || p1.length < 6) {
    forgotError.value = '新密码长度至少需要 6 位'
    return
  }
  if (p1 !== p2) {
    forgotError.value = '两次输入的新密码不一致，请仔细核对'
    return
  }
  if (!resetToken.value) {
    forgotError.value = '重置凭证已失效，请重新发起验证'
    forgotStep.value = 1
    return
  }

  forgotLoading.value = true
  forgotError.value = ''

  try {
    const res = await fetch('/api/auth/reset/set-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reset_token: resetToken.value,
        new_password: p1,
      }),
    })
    const data = await res.json()
    if (data.code === 200) {
      Toast.success('密码重置成功！请使用新密码登录')
      const resetUser = resetMethods.value?.username || forgotAccount.value.trim()
      switchTab('login')
      form.value.username = resetUser
      form.value.password = ''
    } else {
      forgotError.value = data.message || '重置失败，请重试'
    }
  } catch (err: any) {
    forgotError.value = '请求失败: ' + err.message
  } finally {
    forgotLoading.value = false
  }
}

// ---------------------------
// 登录 / 注册表单提交
// ---------------------------
async function handleSubmit() {
  const u = form.value.username.trim()
  const p = form.value.password.trim()

  if (!u) {
    errorMessage.value = viewMode.value === 'login' ? '请输入账号用户名或绑定邮箱' : '请输入账号用户名'
    return
  }

  // 注册时严格用户名校验
  if (viewMode.value === 'register') {
    if (!userStore.webRegistrationEnabled) {
      errorMessage.value = '平台当前已关闭新用户网页端自主注册功能'
      return
    }
    if (usernameValidationError.value) {
      errorMessage.value = usernameValidationError.value
      return
    }
    if (emailValidationError.value) {
      errorMessage.value = emailValidationError.value
      return
    }
    if (securityAnswerError.value) {
      errorMessage.value = securityAnswerError.value
      return
    }
  }

  if (!p) {
    errorMessage.value = '请输入登录密码'
    return
  }
  if (p.length < 6) {
    errorMessage.value = '登录密码长度至少需要 6 位'
    return
  }

  // 注册时强制必须通过滑块人机验证，彻底杜绝机器脚本爆刷
  if (viewMode.value === 'register' && !registerCaptchaToken.value) {
    errorMessage.value = '请先按住滑块拖动到最右边完成安全验证'
    return
  }

  loading.value = true
  errorMessage.value = ''

  try {
    const isLogin = viewMode.value === 'login'
    const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register'
    const payload: any = {
      username: u,
      password: p,
    }

    if (!isLogin) {
      payload.nickname = form.value.nickname.trim()
      payload.email = form.value.email.trim() || undefined
      payload.security_question = form.value.security_question || undefined
      payload.security_answer = form.value.security_answer.trim() || undefined
      payload.captcha_token = registerCaptchaToken.value
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    const data = await res.json()

    if (data.code === 200 && data.data) {
      userStore.setLogin(data.data.token, data.data.user)
      if (isLogin) {
        Toast.success('登录成功！已开启多端同步')
      } else {
        if (form.value.nickname.trim()) {
          Toast.success('注册成功！个性昵称已提交审核，审核通过后正式生效。')
        } else {
          Toast.success('注册成功，欢迎加入记词猫！')
        }
      }
      
      // 登录成功后立即拉取云端数据
      try {
        await accountSync.pullFromCloud()
      } catch (e) {
        console.warn('同步初始化提示:', e)
      }
      
      // 重置表单
      form.value.password = ''
      registerCaptchaToken.value = ''
    } else {
      errorMessage.value = data.message || '操作失败，请重试'
      if (viewMode.value === 'register' && slideVerifyRef.value) {
        slideVerifyRef.value.reset()
      }
    }
  } catch (err: any) {
    errorMessage.value = '网络请求失败，请检查服务器连接: ' + err.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div
    v-if="userStore.showAuthModal"
    class="fixed inset-0 z-9999 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
    @click.self="userStore.showAuthModal = false"
  >
    <div
      class="w-full max-w-sm rounded-2xl p-6 shadow-2xl relative bg-[var(--color-item-bg,#fff)] border border-solid border-[var(--color-item-border,#e2e8f0)] text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto"
    >
      <!-- 关闭按钮 -->
      <button
        type="button"
        class="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 cursor-pointer border-none bg-transparent transition-colors z-10"
        @click="userStore.showAuthModal = false"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
      </button>

      <!-- 头部 Logo 与标题 -->
      <div class="flex items-center gap-2.5 mb-4">
        <img
          src="/imgs/logo/logo.png"
          class="w-9 h-9 object-contain shrink-0"
          alt="记词猫"
        />
        <div>
          <div class="font-bold text-base text-[var(--color-main-text)]">记词猫</div>
          <div class="text-[11px] text-slate-400">
            {{ viewMode === 'forgot' ? '找回密码 · 多途径安全核验' : $t('auth_subtitle') }}
          </div>
        </div>
      </div>

      <!-- 模式一与二：登录与快速注册选项卡（开放注册展示双切换卡，关闭注册仅展示账号登录标头） -->
      <div v-if="viewMode !== 'forgot' && userStore.webRegistrationEnabled" class="flex rounded-xl p-1 bg-slate-100 dark:bg-slate-800 mb-4">
        <button
          type="button"
          :class="[
            'flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer border-none',
            viewMode === 'login'
              ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm'
              : 'bg-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200',
          ]"
          @click="switchTab('login')"
        >
          {{ $t('auth_tab_login') }}
        </button>
        <button
          type="button"
          :class="[
            'flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer border-none',
            viewMode === 'register'
              ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm'
              : 'bg-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200',
          ]"
          @click="switchTab('register')"
        >
          {{ $t('auth_tab_register') }}
        </button>
      </div>
      <div v-else-if="viewMode !== 'forgot'" class="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
        <span class="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
          <span>🔐 账号登录</span>
        </span>
        <span class="text-[11px] text-slate-400">自主注册已关闭，请使用已有账号登录</span>
      </div>

      <!-- 模式三：找回密码返回导航 -->
      <div v-else class="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
        <button
          type="button"
          @click="switchTab('login')"
          class="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline border-none bg-transparent cursor-pointer p-0"
        >
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg>
          <span>返回登录</span>
        </button>
        <div class="text-xs font-semibold text-slate-700 dark:text-slate-200">
          第 {{ forgotStep }}/3 步：{{ forgotStep === 1 ? '确认账号' : forgotStep === 2 ? '核验身份' : '设置新密码' }}
        </div>
      </div>

      <!-- ============================================== -->
      <!-- A. 登录 / 注册表单区域                          -->
      <!-- ============================================== -->
      <form v-if="viewMode !== 'forgot'" class="space-y-3" @submit.prevent="handleSubmit">
        <!-- 账号用户名 -->
        <div>
          <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
            {{ viewMode === 'login' ? '账号用户名 / 邮箱' : '账号用户名' }}
            <span v-if="viewMode === 'register'" class="text-[11px] text-slate-400 font-normal ml-1">
              (英文/数字，唯一标识)
            </span>
          </label>
          <input
            v-model="form.username"
            type="text"
            autocomplete="username"
            :placeholder="viewMode === 'login' ? '输入注册用户名或安全邮箱' : '3-32 位英文字母或数字'"
            class="auth-input"
          />
          <!-- 注册时实时检测非法字符或中文提示 -->
          <div v-if="viewMode === 'register' && usernameValidationError" class="text-[11px] text-rose-500 mt-1.5 flex items-start gap-1 font-medium">
            <span class="shrink-0">⚠️</span>
            <span>{{ usernameValidationError }}</span>
          </div>
        </div>

        <!-- 个性昵称（仅注册时展示） -->
        <div v-if="viewMode === 'register'">
          <div class="flex items-center justify-between mb-1.5">
            <label class="text-xs font-semibold text-slate-600 dark:text-slate-300">
              个性昵称 <span class="text-[11px] text-slate-400 font-normal">(选填，支持中文)</span>
            </label>
            <span class="text-[11px] text-indigo-500 font-medium">审核后公开</span>
          </div>
          <input
            v-model="form.nickname"
            type="text"
            maxlength="16"
            placeholder="如：背词达人"
            class="auth-input"
          />
        </div>

        <!-- 登录密码 -->
        <div>
          <div class="flex items-center justify-between mb-1.5">
            <label class="text-xs font-semibold text-slate-600 dark:text-slate-300">登录密码</label>
            <!-- 登录时显示“忘记密码？”入口 -->
            <button
              v-if="viewMode === 'login'"
              type="button"
              @click="switchTab('forgot')"
              class="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 font-medium border-none bg-transparent cursor-pointer p-0"
            >
              忘记密码？
            </button>
          </div>
          <input
            v-model="form.password"
            type="password"
            autocomplete="current-password"
            placeholder="至少 6 位登录密码"
            class="auth-input"
          />
        </div>

        <!-- 注册可选字段：安全邮箱 (选填) -->
        <div v-if="viewMode === 'register'">
          <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
            安全邮箱 <span class="text-[11px] text-slate-400 font-normal">(选填，用于自助找回密码)</span>
          </label>
          <input
            v-model="form.email"
            type="email"
            placeholder="name@example.com"
            class="auth-input"
          />
          <div v-if="emailValidationError" class="text-[11px] text-rose-500 mt-1.5 font-medium">
            ⚠️ {{ emailValidationError }}
          </div>
        </div>

        <!-- 注册可选字段：安全密保问题 (选填，无需邮箱即可自主找回) -->
        <div v-if="viewMode === 'register'" class="pt-0.5">
          <div class="flex items-center justify-between mb-1.5">
            <label class="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
              <span>🛡️ 安全密保问题 <span class="text-[11px] text-slate-400 font-normal">(选填)</span></span>
            </label>
            <button
              type="button"
              @click="showSecurityQuestionSetting = !showSecurityQuestionSetting"
              class="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 font-medium border-none bg-transparent cursor-pointer p-0"
            >
              {{ showSecurityQuestionSetting ? '收起' : '+ 设置密保 (推荐)' }}
            </button>
          </div>

          <div v-if="showSecurityQuestionSetting" class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-solid border-slate-200 dark:border-slate-700 space-y-2.5">
            <div>
              <label class="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">选择密保问题</label>
              <select
                v-model="form.security_question"
                class="auth-select"
              >
                <option value="">-- 请选择密保问题 --</option>
                <option v-for="q in presetQuestions" :key="q" :value="q">{{ q }}</option>
              </select>
            </div>
            <div v-if="form.security_question">
              <label class="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">密保答案 (请牢记)</label>
              <input
                v-model="form.security_answer"
                type="text"
                placeholder="输入密保答案（至少 2 个字）"
                class="auth-input auth-input-sm"
              />
            </div>
            <div class="text-[11px] text-slate-400">
              💡 设置密保后，无需邮箱也可凭问题与答案自主重置密码。
            </div>
          </div>
        </div>

        <!-- 注册安全滑动验证 (防止脚本自动化批量刷注册) -->
        <div v-if="viewMode === 'register'" class="pt-0.5">
          <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5 flex items-center justify-between">
            <span>安全人机验证</span>
            <span v-if="!isFormReady" class="text-[11px] text-amber-500 dark:text-amber-400 font-normal">
              （请先完善账号与密码）
            </span>
          </label>
          <SlideVerify
            ref="slideVerifyRef"
            v-model="registerCaptchaToken"
            :disabled="!isFormReady"
            :disabled-tip="formValidationTip"
            @fail="(msg) => (errorMessage = msg)"
          />
        </div>

        <!-- 错误提示 -->
        <div v-if="errorMessage" class="text-xs text-rose-500 py-1 flex items-center gap-1.5 font-medium">
          <svg class="w-3.5 h-3.5 shrink-0 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke-width="2"/><line x1="12" y1="8" x2="12" y2="12" stroke-width="2"/><line x1="12" y1="16" x2="12.01" y2="16" stroke-width="2"/></svg>
          <span>{{ errorMessage }}</span>
        </div>

        <!-- 提交按钮 -->
        <button
          type="submit"
          :disabled="loading"
          class="w-full h-11 rounded-xl font-semibold text-sm text-white bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] transition shadow-md shadow-indigo-600/25 cursor-pointer border-none disabled:opacity-50 mt-1 flex items-center justify-center gap-2"
        >
          <span v-if="loading" class="animate-spin text-sm">⏳</span>
          <span>{{ loading ? '请稍候...' : viewMode === 'login' ? $t('auth_btn_login') : $t('auth_btn_register') }}</span>
        </button>
      </form>

      <!-- ============================================== -->
      <!-- B. 找回密码流程（多渠道保障）                     -->
      <!-- ============================================== -->
      <div v-else class="space-y-4">
        <!-- 步骤 1：输入用户名或邮箱查找账号 -->
        <div v-if="forgotStep === 1" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              请输入要找回的账号
            </label>
            <input
              v-model="forgotAccount"
              type="text"
              placeholder="注册用户名或已绑定邮箱"
              class="auth-input"
              @keyup.enter="handleCheckResetMethods"
            />
            <div class="text-[11px] text-slate-400 mt-1.5">
              系统将根据账号查询支持的找回方式（密保、邮箱或人工核验）。
            </div>
          </div>

          <div v-if="forgotError" class="text-xs text-rose-500 py-1 flex items-center gap-1.5 font-medium">
            <span>⚠️ {{ forgotError }}</span>
          </div>

          <button
            type="button"
            :disabled="forgotLoading || !forgotAccount.trim()"
            @click="handleCheckResetMethods"
            class="w-full h-11 rounded-xl font-semibold text-sm text-white bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] transition cursor-pointer border-none disabled:opacity-50 flex items-center justify-center gap-2 shadow-md shadow-indigo-600/25"
          >
            <span v-if="forgotLoading" class="animate-spin text-sm">⏳</span>
            <span>{{ forgotLoading ? '正在查询...' : '下一步：查询可用找回方式' }}</span>
          </button>
        </div>

        <!-- 步骤 2：选择验证手段并核验身份 -->
        <div v-else-if="forgotStep === 2" class="space-y-3">
          <!-- 账号信息卡片 -->
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
            <span class="text-slate-500">目标账号：</span>
            <span class="font-bold text-slate-800 dark:text-white">@{{ resetMethods?.username }}</span>
          </div>

          <!-- 方式切换选项卡 -->
          <div class="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs">
            <button
              type="button"
              :disabled="!resetMethods?.has_question"
              :class="[
                'py-1.5 rounded-lg font-medium transition cursor-pointer border-none text-[11px]',
                activeVerifyMethod === 'question'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm'
                  : resetMethods?.has_question
                    ? 'bg-transparent text-slate-600 dark:text-slate-300'
                    : 'bg-transparent text-slate-300 dark:text-slate-600 cursor-not-allowed opacity-60'
              ]"
              @click="activeVerifyMethod = 'question'; forgotError = ''"
            >
              🛡️ 密保问题
            </button>
            <button
              type="button"
              :disabled="!resetMethods?.has_email"
              :class="[
                'py-1.5 rounded-lg font-medium transition cursor-pointer border-none text-[11px]',
                activeVerifyMethod === 'email'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm'
                  : resetMethods?.has_email
                    ? 'bg-transparent text-slate-600 dark:text-slate-300'
                    : 'bg-transparent text-slate-300 dark:text-slate-600 cursor-not-allowed opacity-60'
              ]"
              @click="activeVerifyMethod = 'email'; forgotError = ''"
            >
              ✉️ 邮箱验证
            </button>
            <button
              type="button"
              :class="[
                'py-1.5 rounded-lg font-medium transition cursor-pointer border-none text-[11px]',
                activeVerifyMethod === 'manual'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm'
                  : 'bg-transparent text-slate-600 dark:text-slate-300'
              ]"
              @click="activeVerifyMethod = 'manual'; forgotError = ''"
            >
              💬 人工申诉
            </button>
          </div>

          <!-- 方案 A: 密保核验 -->
          <div v-if="activeVerifyMethod === 'question'" class="space-y-3">
            <div>
              <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">您的安全密保问题</label>
              <div class="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 text-xs font-medium text-indigo-900 dark:text-indigo-200">
                ❓ {{ resetMethods?.security_question }}
              </div>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">密保答案</label>
              <input
                v-model="forgotSecurityAnswer"
                type="text"
                placeholder="请输入您设置的密保答案"
                class="auth-input"
                @keyup.enter="handleVerifyQuestion"
              />
            </div>
            <button
              type="button"
              :disabled="forgotLoading || !forgotSecurityAnswer.trim()"
              @click="handleVerifyQuestion"
              class="w-full h-11 rounded-xl font-semibold text-sm text-white bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] transition cursor-pointer border-none disabled:opacity-50 flex items-center justify-center gap-2 shadow-md shadow-indigo-600/25"
            >
              <span v-if="forgotLoading" class="animate-spin text-sm">⏳</span>
              <span>{{ forgotLoading ? '核验中...' : '核验密保并重置密码' }}</span>
            </button>
          </div>

          <!-- 方案 B: 邮箱验证码核验 -->
          <div v-else-if="activeVerifyMethod === 'email'" class="space-y-3">
            <div>
              <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">已绑定安全邮箱</label>
              <div class="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300">
                {{ resetMethods?.masked_email }}
              </div>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">6 位邮箱验证码</label>
              <div class="flex gap-2">
                <input
                  v-model="forgotEmailCode"
                  type="text"
                  maxlength="6"
                  placeholder="输入 6 位验证码"
                  class="auth-input flex-1"
                />
                <button
                  type="button"
                  :disabled="forgotLoading || emailCountdown > 0"
                  @click="handleSendEmailCode"
                  class="h-11 px-3.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 hover:bg-slate-200 cursor-pointer border-none disabled:opacity-50 shrink-0"
                >
                  {{ emailCountdown > 0 ? `${emailCountdown}s` : '获取验证码' }}
                </button>
              </div>
            </div>
            <button
              type="button"
              :disabled="forgotLoading || forgotEmailCode.trim().length !== 6"
              @click="handleVerifyEmailCode"
              class="w-full h-11 rounded-xl font-semibold text-sm text-white bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] transition cursor-pointer border-none disabled:opacity-50 flex items-center justify-center gap-2 shadow-md shadow-indigo-600/25"
            >
              <span v-if="forgotLoading" class="animate-spin text-sm">⏳</span>
              <span>{{ forgotLoading ? '核验中...' : '核验验证码' }}</span>
            </button>
          </div>

          <!-- 方案 C: 人工申诉 / 客服通道 -->
          <div v-else class="space-y-3 p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-900/30 text-xs text-amber-900 dark:text-amber-200">
            <div class="font-semibold flex items-center gap-1 text-amber-800 dark:text-amber-300">
              <span>💬 人工客服核验通道</span>
            </div>
            <p class="leading-relaxed text-[11px] m-0">
              若该账号未绑定邮箱、未设置密保，或遗忘密保答案：
            </p>
            <ul class="list-disc pl-4 space-y-1 text-[11px] m-0">
              <li>若微信曾登录过小程序，可在小程序【我的】页面点击【意见反馈】留言并注明该账号。</li>
              <li>联系网站系统管理员，提供您的注册大概时间与最近背词记录进行人工核验。</li>
              <li>管理员核验通过后，可在后台控制台直接为您发放初始密码。</li>
            </ul>
          </div>

          <!-- 错误信息 -->
          <div v-if="forgotError" class="text-xs text-rose-500 py-1 flex items-center gap-1.5 font-medium">
            <span>⚠️ {{ forgotError }}</span>
          </div>
        </div>

        <!-- 步骤 3：设置新密码 -->
        <div v-else-if="forgotStep === 3" class="space-y-3">
          <div class="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/50 dark:border-emerald-900/30 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 font-medium">
            <span>✅ 身份验证通过！请为账号设置新密码</span>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">新密码（至少 6 位）</label>
            <input
              v-model="newPassword"
              type="password"
              placeholder="输入新的安全密码"
              class="auth-input"
            />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">再次确认新密码</label>
            <input
              v-model="confirmNewPassword"
              type="password"
              placeholder="再次输入新密码"
              class="auth-input"
              @keyup.enter="handleSetNewPassword"
            />
          </div>

          <div v-if="forgotError" class="text-xs text-rose-500 py-1 flex items-center gap-1.5 font-medium">
            <span>⚠️ {{ forgotError }}</span>
          </div>

          <button
            type="button"
            :disabled="forgotLoading || !newPassword || newPassword.length < 6"
            @click="handleSetNewPassword"
            class="w-full h-11 rounded-xl font-semibold text-sm text-white bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] transition cursor-pointer border-none disabled:opacity-50 flex items-center justify-center gap-2 shadow-md shadow-indigo-600/25"
          >
            <span v-if="forgotLoading" class="animate-spin text-sm">⏳</span>
            <span>{{ forgotLoading ? '保存中...' : '确认重置并返回登录' }}</span>
          </button>
        </div>
      </div>

      <!-- 底部同步提示 -->
      <div class="mt-4 text-center text-[11px] text-slate-400">
        {{ $t('auth_sync_tip') }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-input {
  display: block;
  width: 100%;
  height: 44px;
  line-height: 44px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1.5px solid #cbd5e1 !important;
  background-color: #f8fafc !important;
  color: #0f172a !important;
  font-size: 14px;
  outline: none;
  box-sizing: border-box !important;
  transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}

.auth-input:hover {
  border-color: #94a3b8 !important;
  background-color: #ffffff !important;
}

.auth-input:focus {
  border-color: #6366f1 !important;
  background-color: #ffffff !important;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.18) !important;
}

.auth-input::placeholder {
  color: #94a3b8;
  font-size: 13px;
}

.auth-input-sm {
  height: 38px;
  line-height: 38px;
  font-size: 13px;
  border-radius: 10px;
}

.auth-select {
  display: block;
  width: 100%;
  height: 40px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1.5px solid #cbd5e1 !important;
  background-color: #f8fafc !important;
  color: #1e293b !important;
  font-size: 13px;
  outline: none;
  box-sizing: border-box !important;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}

.auth-select:hover {
  border-color: #94a3b8 !important;
  background-color: #ffffff !important;
}

.auth-select:focus {
  border-color: #6366f1 !important;
  background-color: #ffffff !important;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.18) !important;
}

/* Dark mode */
:global(html.dark) .auth-input {
  background-color: #0f172a !important;
  border-color: #334155 !important;
  color: #f8fafc !important;
}

:global(html.dark) .auth-input:hover {
  border-color: #475569 !important;
  background-color: #1e293b !important;
}

:global(html.dark) .auth-input:focus {
  border-color: #818cf8 !important;
  background-color: #1e293b !important;
  box-shadow: 0 0 0 3px rgba(129, 140, 248, 0.25) !important;
}

:global(html.dark) .auth-input::placeholder {
  color: #64748b;
}

:global(html.dark) .auth-select {
  background-color: #0f172a !important;
  border-color: #334155 !important;
  color: #f1f5f9 !important;
}

:global(html.dark) .auth-select:hover {
  border-color: #475569 !important;
  background-color: #1e293b !important;
}

:global(html.dark) .auth-select:focus {
  border-color: #818cf8 !important;
  background-color: #1e293b !important;
  box-shadow: 0 0 0 3px rgba(129, 140, 248, 0.25) !important;
}
</style>