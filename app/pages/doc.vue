<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref } from 'vue'
import { BaseButton, BasePage, Toast } from '@/base'
import QRCode from 'qrcode'
import { APP_NAME, Origin } from '@/core/config/env.ts'

const route = useRoute()
const title = APP_NAME + ' 学习资料中心'
useSeoMeta({
  title: title,
  description: '记词猫官方精选英语与多语言学习资料、高频词汇与双语读物音频合集',
  ogTitle: title,
  ogDescription: '记词猫官方精选英语与多语言学习资料、高频词汇与双语读物音频合集',
  ogUrl: Origin + route.fullPath,
  twitterTitle: title,
  twitterDescription: '记词猫官方精选英语与多语言学习资料、高频词汇与双语读物音频合集',
})

interface ResourceItem {
  id?: number | string
  name: string
  description?: string
  difficulty?: string
  link: string
  file_type?: string
  author?: string
}

interface ResourceCategory {
  id: string
  cat_id?: number
  name: string
  description?: string
  resources: ResourceItem[]
}

// 默认兜底资料库
const fallbackCategories: ResourceCategory[] = [
  {
    id: 'classics',
    name: '双语经典名著与演说',
    description: '公有领域世界名著、名家演说与实用生活情景短文，零版权争议',
    resources: [
      {
        id: 1,
        name: '伊索寓言双语精选 (龟兔赛跑、狐狸与葡萄等)',
        description: '古希腊经典寓言故事，语言通俗简练、寓意深刻，磨炼语感',
        difficulty: '分级阅读',
        link: '/book/aesop',
      },
      {
        id: 2,
        name: '经典传世名人演说 (乔布斯、马丁·路德·金、林肯等)',
        description: '收录传世名人经典演讲与思想名篇，感受震撼人心的语言魅力',
        difficulty: '思想精粹',
        link: '/book/speeches',
      },
      {
        id: 3,
        name: '实用日常情景短文 (机场、点餐、旅行场景)',
        description: '真实高频实用生活场景短文，学完即用，轻松开口交流',
        difficulty: '高频实用',
        link: '/book/daily_life',
      },
    ],
  },
  {
    id: 'exams',
    name: '大学四六级与备考',
    description: 'CET-4/6 历年真题高频核心词汇与听力专项',
    resources: [
      {
        id: 4,
        name: '大学英语四级 (CET-4) 历年真题高频核心词汇',
        description: '历年真题高频核心词汇精选，搭配例句记忆',
        difficulty: '四级核心',
        link: 'https://tt.jingxialai.com/practice-words/CET-4-frequency',
      },
      {
        id: 5,
        name: '大学英语六级 (CET-6) 高频词汇与精选短语',
        description: '六级攻坚高分词库，包含权威词性与常用翻译',
        difficulty: '六级必背',
        link: 'https://tt.jingxialai.com/dict-list',
      },
    ],
  },
  {
    id: 'japanese',
    name: '日语能力考专区',
    description: '日语五十音、JLPT N1~N5 核心词汇与精听练习',
    resources: [
      {
        id: 6,
        name: '日语平假名·片假名五十音速记练习',
        description: '五十音罗马音击键练习，标准东京音发音',
        difficulty: '零基础',
        link: 'https://tt.jingxialai.com/practice-words/japanese-hiragana',
      },
      {
        id: 7,
        name: 'JLPT N1-N5 词汇全套标准练习库',
        description: '日本语能力测试官方真题词汇，假名汉字对齐',
        difficulty: 'N1~N5',
        link: 'https://tt.jingxialai.com/dict-list?lang=ja',
      },
    ],
  },
  {
    id: 'downloads',
    name: '词库下载与打印专区',
    description: '官方精选词汇默写清单、双语背诵单及离线词库文件，支持 A4 规范打印与离线背诵',
    resources: [
      {
        id: 8,
        name: '大学英语四级 (CET-4) 核心词汇清单 (背诵版/默写版)',
        description: '提供双语中英对齐背诵单与带下划线空白默写自测单，可在词库详情页一键导出',
        difficulty: 'CET-4',
        link: '/dict?id=cet4',
      },
      {
        id: 9,
        name: '大学英语六级 (CET-6) 高频词汇速记表与离线包',
        description: '六级攻坚高频词，TXT 打印版与标准 JSON 离线数据包，进入词库点击「导出词库」即可秒级下载',
        difficulty: 'CET-6',
        link: '/dict?id=cet6',
      },
      {
        id: 10,
        name: '考研英语必背 5500 核心词汇清单与自测表',
        description: '考研大纲必背词汇，带权威词性与释义，方便随时打印随身携带记忆',
        difficulty: '考研必背',
        link: '/dict?id=kaoyan',
      },
      {
        id: 11,
        name: '全国高考英语考纲 3500 核心词汇速记与默写表',
        description: '教育部高中英语考纲必背词汇汇总，支持离线纯文本打印与一键格式化自测',
        difficulty: '高考必备',
        link: '/dict?id=gaokao',
      },
    ],
  },
]

const categories = ref<ResourceCategory[]>(fallbackCategories)
const selectedCategory = ref<string>('all')
const searchKeyword = ref<string>('')
const isLoading = ref<boolean>(false)

// 异步从后端数据库拉取资料数据
async function fetchResources() {
  isLoading.value = true
  try {
    const res = await fetch('/api/resources')
    if (res.ok) {
      const json = await res.json()
      if (json && json.code === 200 && Array.isArray(json.data) && json.data.length > 0) {
        categories.value = json.data
      }
    }
  } catch (err) {
    console.warn('获取后端学习资料失败，使用预设资料库', err)
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  fetchResources()
})

// 筛选后的分类与资源列表
const filteredCategories = computed(() => {
  const kw = searchKeyword.value.trim().toLowerCase()
  return categories.value
    .filter(cat => selectedCategory.value === 'all' || cat.id === selectedCategory.value)
    .map(cat => {
      if (!kw) return cat
      const matchedResources = cat.resources.filter(r =>
        (r.name && r.name.toLowerCase().includes(kw)) ||
        (r.description && r.description.toLowerCase().includes(kw)) ||
        (r.difficulty && r.difficulty.toLowerCase().includes(kw))
      )
      return {
        ...cat,
        resources: matchedResources,
      }
    })
    .filter(cat => cat.resources && cat.resources.length > 0)
})

// 统计总资源数
const totalCount = computed(() => {
  return categories.value.reduce((acc, cat) => acc + (cat.resources?.length || 0), 0)
})

const Dialog = defineAsyncComponent(() => import('@/base/dialog/Dialog.vue'))

// 扫码弹窗状态
const showQrDialog = ref(false)
const currentResourceName = ref('')
const qrDataUrl = ref('')

// 打开链接
function openLink(url: string) {
  if (!url) return
  window.open(url, '_blank', 'noopener,noreferrer')
}

// 复制链接
async function copyLink(url: string) {
  if (!url) return
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(url)
    } else {
      const input = document.createElement('input')
      input.value = url
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
    }
    Toast.success('资源链接已成功复制到剪贴板')
  } catch {
    Toast.info(url)
  }
}

// 显示手机访问二维码
async function showQr(url: string, name?: string) {
  currentResourceName.value = name || '学习资料'
  try {
    qrDataUrl.value = await QRCode.toDataURL(url, {
      width: 280,
      margin: 2,
      color: {
        dark: '#1e293b',
        light: '#ffffff',
      },
    })
    showQrDialog.value = true
  } catch {
    openLink(url)
  }
}

// 难度标签样式
function getDifficultyClass(difficulty?: string) {
  switch (difficulty) {
    case '入门':
    case '入门经典':
    case '零基础':
      return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
    case '基础':
    case '基础进阶':
      return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
    case '中级':
    case '四级核心':
      return 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20'
    case '进阶':
    case '六级必背':
      return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
    case '高级':
    case '入门至高阶':
      return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
    default:
      return 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-500/20'
  }
}
</script>

<template>
  <BasePage>
    <div class="w-full px-2 sm:px-4 py-6">
      <!-- 页面顶部横幅 -->
      <div class="text-center mb-8">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/50 text-xs font-semibold mb-3">
          <span>📚</span>
          <span>官方精选 · 免费高效</span>
        </div>
        <h1 class="text-3xl md:text-4xl font-extrabold text-slate-900 dark:text-white mb-3 tracking-tight">
          {{ $t('resource_sharing') }}
        </h1>
        <p class="text-base text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
          聚合经典双语读物音频、权威真题词库及多语言高效学习资料，助力打字记忆与听力突破。
        </p>
      </div>

      <!-- 搜索与分类导航栏 -->
      <div class="card-white mb-8 p-4 md:p-6 shadow-sm border border-slate-200/80 dark:border-slate-800">
        <!-- 搜索框 -->
        <div class="mb-4">
          <div class="relative max-w-md mx-auto">
            <span class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              🔍
            </span>
            <input
              v-model="searchKeyword"
              type="text"
              placeholder="搜索学习资料名称、难度或描述..."
              class="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
            />
          </div>
        </div>

        <!-- 分类选择按钮组 -->
        <div class="flex flex-wrap justify-center gap-2">
          <button
            @click="selectedCategory = 'all'"
            class="px-4 py-1.5 rounded-full text-xs md:text-sm font-medium transition"
            :class="selectedCategory === 'all'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'"
          >
            全部资料 ({{ totalCount }})
          </button>
          <button
            v-for="cat in categories"
            :key="cat.id"
            @click="selectedCategory = cat.id"
            class="px-4 py-1.5 rounded-full text-xs md:text-sm font-medium transition"
            :class="selectedCategory === cat.id
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'"
          >
            {{ cat.name }} ({{ cat.resources?.length || 0 }})
          </button>
        </div>
      </div>

      <!-- 资源内容展示区 -->
      <div v-if="filteredCategories.length > 0" class="space-y-10">
        <div v-for="cat in filteredCategories" :key="cat.id" class="space-y-4">
          <!-- 分类标题 -->
          <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 class="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span class="w-1.5 h-5 rounded-full bg-indigo-600"></span>
                <span>{{ cat.name }}</span>
              </h2>
              <p v-if="cat.description" class="text-xs md:text-sm text-slate-500 dark:text-slate-400 mt-1">
                {{ cat.description }}
              </p>
            </div>
            <span class="text-xs font-mono text-slate-400">
              共 {{ cat.resources.length }} 项
            </span>
          </div>

          <!-- 资源卡片网格 -->
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <div
              v-for="res in cat.resources"
              :key="res.id || res.name"
              class="card-white flex flex-col justify-between p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-indigo-400/50 hover:shadow-md transition group"
            >
              <div>
                <!-- 头部：标题与难度徽章 -->
                <div class="flex items-start justify-between gap-3 mb-2.5">
                  <h3 class="text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition leading-snug">
                    {{ res.name }}
                  </h3>
                  <span
                    v-if="res.difficulty"
                    class="shrink-0 px-2.5 py-0.5 rounded-full text-xs font-medium"
                    :class="getDifficultyClass(res.difficulty)"
                  >
                    {{ res.difficulty }}
                  </span>
                </div>

                <!-- 描述 -->
                <p class="text-xs md:text-sm text-slate-600 dark:text-slate-400 mb-4 line-clamp-3 leading-relaxed">
                  {{ res.description || '官方推荐精选学习资料与练习题库' }}
                </p>
              </div>

              <!-- 底部操作按钮 -->
              <div class="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5">
                  <!-- 复制链接 -->
                  <button
                    @click="copyLink(res.link)"
                    class="p-1.5 text-xs rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition"
                    title="复制链接"
                  >
                    📋 复制
                  </button>
                  <!-- 二维码 -->
                  <button
                    @click="showQr(res.link, res.name)"
                    class="p-1.5 text-xs rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition"
                    title="扫码在手机上查看"
                  >
                    📱 扫码
                  </button>
                </div>

                <!-- 立即打开 -->
                <button
                  @click="openLink(res.link)"
                  class="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition flex items-center gap-1"
                >
                  <span>立即访问</span>
                  <span>➔</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 无搜索结果提示 -->
      <div v-else class="text-center py-16 card-white">
        <div class="text-4xl mb-3">🔍</div>
        <p class="text-slate-600 dark:text-slate-400 text-sm">
          未检索到与 "{{ searchKeyword }}" 相关的学习资料
        </p>
        <button
          @click="searchKeyword = ''; selectedCategory = 'all'"
          class="mt-3 text-xs text-indigo-600 hover:underline"
        >
          清空搜索条件
        </button>
      </div>

      <!-- 页面底部温馨提示与反馈通道 -->
      <div class="mt-12 pt-8 border-t border-slate-200 dark:border-slate-800">
        <div class="card-white p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-4">
          <div class="space-y-1.5 text-center md:text-left">
            <div class="text-base font-bold text-slate-900 dark:text-white flex items-center justify-center md:justify-start gap-2">
              <span>💡</span>
              <span>温馨提示与反馈通道</span>
            </div>
            <p class="text-xs md:text-sm text-slate-500 dark:text-slate-400 max-w-xl">
              所有学习资料均由记词猫官方团队收集与整理，仅供个人学习与交流使用。如发现链接失效或需要扩充更多词库与读物，欢迎随时向我们反馈！
            </p>
          </div>
          <NuxtLink
            to="/feedback"
            class="shrink-0 px-5 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-sm font-semibold transition flex items-center gap-1.5"
          >
            <span>💬</span>
            <span>提交意见与建议</span>
          </NuxtLink>
        </div>
      </div>
    </div>

    <!-- 手机扫码弹窗 -->
    <Dialog v-model="showQrDialog" title="手机扫码访问资源">
      <div class="w-80 max-w-full p-6 pt-2 flex flex-col items-center">
        <p class="text-center text-slate-700 dark:text-slate-200 text-sm font-bold mb-4 line-clamp-2">
          {{ currentResourceName }}
        </p>
        <div class="bg-white p-3 rounded-2xl shadow-sm border border-slate-100">
          <img v-if="qrDataUrl" :src="qrDataUrl" alt="QR Code" class="w-56 h-56 rounded-lg" />
        </div>
        <p class="text-center text-slate-500 dark:text-slate-400 text-xs mt-4">
          使用手机微信或浏览器扫码直达资料地址
        </p>
      </div>
    </Dialog>
  </BasePage>
</template>
