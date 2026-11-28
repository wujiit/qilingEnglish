<script setup lang="ts">
import { BasePage, Collapse } from '@/base'
import WeChat from '@/components/channel-icons/WeChat.vue'
import { APP_NAME, Origin } from '@/core/config/env.ts'
import { useSystemSettings } from '@/core/composables/useSystemSettings'
import { useI18n } from 'vue-i18n'
import { ref, computed, onMounted } from 'vue'

const route = useRoute()
const { t } = useI18n()
const { settings: systemSettings } = useSystemSettings()

const pageTitle = computed(() => {
  const trans = t('common_questions')
  return (trans && trans !== 'common_questions') ? trans : '常见问题与帮助中心'
})

const title = computed(() => `${APP_NAME} — ${pageTitle.value}`)

useSeoMeta({
  title: title.value,
  description: t('qa_page_desc'),
  ogTitle: title.value,
  ogDescription: t('qa_page_desc'),
  ogUrl: Origin + route.fullPath,
  twitterTitle: title.value,
  twitterDescription: t('qa_page_desc'),
})

interface FaqItem {
  id: string | number
  question: string
  answer: string | string[]
  order?: number
  enabled?: boolean
}

// 离线/初始默认问答数据 (优雅兜底保障)
const defaultFaqs: FaqItem[] = [
  {
    id: 'faq_1',
    question: '网站与核心学习功能是免费的吗？',
    answer: '平台核心的“全键盘单词跟打”、“双语阅读伴读”以及国家统考大纲词库（大学英语四六级、全国考研、高考3500等）均永久免费开放给所有学习者使用。我们坚持纯粹的工具化产品定位，为广大语言学习者打造最舒适专注的肌肉记忆训练工具。',
    order: 1,
    enabled: true
  },
  {
    id: 'faq_2',
    question: '无法输入，按下键盘没有反应怎么办？',
    answer: '1. 请检查并切换当前输入法为【纯英文输入状态】（建议轻按键盘 Shift 键切换为英文，或切换为系统自带的英文键盘），避免中文输入法的拼音候选框拦截击键；\n2. 点击页面中央的练习卡片或输入框，确保光标聚焦在跟打区域；\n3. 若在极特殊浏览器插件（如某些密码管理器或快捷键拦截脚本）干扰下，可尝试在无痕模式或更换 Chrome/Edge 浏览器访问。',
    order: 2,
    enabled: true
  },
  {
    id: 'faq_3',
    question: '学习数据保存在哪里？如何在多台电脑或手机小程序之间同步？',
    answer: '未登录状态下，学习进度保存在当前浏览器的本地缓存（IndexedDB）中。强烈建议您注册并登录记词猫账号：登录后，您的背词进度、打卡记录、错词本与专属设置将自动实时上传至云端，在任意电脑浏览器或微信小程序端登录同一账号，即可实现全端无缝同步。',
    order: 3,
    enabled: true
  },
  {
    id: 'faq_4',
    question: '系统自动规划的单词数量太多或太少，怎么调整？',
    answer: '您可以随时前往【设置】->【背词设置】，自主调整“每日新词量”与“每日复习量”（如设定为每日 20 词、30 词或 50 词）。此外，在词库选择界面中，您也可以自由选择特定章节或练习模式进行针对性突击。',
    order: 4,
    enabled: true
  },
  {
    id: 'faq_5',
    question: '完成一次练习流程是不是太冗长了？如何提升跟打效率？',
    answer: '记词猫基于科学的肌肉记忆与打字闭环设计。若希望加快节奏，您可以在设置中开启【纯词专注模式】，隐藏冗长例句；也可以在设置中根据熟练度调高打字通关阈值或开启【跳过已掌握词汇】，只跟打易错难词，大幅缩短单次学习时长。',
    order: 5,
    enabled: true
  },
  {
    id: 'faq_6',
    question: '平台是否支持艾宾浩斯记忆曲线或 FSRS 遗忘曲线算法？',
    answer: '支持！系统内建了现代 FSRS 与艾宾浩斯抗遗忘记忆算法。在打字练习过程中，系统会根据每个单词的敲击反应时间与错误次数自动评级，动态计算该单词的最佳复习间隔，在您即将遗忘的临界点精准推送复习，用最少的时间达到最佳的长期记忆效果。',
    order: 6,
    enabled: true
  },
  {
    id: 'faq_7',
    question: '能否自行添加单词、导入自定义词库或修改词条？',
    answer: '完全可以！\n1. 网页端支持在【词库】页面点击“导入词库”，上传符合格式的 JSON/Excel/TXT 词单，也可以直接在词条详情中点击编辑按钮实时修正释义或音标；\n2. 平台词库由平台团队持续自主维护更新，后台管理员也可随时批量录入或修正词条；\n3. 我们还提供了本地 AI 词库生成工具，支持输入词单批量智能生成音标、词性与精准释义。',
    order: 7,
    enabled: true
  },
  {
    id: 'faq_8',
    question: '能否自行添加或导入自己喜爱的双语读物？',
    answer: '可以。在【读物】模块中，您可以创建属于自己的个人读物专辑，并添加各章节的中英双语段落。创建完成后，即可在读物页面体验全键盘沉浸式双语伴读跟打。',
    order: 8,
    enabled: true
  },
  {
    id: 'faq_9',
    question: '怎么关闭或更换键盘打字音效？',
    answer: '前往【设置】->【声音与音效】，您可以随时开启或关闭“机械键盘敲击音”、“打错蜂鸣提示”以及“单词自动朗读发音”。平台还提供多种不同机械轴体（青轴、红轴等）音效供您随心挑选。',
    order: 9,
    enabled: true
  },
  {
    id: 'faq_10',
    question: '支持手机与微信小程序使用吗？',
    answer: '支持！我们专门打造了微信小程序【记词猫】，针对移动端触屏进行了全键盘双拇指跟打定制优化，支持手机随身背词、真人原声发音、错词消灭战、每日成就海报打卡，并且数据与电脑端账号完全实时互通！',
    order: 10,
    enabled: true
  },
  {
    id: 'faq_11',
    question: '如何向平台反馈使用问题或提出功能建议？',
    answer: '您可以直接点击网页左侧导航栏的【反馈】按钮提交意见建议；管理员后台有专人定期审阅每一条用户反馈，并根据大家的真实需求持续迭代优化平台功能。',
    order: 11,
    enabled: true
  }
]

const faqs = ref<FaqItem[]>(defaultFaqs)
const loading = ref(true)

async function loadHelpFaqs() {
  try {
    const res = await fetch('/api/system/help-faqs')
    if (res.ok) {
      const json = await res.json()
      if (json && json.code === 200 && Array.isArray(json.data) && json.data.length > 0) {
        faqs.value = json.data.map((item: any) => ({
          ...item,
          answer: typeof item.answer === 'string' ? item.answer.replace(/\\n/g, '\n') : item.answer
        }))
      }
    }
  } catch (err) {
    console.warn('Load dynamic faqs error, fallback to default:', err)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadHelpFaqs()
})
</script>

<template>
  <BasePage>
    <div class="card-white w-full center-col pb-20 p-4 sm:p-6 md:p-8">
      <div class="w-full max-w-4xl mx-auto">
        <h1 class="text-center font-bold text-2xl my-6">{{ pageTitle }}</h1>
        <div class="w-full">
          <template v-for="(item, idx) in faqs" :key="item.id || idx">
            <div v-if="idx > 0" class="line"></div>
            <Collapse :q="item.question" :a="item.answer" />
          </template>

          <div class="line"></div>

          <!-- 官方支持与社区渠道 -->
          <Collapse
            :q="'如何向开发团队反馈问题和功能需求？'"
            :a="[
              '您可以通过左侧导航栏的【反馈】页面直接提交您的宝贵建议',
              '若遇到偶现 Bug 或异常，请在反馈中详细描述触发步骤或录制短视频，以便我们快速为您定位修复',
              '欢迎加入学习交流群与广大打卡好友互动'
            ]"
          >
            <div class="flex items-center mt-3 text-slate-700">
              {{ $t('wechat_group') }}：
              <WeChat />
            </div>
            <p v-if="systemSettings.contact_email" class="mt-2 text-slate-500 text-sm">
              官方客服： <a :href="'mailto:' + systemSettings.contact_email" class="text-indigo-600 hover:underline">{{ systemSettings.contact_email }}</a>
            </p>
            <p class="mt-2 text-slate-500 text-sm">
              官网地址： <a :href="Origin" target="_blank" class="text-indigo-600 hover:underline">{{ Origin }}</a>
            </p>
          </Collapse>
        </div>
      </div>
    </div>
  </BasePage>
</template>

<style scoped lang="scss"></style>
