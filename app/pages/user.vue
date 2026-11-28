<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { BasePage, Toast } from '@/base'
import { useUserStore } from '@/core/stores/user'
import { useBaseStore } from '@/core/stores/base'
import { useAccountSync } from '@/core/composables/useAccountSync'
import { APP_NAME } from '@/core/config/env'
import { getTodayStudyWords, type TodayStudyWordItem } from '@/core/utils/todayWords'
import AuthModal from '@/components/dialog/AuthModal.vue'

const router = useRouter()
const userStore = useUserStore()
const baseStore = useBaseStore()
const accountSync = useAccountSync()

const isSyncing = ref(false)

// 今日学词清单状态
const todayWords = ref<TodayStudyWordItem[]>([])
const todaySearchKey = ref('')

const filteredTodayWords = computed(() => {
  const k = todaySearchKey.value.trim().toLowerCase()
  if (!k) return todayWords.value
  return todayWords.value.filter(item => 
    item.word.toLowerCase().includes(k) || 
    (item.trans || '').toLowerCase().includes(k)
  )
})

const todayWordsCount = computed(() => todayWords.value.length)

function playWordSound(word: string) {
  if (typeof window === 'undefined') return
  try {
    const audio = new Audio(`/api/audio?audio=${encodeURIComponent(word)}&type=2`)
    audio.play().catch(() => {})
  } catch (e) {}
}

// 修改资料相关状态
const showNicknameModal = ref(false)
const nicknameInput = ref('')
const nicknameLoading = ref(false)

// 修改密码相关状态
const showPasswordModal = ref(false)
const oldPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const passwordLoading = ref(false)
const passwordError = ref('')

// 账号注销相关状态
interface DeletionStatusData {
  id?: number
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | string
  reason?: string
  reject_reason?: string
  created_at?: string
  audit_at?: string
}

const showDeletionModal = ref(false)
const deletionReason = ref('不再使用本系统/清空个人数据')
const deletionPassword = ref('')
const deletionLoading = ref(false)
const deletionError = ref('')
const deletionStatus = ref<DeletionStatusData | null>(null)

onMounted(() => {
  userStore.init()
  if (userStore.isLoggedIn) {
    nicknameInput.value = userStore.userInfo?.nickname || userStore.userInfo?.username || ''
    fetchLatestProfile()
    fetchDeletionStatus()
  }
  todayWords.value = getTodayStudyWords()
})

async function fetchLatestProfile() {
  if (!userStore.isLoggedIn || !userStore.token) return
  try {
    const res = await fetch('/api/auth/profile', {
      headers: {
        'Authorization': `Bearer ${userStore.token}`,
      },
    })
    const data = await res.json()
    if (data.code === 200 && data.data && userStore.userInfo) {
      Object.assign(userStore.userInfo, data.data)
      localStorage.setItem('tw_user', JSON.stringify(userStore.userInfo))
    }
  } catch (e) {
    console.warn('获取最新用户信息失败:', e)
  }
}

// 学习统计计算
const currentDictName = computed(() => {
  return baseStore.sdict?.name || '四级核心词汇'
})

const currentDictProgress = computed(() => {
  const total = baseStore.sdict?.length || 0
  const current = baseStore.sdict?.lastLearnIndex || 0
  if (total === 0) return 0
  return Math.min(100, Math.round((current / total) * 100))
})

const masteredCount = computed(() => {
  return baseStore.knownWords?.length || 0
})

const wrongCount = computed(() => {
  return baseStore.wrong?.words?.length || 0
})

const collectCount = computed(() => {
  return baseStore.collectWord?.words?.length || 0
})

const fsrsCardCount = computed(() => {
  return Object.keys(baseStore.fsrsData || {}).length
})

// 同步操作
async function handlePush() {
  isSyncing.value = true
  try {
    await accountSync.pushToCloud(false)
  } finally {
    isSyncing.value = false
  }
}

async function handlePull() {
  isSyncing.value = true
  try {
    await accountSync.pullFromCloud(false)
  } finally {
    isSyncing.value = false
  }
}

// 修改昵称
function openEditNickname() {
  nicknameInput.value = userStore.userInfo?.nickname || userStore.userInfo?.username || ''
  showNicknameModal.value = true
}

async function submitUpdateNickname() {
  const nick = nicknameInput.value.trim()
  if (!nick) {
    Toast.error('昵称不能为空')
    return
  }

  nicknameLoading.value = true
  try {
    const res = await fetch('/api/auth/profile', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userStore.token}`,
      },
      body: JSON.stringify({ nickname: nick }),
    })
    const data = await res.json()
    if (data.code === 200) {
      Toast.success(data.message || '昵称修改成功！新昵称已提交审核。')
      if (userStore.userInfo) {
        if (data.data?.user) {
          Object.assign(userStore.userInfo, data.data.user)
        } else {
          userStore.userInfo.pending_nickname = nick
          userStore.userInfo.nickname_status = 'pending'
          userStore.userInfo.nickname_reject_reason = null
        }
        localStorage.setItem('tw_user', JSON.stringify(userStore.userInfo))
      }
      showNicknameModal.value = false
    } else {
      Toast.error(data.message || '修改失败')
    }
  } catch (e: any) {
    Toast.error('网络请求失败: ' + e.message)
  } finally {
    nicknameLoading.value = false
  }
}

// 修改密码
function openChangePassword() {
  oldPassword.value = ''
  newPassword.value = ''
  confirmPassword.value = ''
  passwordError.value = ''
  showPasswordModal.value = true
}

async function submitChangePassword() {
  passwordError.value = ''
  if (!oldPassword.value) {
    passwordError.value = '请输入原密码'
    return
  }
  if (newPassword.value.length < 6) {
    passwordError.value = '新密码长度至少需要 6 位'
    return
  }
  if (newPassword.value !== confirmPassword.value) {
    passwordError.value = '两次输入的新密码不一致'
    return
  }

  passwordLoading.value = true
  try {
    const res = await fetch('/api/auth/password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userStore.token}`,
      },
      body: JSON.stringify({
        old_password: oldPassword.value,
        new_password: newPassword.value,
      }),
    })
    const data = await res.json()
    if (data.code === 200) {
      Toast.success('密码修改成功，请牢记新密码')
      showPasswordModal.value = false
    } else {
      passwordError.value = data.message || '修改失败'
    }
  } catch (e: any) {
    passwordError.value = '网络请求失败: ' + e.message
  } finally {
    passwordLoading.value = false
  }
}

// 账号注销逻辑
async function fetchDeletionStatus() {
  if (!userStore.isLoggedIn || !userStore.token) return
  try {
    const res = await fetch('/api/auth/deletion-status', {
      headers: {
        'Authorization': `Bearer ${userStore.token}`,
      },
    })
    const data = await res.json()
    if (data.code === 200 && data.data) {
      deletionStatus.value = data.data
    } else {
      deletionStatus.value = null
    }
  } catch (e) {
    console.warn('获取注销状态失败:', e)
  }
}

function openDeletionModal() {
  deletionReason.value = '不再使用本系统/清空个人数据'
  deletionPassword.value = ''
  deletionError.value = ''
  showDeletionModal.value = true
}

async function submitRequestDeletion() {
  deletionError.value = ''
  if (!deletionPassword.value) {
    deletionError.value = '请输入登录密码以确认身份'
    return
  }

  deletionLoading.value = true
  try {
    const res = await fetch('/api/auth/deletion-request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userStore.token}`,
      },
      body: JSON.stringify({
        reason: deletionReason.value,
        password: deletionPassword.value,
      }),
    })
    const data = await res.json()
    if (data.code === 200) {
      Toast.success(data.message || '注销申请已提交')
      showDeletionModal.value = false
      await fetchDeletionStatus()
    } else {
      deletionError.value = data.message || '申请失败'
    }
  } catch (e: any) {
    deletionError.value = '网络请求失败: ' + e.message
  } finally {
    deletionLoading.value = false
  }
}

async function submitCancelDeletion() {
  if (typeof window !== 'undefined' && !window.confirm('确定要撤销账号注销申请吗？撤回后您的账号与全部学习记录、错词本将继续正常保留。')) {
    return
  }
  try {
    const res = await fetch('/api/auth/cancel-deletion', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${userStore.token}`,
      },
    })
    const data = await res.json()
    if (data.code === 200) {
      Toast.success(data.message || '注销申请已撤销')
      await fetchDeletionStatus()
    } else {
      Toast.error(data.message || '撤销失败')
    }
  } catch (e: any) {
    Toast.error('网络请求失败: ' + e.message)
  }
}

function handleLogout() {
  userStore.logout()
  Toast.success('已安全退出登录')
  router.push('/')
}
</script>

<template>
  <BasePage>
    <div class="max-w-4xl mx-auto py-6 px-4 space-y-6">
      
      <!-- 未登录提示卡片 -->
      <div v-if="!userStore.isLoggedIn" class="p-8 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-center space-y-4 shadow-sm">
        <div class="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white text-2xl font-bold shadow-lg shadow-indigo-500/20">
          小
        </div>
        <div class="space-y-1">
          <h2 class="text-xl font-bold text-slate-800 dark:text-slate-100">{{ $t('user_not_logged_in') }}</h2>
          <p class="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            {{ $t('user_not_logged_in_desc') }}
          </p>
        </div>
        <div class="pt-2">
          <button
            type="button"
            class="px-6 py-2.5 rounded-xl font-semibold text-xs text-white bg-gradient-to-r from-indigo-600 to-purple-600 hover:opacity-90 shadow-md shadow-indigo-500/20 cursor-pointer border-none transition"
            @click="userStore.openLogin()"
          >
            {{ $t('login') }}
          </button>
        </div>
      </div>

      <!-- 已登录：用户中心主卡片 -->
      <template v-else>
        <!-- 1. 用户基本信息卡片 -->
        <div class="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div class="flex items-center gap-4">
              <!-- 头像 -->
              <div class="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-500 via-indigo-600 to-purple-600 flex items-center justify-center text-white text-2xl font-bold shadow-md shadow-indigo-500/25 shrink-0">
                {{ (userStore.userInfo?.nickname || userStore.userInfo?.username || '用')[0].toUpperCase() }}
              </div>
              <!-- 名字与标签 -->
              <div>
                <div class="flex items-center gap-2">
                  <h1 class="text-xl font-bold text-slate-800 dark:text-white">
                    {{ userStore.userInfo?.nickname || userStore.userInfo?.username }}
                  </h1>
                  <span
                    :class="[
                      'px-2 py-0.5 rounded text-[10px] font-semibold font-mono',
                      userStore.userInfo?.role === 'admin'
                        ? 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30'
                        : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30'
                    ]"
                  >
                    {{ userStore.userInfo?.role === 'admin' ? $t('user_role_admin') : $t('user_role_normal') }}
                  </span>
                </div>
                <!-- 昵称审核状态提示条 -->
                <div v-if="userStore.userInfo?.nickname_status === 'pending'" class="mt-1 inline-flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                  <span class="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                  <span>新昵称「{{ userStore.userInfo?.pending_nickname }}」审核中，审核通过后正式生效</span>
                </div>
                <div v-else-if="userStore.userInfo?.nickname_status === 'rejected'" class="mt-1 inline-flex items-center gap-1.5 text-[11px] text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-md border border-rose-500/20">
                  <span>⚠️ 昵称审核未通过{{ userStore.userInfo?.nickname_reject_reason ? `（${userStore.userInfo.nickname_reject_reason}）` : '' }}，请重新修改</span>
                </div>

                <!-- 注销审核状态提示条 -->
                <div v-if="deletionStatus?.status === 'pending'" class="mt-2 flex flex-wrap items-center gap-2 text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/30 px-3 py-1.5 rounded-xl">
                  <span class="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0"></span>
                  <div class="flex-1">
                    <span class="font-bold">⚠️ 账号注销审核中：</span>
                    <span>申请已于 {{ deletionStatus.created_at || '近期' }} 提交（原因：{{ deletionStatus.reason || '自主申请' }}）。管理员审核处理中。</span>
                  </div>
                  <button
                    type="button"
                    @click="submitCancelDeletion"
                    class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium text-xs border-none cursor-pointer shrink-0 transition"
                  >
                    撤销注销申请
                  </button>
                </div>
                <div v-else-if="deletionStatus?.status === 'rejected'" class="mt-2 inline-flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-xl">
                  <span>ℹ️ 上次注销申请已被管理员驳回{{ deletionStatus.reject_reason ? `（原因：${deletionStatus.reject_reason}）` : '' }}，账号恢复正常使用。</span>
                </div>
                <div class="text-xs text-slate-400 font-mono mt-1">
                  ID: #{{ userStore.userInfo?.id }} · @{{ userStore.userInfo?.username }}
                </div>
              </div>
            </div>

            <!-- 操作按钮组 -->
            <div class="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                @click="openEditNickname"
                class="flex-1 sm:flex-none px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition cursor-pointer"
              >
                {{ $t('user_edit_nickname') }}
              </button>
              <button
                type="button"
                @click="openChangePassword"
                class="flex-1 sm:flex-none px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition cursor-pointer"
              >
                {{ $t('user_edit_password') }}
              </button>
              <button
                v-if="deletionStatus?.status !== 'pending'"
                type="button"
                @click="openDeletionModal"
                class="flex-1 sm:flex-none px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-rose-400 hover:text-rose-500 transition cursor-pointer"
                title="注销账号与清空数据"
              >
                注销账号
              </button>
              <button
                type="button"
                @click="handleLogout"
                class="flex-1 sm:flex-none px-3.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/20 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition cursor-pointer"
              >
                {{ $t('user_logout') }}
              </button>
            </div>
          </div>

          <!-- 管理员快捷通道 -->
          <div
            v-if="userStore.userInfo?.role === 'admin'"
            class="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs"
          >
            <div class="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <span class="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
              <span>{{ $t('user_admin_active_tip') }}</span>
            </div>
            <a
              href="/admin"
              target="_blank"
              class="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs no-underline transition shadow-sm"
            >
              {{ $t('user_enter_admin') }}
            </a>
          </div>
        </div>

        <!-- 2. 学习数据资产大屏指标 (4 栏) -->
        <div>
          <div class="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 px-1">{{ $t('user_study_stats_overview') }}</div>
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
            <!-- 当前词库 -->
            <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <div class="text-[11px] text-slate-400">{{ $t('user_current_dict') }}</div>
              <div class="text-base font-bold text-slate-800 dark:text-white truncate" :title="currentDictName">
                {{ currentDictName }}
              </div>
              <div class="text-xs text-indigo-600 dark:text-indigo-400 font-mono">
                {{ currentDictProgress }}% · #{{ baseStore.sdict?.lastLearnIndex || 0 }}
              </div>
            </div>

            <!-- 已掌握词汇 -->
            <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <div class="text-[11px] text-slate-400">已掌握单词</div>
              <div class="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">
                {{ masteredCount }}
              </div>
              <div class="text-[11px] text-slate-400">练习中自动跳过</div>
            </div>

            <!-- 待巩固错词 -->
            <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <div class="text-[11px] text-slate-400">{{ $t('user_wrong_words_count') }}</div>
              <div class="text-2xl font-extrabold text-amber-500 font-mono">
                {{ wrongCount }}
              </div>
              <div class="text-[11px] text-slate-400">输入错误自动归档</div>
            </div>

            <!-- FSRS 记忆卡片 -->
            <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <div class="text-[11px] text-slate-400">{{ $t('user_fsrs_cards_count') }}</div>
              <div class="text-2xl font-extrabold text-purple-600 dark:text-purple-400 font-mono">
                {{ fsrsCardCount }}
              </div>
              <div class="text-[11px] text-slate-400">科学间隔算法调度</div>
            </div>
          </div>
        </div>

        <!-- 3. 云端同步管理卡片 -->
        <div class="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="text-sm font-bold text-slate-800 dark:text-white">{{ $t('user_sync_title') }}</h3>
              <p class="text-xs text-slate-400 mt-0.5">
                您的错词本、收藏夹、FSRS 记忆权重与词库进度已与云端账户深度绑定，支持电脑与手机随时互通。
              </p>
            </div>
            <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
              <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>云端连接正常</span>
            </div>
          </div>

          <div class="pt-2 flex flex-col sm:flex-row items-center gap-3">
            <button
              type="button"
              :disabled="isSyncing"
              @click="handlePush"
              class="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:opacity-90 active:scale-95 text-white font-medium text-xs shadow-md shadow-indigo-500/20 transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 border-none"
            >
              <span>☁️</span>
              <span>{{ isSyncing ? '正在同步...' : $t('user_sync_push') }}</span>
            </button>
            <button
              type="button"
              :disabled="isSyncing"
              @click="handlePull"
              class="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium text-xs transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              <span>📥</span>
              <span>{{ isSyncing ? '正在拉取...' : $t('user_sync_pull') }}</span>
            </button>
          </div>
        </div>

        <!-- 4. 快捷通道卡片 -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <NuxtLink
            to="/words"
            class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 shadow-sm transition no-underline group block"
          >
            <div class="text-sm font-bold text-slate-800 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 flex items-center justify-between">
              <span>开始背单词</span>
              <span>→</span>
            </div>
            <div class="text-xs text-slate-400 mt-1">进入当前词库继续练习</div>
          </NuxtLink>

          <NuxtLink
            to="/articles"
            class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 shadow-sm transition no-underline group block"
          >
            <div class="text-sm font-bold text-slate-800 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 flex items-center justify-between">
              <span>双语读物练习</span>
              <span>→</span>
            </div>
            <div class="text-xs text-slate-400 mt-1">阅读双语名著与演说短文</div>
          </NuxtLink>

          <NuxtLink
            to="/setting"
            class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 shadow-sm transition no-underline group block"
          >
            <div class="text-sm font-bold text-slate-800 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 flex items-center justify-between">
              <span>系统高级设置</span>
              <span>→</span>
            </div>
            <div class="text-xs text-slate-400 mt-1">音效、快捷键与算法参数</div>
          </NuxtLink>
        </div>
      </template>

      <!-- 今日学词清单大卡片 (未登录与已登录用户 100% 均可查阅与复习) -->
      <div class="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <h3 class="text-base font-bold text-slate-800 dark:text-white">今日学词清单</h3>
              <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                已跟打 {{ todayWordsCount }} 词
              </span>
            </div>
            <p class="text-xs text-slate-400 mt-1">
              {{ userStore.isLoggedIn ? '已与云端和手机端实时同步漫游' : '本地已自动记录，登录后将自动同步至云端和手机小程序' }}
            </p>
          </div>

          <!-- 搜索框 -->
          <div v-if="todayWordsCount > 0" class="relative w-full sm:w-64">
            <input
              v-model="todaySearchKey"
              type="text"
              placeholder="搜索今日单词或释义..."
              class="w-full pl-8 pr-7 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 transition"
            />
            <span class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">🔍</span>
            <button
              v-if="todaySearchKey"
              type="button"
              @click="todaySearchKey = ''"
              class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs border-none bg-transparent cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        <!-- 单词列表 -->
        <div v-if="filteredTodayWords.length > 0" class="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto pr-1">
          <div
            v-for="item in filteredTodayWords"
            :key="item.word"
            class="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/60 dark:hover:bg-slate-800/40 rounded-xl px-2 transition"
          >
            <div class="flex items-start sm:items-center gap-3">
              <button
                type="button"
                @click="playWordSound(item.word)"
                class="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 border-none cursor-pointer flex items-center justify-center shrink-0 transition"
                title="播放原声发音"
              >
                🔊
              </button>
              <div>
                <div class="flex items-center gap-2">
                  <span class="text-sm font-bold font-mono text-slate-800 dark:text-white">{{ item.word }}</span>
                  <span v-if="item.phonetic" class="text-xs text-slate-400 font-mono">/ {{ item.phonetic }} /</span>
                  <span v-if="item.dictName" class="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500">
                    {{ item.dictName }}
                  </span>
                </div>
                <div class="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                  {{ item.trans || '暂无释义' }}
                </div>
              </div>
            </div>

            <div class="flex items-center gap-2 self-end sm:self-auto shrink-0">
              <span
                :class="[
                  'px-2 py-0.5 rounded-full text-[11px] font-medium font-mono',
                  item.wrongTimes > 0
                    ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                    : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                ]"
              >
                {{ item.wrongTimes > 0 ? `失误 ${item.wrongTimes} 次` : '一遍通过' }}
              </span>
              <span class="text-[11px] text-slate-400 font-mono">{{ item.timeStr || '今日' }}</span>
            </div>
          </div>
        </div>

        <!-- 空状态 -->
        <div v-else class="py-10 text-center space-y-2">
          <div class="text-3xl">📝</div>
          <div class="text-sm font-semibold text-slate-700 dark:text-slate-300">
            {{ todaySearchKey ? '未搜索到匹配的单词' : '今日暂无跟打记录' }}
          </div>
          <p class="text-xs text-slate-400 max-w-sm mx-auto">
            {{ todaySearchKey ? '换个关键词重新搜索试试吧' : '无需登录也可自动在本地为您保留今日词单，快去开始练习吧！' }}
          </p>
          <div v-if="!todaySearchKey" class="pt-2">
            <NuxtLink
              to="/words"
              class="inline-block px-5 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 no-underline shadow-sm transition"
            >
              立即前往背单词
            </NuxtLink>
          </div>
        </div>
      </div>

    </div>

    <!-- 弹窗：修改昵称 -->
    <div
      v-if="showNicknameModal"
      class="fixed inset-0 z-9999 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      @click.self="showNicknameModal = false"
    >
      <div class="w-full max-w-sm rounded-2xl p-6 shadow-2xl relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <h3 class="text-base font-bold text-slate-800 dark:text-white mb-4">修改个人昵称</h3>
        <form @submit.prevent="submitUpdateNickname" class="space-y-4">
          <div>
            <label class="block text-xs font-medium text-slate-500 mb-1">个性昵称（支持中文）</label>
            <input
              v-model="nicknameInput"
              type="text"
              required
              maxlength="16"
              placeholder="输入你的个性昵称（2-16位）"
              class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
            />
            <div class="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
              💡 提示：提交后新昵称将进入后台审核；在审核通过前，系统将继续展示原昵称。审核通过后自动生效。
            </div>
          </div>
          <div class="flex justify-end gap-2">
            <button
              type="button"
              @click="showNicknameModal = false"
              class="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 cursor-pointer border-none"
            >
              取消
            </button>
            <button
              type="submit"
              :disabled="nicknameLoading"
              class="px-5 py-2 rounded-xl text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 cursor-pointer border-none disabled:opacity-50"
            >
              {{ nicknameLoading ? '保存中...' : '保存修改' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- 弹窗：修改密码 -->
    <div
      v-if="showPasswordModal"
      class="fixed inset-0 z-9999 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      @click.self="showPasswordModal = false"
    >
      <div class="w-full max-w-sm rounded-2xl p-6 shadow-2xl relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <h3 class="text-base font-bold text-slate-800 dark:text-white mb-4">修改登录密码</h3>
        <form @submit.prevent="submitChangePassword" class="space-y-3.5">
          <div>
            <label class="block text-xs font-medium text-slate-500 mb-1">原密码</label>
            <input
              v-model="oldPassword"
              type="password"
              required
              placeholder="输入当前使用的密码"
              class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label class="block text-xs font-medium text-slate-500 mb-1">新密码（至少 6 位）</label>
            <input
              v-model="newPassword"
              type="password"
              required
              minlength="6"
              placeholder="输入新的安全密码"
              class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label class="block text-xs font-medium text-slate-500 mb-1">确认新密码</label>
            <input
              v-model="confirmPassword"
              type="password"
              required
              minlength="6"
              placeholder="再次输入新密码"
              class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div v-if="passwordError" class="text-xs text-rose-500 py-1">
            ⚠️ {{ passwordError }}
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button
              type="button"
              @click="showPasswordModal = false"
              class="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 cursor-pointer border-none"
            >
              取消
            </button>
            <button
              type="submit"
              :disabled="passwordLoading"
              class="px-5 py-2 rounded-xl text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 cursor-pointer border-none disabled:opacity-50"
            >
              {{ passwordLoading ? '提交中...' : '确认修改' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- 弹窗：注销账号 -->
    <div
      v-if="showDeletionModal"
      class="fixed inset-0 z-9999 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      @click.self="showDeletionModal = false"
    >
      <div class="w-full max-w-md rounded-2xl p-6 shadow-2xl relative bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 space-y-4">
        <div class="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
          <span class="text-xl">⚠️</span>
          <h3 class="text-base font-bold">注销账号申请</h3>
        </div>
        
        <div class="text-xs text-slate-600 dark:text-slate-300 bg-rose-50 dark:bg-rose-950/30 p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/40 leading-relaxed space-y-1">
          <div class="font-bold text-rose-600 dark:text-rose-400">注销风险提示：</div>
          <p>1. 账号注销提交后将进入后台审核（预计 1-3 个工作日完成）。</p>
          <p>2. 审核通过后，该账号的所有学习进度、跟打统计、错词本、云端备份将永久抹除且不可恢复。</p>
          <p>3. 在审核通过前，您可以随时在个人中心撤回注销申请以保留数据。</p>
        </div>

        <form @submit.prevent="submitRequestDeletion" class="space-y-3.5">
          <div>
            <label class="block text-xs font-medium text-slate-500 mb-1">注销原因</label>
            <select
              v-model="deletionReason"
              class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-white focus:outline-none focus:border-rose-500"
            >
              <option value="不再使用本系统/清空个人数据">不再使用本系统/清空个人数据</option>
              <option value="注册了多个重复账号">注册了多个重复账号</option>
              <option value="功能或体验不符合预期">功能或体验不符合预期</option>
              <option value="隐私安全顾虑">隐私安全顾虑</option>
              <option value="其他原因">其他原因</option>
            </select>
          </div>

          <div>
            <label class="block text-xs font-medium text-slate-500 mb-1">请输入登录密码以确认身份</label>
            <input
              v-model="deletionPassword"
              type="password"
              required
              placeholder="请输入当前账号的登录密码"
              class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-white focus:outline-none focus:border-rose-500"
            />
          </div>

          <div v-if="deletionError" class="text-xs text-rose-500 py-1">
            ⚠️ {{ deletionError }}
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button
              type="button"
              @click="showDeletionModal = false"
              class="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 cursor-pointer border-none"
            >
              取消
            </button>
            <button
              type="submit"
              :disabled="deletionLoading"
              class="px-5 py-2 rounded-xl text-xs font-medium text-white bg-rose-600 hover:bg-rose-500 cursor-pointer border-none disabled:opacity-50"
            >
              {{ deletionLoading ? '提交中...' : '确认申请注销' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- 登录注册弹窗 -->
    <AuthModal />
  </BasePage>
</template>

<style scoped></style>
