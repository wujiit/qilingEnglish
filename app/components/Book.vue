<script setup lang="ts">
import type { Dict } from '@/core/types'
import { Checkbox, Progress } from '@/base'
import { withAppBaseURL } from '@/core/utils/base-url'
import { watch } from 'vue'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import { useNav } from '@/core/utils'
import { getDefaultDict } from '@/core/types/func.ts'

const runtimeStore = useRuntimeStore()
const { nav } = useNav()

function handleDetail(e: MouseEvent) {
  e.stopPropagation()
  if (props.item) {
    runtimeStore.editDict = getDefaultDict(props.item)
    nav('/dict', { id: props.item.id, from: 'book' })
  }
}

interface IProps {
  item?: Partial<Dict>
  quantifier?: string
  isAdd: boolean
  showCheckbox?: boolean
  checked?: boolean
  selected?: boolean
  showProgress?: boolean
  showBottomInfo?: boolean
  isUser?: boolean //是否是用户的词典
}

const props = withDefaults(defineProps<IProps>(), {
  showProgress: true,
  showBottomInfo: true,
  isUser: false,
})

const emit = defineEmits<{
  check: []
  click: []
}>()

let imgError = $ref(false)

watch(
  () => props.item?.cover,
  () => {
    imgError = false
  }
)

const progress = $computed(() => {
  if (!props.item?.length) return 0
  return Number(((props.item?.lastLearnIndex / props.item?.length) * 100).toFixed())
})

const studyProgress = $computed(() => {
  if (!props.showProgress) return ''
  return props.item?.lastLearnIndex ? props.item?.lastLearnIndex + '/' : ''
})

const coverSrc = $computed(() => {
  return props.item?.cover ? withAppBaseURL(props.item.cover) : ''
})

function handleClick(e: MouseEvent) {
  if (props.showCheckbox) {
    e.stopPropagation()
    emit('check')
  } else {
    emit('click')
  }
}

interface BookCoverTheme {
  categoryKey: 'cn_exam' | 'intl' | 'ja' | 'ko' | 'youth' | 'code' | 'general'
  bgGradient: string
  accentColor: string
  tagText: string
  monogram: string
  watermark: string
}

// 智能实体书装帧计算引擎 (Procedural Smart Cover)
const coverTheme = $computed<BookCoverTheme>(() => {
  const name = props.item?.name || ''
  const cat = props.item?.category || ''
  const lang = props.item?.language || ''
  const tags = (props.item?.tags as string[]) || []
  const nameUpper = name.toUpperCase()
  const idStr = String(props.item?.id || props.item?.enName || '')

  // 0. 系统专属虚拟词库：错词重练、生词收藏、熟词通关
  if (idStr === 'wordWrong' || name === '错词') {
    return {
      categoryKey: 'general',
      bgGradient: 'linear-gradient(150deg, #881337 0%, #be123c 50%, #4c0519 100%)',
      accentColor: '#fb7185',
      tagText: 'REVIEW · 错词本',
      monogram: '错',
      watermark: 'WRONG',
    }
  }

  if (idStr === 'wordCollect' || name === '收藏') {
    return {
      categoryKey: 'general',
      bgGradient: 'linear-gradient(150deg, #78350f 0%, #b45309 50%, #451a03 100%)',
      accentColor: '#fbbf24',
      tagText: 'COLLECT · 生词收藏',
      monogram: '藏',
      watermark: 'STAR',
    }
  }

  if (idStr === 'wordKnown' || name === '已掌握') {
    return {
      categoryKey: 'general',
      bgGradient: 'linear-gradient(150deg, #064e3b 0%, #047857 50%, #022c22 100%)',
      accentColor: '#34d399',
      tagText: 'MASTER · 熟词本',
      monogram: '熟',
      watermark: 'KNOWN',
    }
  }

  // 1. 韩语专区 (优先判定)
  if (
    lang === 'ko' ||
    cat.includes('韩') ||
    tags.some(t => t.includes('韩') || t.includes('TOPIK') || t.includes('延世') || t.includes('四十音')) ||
    /[\uAC00-\uD7A3]|TOPIK|延世|四十音/i.test(name)
  ) {
    let monogram = '한'
    let watermark = '한국어'
    if (name.includes('四十音')) {
      monogram = 'ㄱ'
      watermark = '자모'
    } else if (name.includes('延世') || name.includes('yonsei')) {
      monogram = '延'
      watermark = '연세'
    } else if (/TOPIK\s*I(?![I])/i.test(name)) {
      monogram = 'T1'
      watermark = '초급'
    } else if (/TOPIK\s*II/i.test(name)) {
      monogram = 'T2'
      watermark = '중급'
    }

    return {
      categoryKey: 'ko',
      bgGradient: 'linear-gradient(150deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)',
      accentColor: '#818cf8',
      tagText: 'TOPIK · 韩国语',
      monogram,
      watermark,
    }
  }

  // 2. 日语专区
  if (
    lang === 'ja' ||
    cat.includes('日语') ||
    cat.includes('日本') ||
    tags.some(t => t.includes('日语') || t.includes('日本') || t.includes('JLPT') || t.includes('假名')) ||
    /[\u3040-\u309F\u30A0-\u30FF]|JLPT|N[1-5]|平假名|片假名|五十音/i.test(name)
  ) {
    let monogram = '日'
    let watermark = '日本語'
    if (name.includes('平假名')) {
      monogram = 'あ'
      watermark = '平'
    } else if (name.includes('片假名')) {
      monogram = 'ア'
      watermark = '片'
    } else if (/N1/i.test(name)) {
      monogram = 'N1'
      watermark = 'N1'
    } else if (/N2/i.test(name)) {
      monogram = 'N2'
      watermark = 'N2'
    } else if (/N3/i.test(name)) {
      monogram = 'N3'
      watermark = 'N3'
    } else if (/N4/i.test(name)) {
      monogram = 'N4'
      watermark = 'N4'
    } else if (/N5/i.test(name)) {
      monogram = 'N5'
      watermark = 'N5'
    }

    return {
      categoryKey: 'ja',
      bgGradient: 'linear-gradient(150deg, #701a28 0%, #9f1239 50%, #4c0519 100%)',
      accentColor: '#fb7185',
      tagText: 'JLPT · 日本語',
      monogram,
      watermark,
    }
  }

  // 2. 国际考试
  if (
    /IELTS|TOEFL|GRE|GMAT|SAT|ACT|BEC|雅思|托福/i.test(name) ||
    cat.includes('国际')
  ) {
    let monogram = 'INTL'
    let watermark = 'GLOBAL'
    if (/IELTS|雅思/i.test(name)) {
      monogram = 'IELTS'
      watermark = 'IELTS'
    } else if (/TOEFL|托福/i.test(name)) {
      monogram = 'TOEFL'
      watermark = 'TOEFL'
    } else if (/GRE/i.test(name)) {
      monogram = 'GRE'
      watermark = 'GRE'
    } else if (/GMAT/i.test(name)) {
      monogram = 'GMAT'
      watermark = 'GMAT'
    } else if (/SAT/i.test(name)) {
      monogram = 'SAT'
      watermark = 'SAT'
    } else if (/BEC/i.test(name)) {
      monogram = 'BEC'
      watermark = 'BEC'
    }

    return {
      categoryKey: 'intl',
      bgGradient: 'linear-gradient(150deg, #064e3b 0%, #047857 50%, #022c22 100%)',
      accentColor: '#34d399',
      tagText: 'GLOBAL · 国际认证',
      monogram,
      watermark,
    }
  }

  // 3. 中国考试
  if (
    /四级|六级|CET|考研|专四|专八|TEM|考博|专升本|自考|三级|学位/i.test(name) ||
    cat.includes('中国考试')
  ) {
    let monogram = 'EXAM'
    let watermark = 'EXAM'
    if (/CET-4|四级/i.test(name)) {
      monogram = 'CET 4'
      watermark = 'CET-4'
    } else if (/CET-6|六级/i.test(name)) {
      monogram = 'CET 6'
      watermark = 'CET-6'
    } else if (/考研/i.test(name)) {
      monogram = '考研'
      watermark = '考研'
    } else if (/TEM-4|专四/i.test(name)) {
      monogram = 'TEM 4'
      watermark = 'TEM-4'
    } else if (/TEM-8|专八/i.test(name)) {
      monogram = 'TEM 8'
      watermark = 'TEM-8'
    } else if (/考博/i.test(name)) {
      monogram = '考博'
      watermark = '博士'
    }

    return {
      categoryKey: 'cn_exam',
      bgGradient: 'linear-gradient(150deg, #1e1b4b 0%, #312e81 50%, #0f172a 100%)',
      accentColor: '#fbbf24',
      tagText: 'EXAM · 全国统考',
      monogram,
      watermark,
    }
  }

  // 4. 代码练习
  if (
    lang === 'code' ||
    cat.includes('代码') ||
    /代码|编程|前端|JS|PYTHON|JAVA|LINUX|HTML|CSS|PROGRAM/i.test(nameUpper)
  ) {
    let monogram = '</>'
    if (/PYTHON|PY/i.test(nameUpper)) monogram = 'PY'
    else if (/JS|JAVASCRIPT/i.test(nameUpper)) monogram = 'JS'
    return {
      categoryKey: 'code',
      bgGradient: 'linear-gradient(150deg, #090d16 0%, #1e293b 50%, #020617 100%)',
      accentColor: '#22d3ee',
      tagText: 'DEV · 代码词汇',
      monogram,
      watermark: '</>',
    }
  }

  // 5. 青少年英语 / K12
  let monogram = 'K12'
  let watermark = 'CORE'
  if (/高考/i.test(name)) {
    monogram = '高考'
    watermark = '高考'
  } else if (/中考/i.test(name)) {
    monogram = '中考'
    watermark = '中考'
  } else if (/小学/i.test(name)) {
    monogram = '小学'
    watermark = '小学'
  } else if (/初中/i.test(name)) {
    monogram = '初中'
    watermark = '初中'
  } else if (/高中/i.test(name)) {
    monogram = '高中'
    watermark = '高中'
  } else if (/牛津|ECDICT/i.test(name)) {
    monogram = 'OXFORD'
    watermark = 'OXFORD'
  }

  // 6. 双语读物与经典篇目
  if (
    /寓言|演讲|名著|经典|演说|日常|情景|短句/i.test(name) ||
    cat.includes('读物') ||
    cat.includes('短句') ||
    props.quantifier === '篇'
  ) {
    let monogram = '经典'
    let watermark = 'CLASSIC'
    let bgGradient = 'linear-gradient(150deg, #075985 0%, #0284c7 50%, #082f49 100%)'
    let accentColor = '#38bdf8'
    let tagText = 'READING · 双语精读'

    if (/演说|演讲/i.test(name)) {
      monogram = '演说'
      watermark = 'SPEECH'
      bgGradient = 'linear-gradient(150deg, #4c1d95 0%, #6d28d9 50%, #2e1065 100%)'
      accentColor = '#c084fc'
      tagText = 'SPEECH · 传世演说'
    } else if (/日常|情景/i.test(name)) {
      monogram = '实用'
      watermark = 'DAILY'
      bgGradient = 'linear-gradient(150deg, #065f46 0%, #059669 50%, #022c22 100%)'
      accentColor = '#34d399'
      tagText = 'LIFE · 地道日常'
    } else if (/短句/i.test(name)) {
      monogram = '短句'
      watermark = 'PHRASE'
      bgGradient = 'linear-gradient(150deg, #1e1b4b 0%, #4338ca 50%, #0f172a 100%)'
      accentColor = '#818cf8'
      tagText = 'PHRASE · 高频短句'
    } else if (/寓言/i.test(name)) {
      monogram = '寓言'
      watermark = 'FABLE'
      bgGradient = 'linear-gradient(150deg, #1e3a8a 0%, #2563eb 50%, #0f172a 100%)'
      accentColor = '#60a5fa'
      tagText = 'CLASSIC · 寓言精选'
    }

    return {
      categoryKey: 'youth',
      bgGradient,
      accentColor,
      tagText,
      monogram,
      watermark,
    }
  }

  return {
    categoryKey: 'youth',
    bgGradient: 'linear-gradient(150deg, #075985 0%, #0284c7 50%, #082f49 100%)',
    accentColor: '#38bdf8',
    tagText: 'STANDARD · 核心阶梯',
    monogram,
    watermark,
  }
})
</script>

<template>
  <div class="book-card-item" :id="`dict-${item?.id}`" v-if="!isAdd" @click="handleClick">
    <div
      class="book overflow-hidden relative select-none w-full"
      :class="[showCheckbox && 'book-selectable', (selected || checked) && 'book-selected']"
    >
      <!-- A. 有自定义封面图时展示真实大图 -->
      <img
        class="absolute inset-0 w-full h-full object-cover z-0"
        v-if="item?.cover && !imgError"
        :src="coverSrc"
        :alt="item?.name"
        loading="lazy"
        @error="imgError = true"
      />

      <!-- B. 无自定义封面图时：智能实体书装帧封面引擎 (Procedural Smart Cover) -->
      <div
        v-else
        class="smart-book-cover absolute inset-0 flex flex-col justify-between p-2.5 z-0 text-white"
        :style="{ background: coverTheme.bgGradient }"
      >
        <!-- 3D 实体书脊光泽与立体折痕 (Left Book Spine Shadow) -->
        <div class="book-spine-sheen" aria-hidden="true"></div>

        <!-- 柔和环境光晕与水印底纹 -->
        <div class="book-ambient-highlight" aria-hidden="true"></div>
        <div class="book-watermark font-mono select-none" aria-hidden="true">
          {{ coverTheme.watermark }}
        </div>

        <!-- 封面顶部：品类小标与装帧微带 -->
        <div class="relative z-1 pt-1 flex items-center justify-between">
          <span class="text-[8.5px] font-mono tracking-widest uppercase font-semibold text-white/75 truncate max-w-[85%]">
            {{ coverTheme.tagText }}
          </span>
          <span class="w-1.5 h-1.5 rounded-full" :style="{ backgroundColor: coverTheme.accentColor }"></span>
        </div>

        <!-- 封面中部：中央鎏金/精装徽标与主书名 -->
        <div class="relative z-1 flex flex-col items-center my-auto px-1 text-center">
          <!-- 核心缩写烫金徽标 -->
          <div
            class="book-monogram-shield"
            :style="{ borderColor: coverTheme.accentColor + '60' }"
          >
            <span class="monogram-text" :style="{ color: coverTheme.accentColor }">
              {{ coverTheme.monogram }}
            </span>
          </div>

          <!-- 书名排印 (自适应，高对比度，典雅无衬线/衬线微融合) -->
          <h4 class="book-cover-title line-clamp-2 mt-2 leading-tight font-bold tracking-tight">
            {{ item?.name }}
          </h4>
        </div>

        <!-- 封面底部：词汇量与许可徽标 -->
        <div class="relative z-1 flex items-center justify-between pt-1 border-t border-white/10 text-[9.5px] font-mono text-white/80">
          <span v-if="item?.license" class="truncate text-white text-[8px] font-mono tracking-wider px-1 py-0.5 rounded bg-black/40 border border-white/20" :title="item.license">{{ item.license }}</span>
          <span v-else class="truncate text-white/60 text-[8px] uppercase tracking-wider">记词猫</span>
          <span class="px-1.5 py-0.5 rounded-md bg-black/35 font-semibold text-white">
            {{ studyProgress }}{{ item?.length }}{{ quantifier }}
          </span>
        </div>
      </div>

      <!-- 进度条浮层 (有背词进度时始终展示) -->
      <div class="absolute bottom-1.5 left-2 right-2 z-2" v-if="item?.lastLearnIndex && showProgress">
        <Progress
          class="mt-1"
          :percentage="progress"
          :show-text="false"
        ></Progress>
      </div>

      <!-- 勾选框 -->
      <Checkbox
        v-if="showCheckbox"
        :model-value="checked"
        @change="$emit('check')"
        class="absolute left-2 bottom-3 z-3"
      />
      
      <!-- 自定义 / 内置微徽章 -->
      <div class="custom z-2" v-if="item?.custom">{{ $t('custom') }}</div>
      <div class="system z-2" v-else-if="item?.system">内置</div>
    </div>

    <!-- 书籍下方信息栏：书名、词数与授权来源 -->
    <div
      v-if="showBottomInfo"
      class="flex flex-col text-xs text-[var(--color-main-text)] mt-1.5 px-0.5 gap-0.5"
    >
      <div class="flex justify-between items-center gap-1.5">
        <div class="flex-1 min-w-0 truncate font-semibold text-[var(--color-main-text)]" :title="item?.name">
          {{ item?.name }}
        </div>
        <div class="text-[11px] font-mono text-[var(--color-sub-text)] shrink-0 whitespace-nowrap">
          {{ studyProgress }}{{ item?.length }}{{ quantifier }}
        </div>
      </div>
      <!-- 权威来源与授权协议展示行 -->
      <div
        v-if="item?.source || item?.license"
        class="flex items-center justify-between gap-1 text-[10.5px] text-slate-500 dark:text-slate-400 overflow-hidden"
        :title="`${item?.name}\n数据源: ${item?.source || '公开整理'}\n开源协议: ${item?.license || '公开资料'}${item?.licenseNote ? '\n说明: ' + item?.licenseNote : ''}`"
      >
        <div class="flex items-center gap-1 min-w-0 overflow-hidden">
          <span
            v-if="item?.license"
            class="px-1 py-0.2 rounded font-mono font-medium text-[9px] bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-solid border-indigo-200/80 dark:border-indigo-800/60 shrink-0"
          >
            {{ item.license }}
          </span>
          <span v-if="item?.source" class="truncate text-slate-400 dark:text-slate-500 text-[10px]">
            {{ item.source }}
          </span>
        </div>
        <span
          class="shrink-0 text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer ml-1"
          @click.stop="handleDetail"
        >
          详情
        </span>
      </div>
    </div>
  </div>

  <!-- 添加新词库卡片 -->
  <div v-else class="book-card-item" id="no-book" @click="handleClick">
    <div class="book add-book-card w-full">
      <div class="h-full center flex-col gap-2 text-slate-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
        <div class="w-10 h-10 rounded-full border border-dashed border-current flex items-center justify-center text-xl">
          <IconFluentAdd16Regular />
        </div>
        <span class="text-xs font-semibold">{{ quantifier === '篇' ? '选择读物' : ($t('add_dict') !== 'add_dict' ? $t('add_dict') : '添加词库') }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.book-card-item {
  width: var(--book-width, 9.6rem);
  max-width: 100%;
}

.book {
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 4px 12px -2px rgba(0, 0, 0, 0.12), 0 2px 4px -1px rgba(0, 0, 0, 0.08);
  border-radius: 0.5rem;
  width: 100%;
  height: auto;
  aspect-ratio: 1 / 1.4;

  &:hover {
    transform: translateY(-4px) scale(1.02);
    box-shadow: 0 12px 24px -4px rgba(0, 0, 0, 0.2), 0 4px 8px -2px rgba(0, 0, 0, 0.12);
  }
}

.add-book-card {
  width: 100%;
  height: auto;
  aspect-ratio: 1 / 1.4;
}

@media (max-width: 640px) {
  .book-card-item {
    width: 100% !important;
  }
}

.book-selectable {
  &:hover {
    border-color: var(--color-input-border);
  }
}

.book-selected {
  @apply bg-fifth;
  border-color: var(--color-select-bg) !important;
  box-shadow: 0 0 0 2px var(--color-select-bg), 0 12px 24px -4px rgba(0, 0, 0, 0.2) !important;
}

/* 3D 实体书脊拟真折痕光泽 */
.book-spine-sheen {
  position: absolute;
  top: 0;
  left: 0;
  bottom: 0;
  width: 14px;
  background: linear-gradient(
    to right,
    rgba(0, 0, 0, 0.45) 0%,
    rgba(255, 255, 255, 0.22) 25%,
    rgba(0, 0, 0, 0.18) 55%,
    rgba(255, 255, 255, 0.08) 80%,
    transparent 100%
  );
  border-right: 1px solid rgba(255, 255, 255, 0.12);
  pointer-events: none;
  z-index: 2;
}

/* 封面漫射高光 */
.book-ambient-highlight {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 85% 15%, rgba(255, 255, 255, 0.22) 0%, transparent 60%);
  pointer-events: none;
  z-index: 1;
}

/* 封面背景水印徽字 */
.book-watermark {
  position: absolute;
  right: -6px;
  bottom: 14px;
  font-size: 3rem;
  font-weight: 900;
  line-height: 1;
  color: rgba(255, 255, 255, 0.08);
  pointer-events: none;
  z-index: 1;
  letter-spacing: -0.05em;
  transform: rotate(-6deg);
  overflow: hidden;
}

/* 封面烫金徽标盾牌 */
.book-monogram-shield {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 2.8rem;
  height: 2.3rem;
  padding: 0 0.5rem;
  border-radius: 0.6rem;
  background: rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(4px);
  border: 1px solid rgba(255, 255, 255, 0.25);
  box-shadow: inset 0 1px 2px rgba(255, 255, 255, 0.2), 0 2px 6px rgba(0, 0, 0, 0.2);
}

.monogram-text {
  font-size: 0.85rem;
  font-weight: 800;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  letter-spacing: -0.02em;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
}

.book-cover-title {
  font-size: 0.8rem;
  color: #ffffff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7);
  word-break: break-word;
}

.custom {
  position: absolute;
  top: 4px;
  right: -22px;
  padding: 1px 20px;
  background: #6366f1;
  color: white;
  font-size: 11px;
  font-weight: 600;
  transform: rotate(45deg);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}

.system {
  position: absolute;
  left: 10px;
  bottom: 18px;
  border-radius: 6px;
  padding: 2px 8px;
  background: rgba(15, 23, 42, 0.75);
  backdrop-filter: blur(4px);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: white;
  font-size: 11px;
  font-weight: 600;
}

.add-book-card {
  border: 2px dashed var(--hw-border, #cbd5e1) !important;
  background: transparent !important;
  
  &:hover {
    border-color: #6366f1 !important;
    background: rgba(99, 102, 241, 0.04) !important;
  }
}
</style>
