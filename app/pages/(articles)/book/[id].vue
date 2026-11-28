<script setup lang="ts">
import Empty from '@/components/Empty.vue'
import ArticleList from '@/components/list/ArticleList.vue'
import { useBaseStore } from '@/core/stores/base.ts'
import type { Article, Dict, Sentence, Statistics } from '@/core/types/types.ts'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import { BackIcon, BaseButton, BaseIcon, Switch, Toast, VolumeIcon } from '@/base'
import { useRoute, useRouter } from 'vue-router'
import EditBook from '@/components/article/EditBook.vue'
import EditSingleArticleModal from '@/components/article/EditSingleArticleModal.vue'
import { computed, onMounted, onUnmounted, watch } from 'vue'
import {
  _dateFormat,
  _getDictDataByUrl,
  _nextTick,
  ensureCustomDictCopy,
  findOfficialSourceDict,
  msToHourMinute,
  resourceWrap,
  total,
  useNav,
} from '@/core/utils'
import { getDefaultArticle, getDefaultDict } from '@/core/types/func.ts'
import ArticleAudio from '@/components/article/ArticleAudio.vue'
import Book from '@/components/Book.vue'
import { MessageBox } from '@/core/utils/MessageBox.tsx'
import { useSettingStore } from '@/core/stores/setting.ts'
import { useFetch } from '@vueuse/core'
import { DICT_LIST } from '@/core/config/env.ts'
import { useGetDict } from '@/core/hooks/dict.ts'
import { DictType, PracticeArticleWordType } from '@/core/types/enum.ts'
import { usePracticeWordPersistence } from '@/core/composables/usePracticePersistence.ts'
import { getPracticeArticleCacheLocal } from '@/core/utils/cache.ts'
import { genArticleSectionData, usePlayArticleTextAudio, usePlaySentenceAudio } from '@/core/hooks/article.ts'
import ClickableEnglishText from '@/components/word/ClickableEnglishText.vue'
import ClickableWord from '@/components/word/ClickableWord.vue'
import WordLookupPopover from '@/components/word/WordLookupPopover.vue'
import TypingSentence from '~/components/practice-sentences/TypingSentence.vue'

const { t } = useI18n()

const runtimeStore = useRuntimeStore()
const settingStore = useSettingStore()
const store = useBaseStore()
const router = useRouter()
const route = useRoute()
const { nav } = useNav()

const practice = usePracticeWordPersistence()
// useHead({
//   title: `${runtimeStore.editDict.name ?? ''}`,
// })

let isEdit = $ref(false)
let isAdd = $ref(false)
let studyLoading = $ref(false)
let _copyData: Dict | null = null // createCopy 生成的副本数据，作为 initialData 传给 EditBook
let articleRef = $ref<HTMLDivElement>()
let audioRef = $ref<HTMLAudioElement>()

let selectArticle: Article = $ref(getDefaultArticle({ id: -1 }))
let showArticleModal = $ref(false)
let currentEditingArticle = $ref<Article>(getDefaultArticle())

function handleAddArticle() {
  currentEditingArticle = getDefaultArticle({
    id: 'article-' + Date.now(),
    title: '',
    titleTranslate: '',
    text: '',
    textTranslate: '',
  })
  showArticleModal = true
}

function handleEditArticle(item: Article) {
  currentEditingArticle = cloneDeep(item)
  showArticleModal = true
}

function handleSaveArticle(val: Article) {
  showArticleModal = false
  if (!val.title) {
    val.title = '未命名篇目'
  }
  if (!val.sections?.length) {
    genArticleSectionData(val)
  }
  const book = runtimeStore.editDict
  if (!book.articles) {
    book.articles = []
  }
  const rIndex = book.articles.findIndex((v: Article) => v.id === val.id)
  if (rIndex > -1) {
    book.articles[rIndex] = cloneDeep(val)
    Toast.success(t('article_modify_success'))
  } else {
    book.articles.push(cloneDeep(val))
    book.length = book.articles.length
    Toast.success(t('article_add_success'))
  }

  let bIndex = store.article.bookList.findIndex(v => v.id === book.id)
  if (bIndex > -1) {
    store.article.bookList[bIndex] = getDefaultDict(book)
  } else {
    store.article.bookList.push(getDefaultDict(book))
  }

  selectArticle = cloneDeep(val)
}

function handleDeleteArticle(item: Article) {
  MessageBox.confirm(
    t('confirm_delete_article'),
    t('delete_article_title'),
    () => {
      const book = runtimeStore.editDict
      const idx = book.articles.findIndex((v: Article) => v.id === item.id)
      if (idx > -1) {
        book.articles.splice(idx, 1)
        book.length = book.articles.length
        let bIndex = store.article.bookList.findIndex(v => v.id === book.id)
        if (bIndex > -1) {
          store.article.bookList[bIndex] = getDefaultDict(book)
        }
        selectArticle = getDefaultArticle({ id: -1, title: '介绍' })
        Toast.success(t('article_delete_success'))
      }
    },
    null,
    null,
    { t }
  )
}

function handleCheckedChange(val) {
  selectArticle = getDefaultArticle(val.item)
  if (!selectArticle?.sections?.length) {
    genArticleSectionData(selectArticle)
  }
}

async function startPractice() {
  let sbook = runtimeStore.editDict
  if (!sbook.articles.length) {
    return Toast.warning(t('no_articles_to_study'))
  }

  studyLoading = true
  const cache = await getPracticeArticleCacheLocal()
  if (cache) {
    let currentArticle = store.sbook.articles[store.sbook.lastLearnIndex]
    let data: Partial<Statistics> & { title: string; articleId: number } = {
      articleId: Number(currentArticle?.id),
      title: currentArticle?.title,
      spend: cache?.statStoreData?.spend,
      startDate: cache?.statStoreData?.startDate,
      total: cache?.statStoreData?.total,
      wrong: cache?.statStoreData?.wrong,
    }
    store.sbook.statistics.push(data as any)
    await practice.clear()
  }
  await store.changeBook(sbook)
  studyLoading = false

  window.umami?.track('startStudyArticle', {
    name: sbook.name,
    custom: sbook.custom,
    complete: sbook.complete,
    s: `name:${sbook.name},index:${sbook.lastLearnIndex},title:${sbook.articles[sbook.lastLearnIndex].title}`,
  })
  nav('/practice-articles/' + sbook.id)
}

const showBookDetail = computed(() => {
  return !(isAdd || isEdit)
})

const { loading } = useGetDict()

function createCopy() {
  // 生成副本数据，不写入 store。经由 initialData 传给 EditBook，确认后才写入
  const copy = ensureCustomDictCopy(runtimeStore.editDict)
  copy.name = runtimeStore.editDict.name + ' (副本)'
  _copyData = copy
  isAdd = true
}

onMounted(async () => {
  // id='new' 或 ?isAdd=true 均为新建场景（兼容从 /book/new 进入）
  if (route.query?.isAdd || route.params?.id === 'new') {
    isAdd = true
    runtimeStore.editDict = getDefaultDict()
  } else {
    await ensureBookLoaded()
  }
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
})

function handleResize() {
  if (displayMode === 'inline') {
    positionTranslations()
  }
}

function formClose() {
  if (isEdit) {
    isEdit = false
  } else if (isAdd) {
    if (_copyData) {
      // 创建副本场景：取消回到书籍详情
      _copyData = null
      isAdd = false
    } else {
      // 直接新建场景（/book/new）：取消返回上一页
      router.back()
    }
  } else {
    router.back()
  }
}

function handleSubmit() {
  _copyData = null
  isEdit = false
  isAdd = false
}

const { data: book_list } = useFetch(resourceWrap(DICT_LIST.ARTICLE.ALL)).json()

async function ensureBookLoaded() {
  const paramId = String(route.params?.id || '')
  if (!paramId || paramId === 'new') return

  // 1. 获取官方书籍列表进行元数据核对与补全
  let officialList: any[] = (book_list.value as any[]) || []
  if (!officialList.length) {
    try {
      officialList = await fetch(resourceWrap(DICT_LIST.ARTICLE.ALL)).then(r => r.json())
    } catch (e) {
      console.warn('获取官方读物列表失败', e)
    }
  }

  let official = Array.isArray(officialList)
    ? officialList.find(v => String(v.id) === paramId || v.enName === paramId)
    : null

  // 2. 检查 runtimeStore.editDict 是否需要初始化/对齐当前路由
  if (!runtimeStore.editDict?.id || String(runtimeStore.editDict.id) !== paramId) {
    let existing = store.article.bookList.find(v => String(v.id) === paramId || v.enName === paramId)
    if (existing) {
      runtimeStore.editDict = existing
    } else if (official) {
      runtimeStore.editDict = getDefaultDict(official)
    }
  }

  // 3. 补全封面、名称、描述
  if (official && runtimeStore.editDict) {
    if (official.cover && runtimeStore.editDict.cover !== official.cover) {
      runtimeStore.editDict.cover = official.cover
    }
    if (official.name && !runtimeStore.editDict.name) {
      runtimeStore.editDict.name = official.name
    }
    if (official.description && !runtimeStore.editDict.description) {
      runtimeStore.editDict.description = official.description
    }
    if (official.url && !runtimeStore.editDict.url) {
      runtimeStore.editDict.url = official.url
    }
    // 同步给 store.article.bookList
    let bIdx = store.article.bookList.findIndex(v => String(v.id) === paramId || v.enName === paramId)
    if (bIdx > -1) {
      if (official.cover) store.article.bookList[bIdx].cover = official.cover
      if (official.name) store.article.bookList[bIdx].name = official.name
      if (official.description) store.article.bookList[bIdx].description = official.description
    }
  }

  // 4. 若无篇目且有 url，自动异步加载篇目内容
  if (runtimeStore.editDict?.url && (!runtimeStore.editDict.articles || !runtimeStore.editDict.articles.length)) {
    try {
      let loaded = await _getDictDataByUrl(runtimeStore.editDict, DictType.article)
      if (loaded?.articles?.length) {
        runtimeStore.editDict.articles = loaded.articles
        runtimeStore.editDict.length = loaded.articles.length
      }
    } catch (err) {
      console.error('加载文章内容失败', err)
    }
  }
}

watch(
  () => book_list.value,
  () => {
    ensureBookLoaded()
  }
)

function reset() {
  MessageBox.confirm(
    '继续此操作会重置所有篇目，并从官方读物库获取最新篇目列表，学习记录不会被重置。确认恢复默认吗？',
    '恢复默认',
    async () => {
      let dict = findOfficialSourceDict(book_list.value ?? [], runtimeStore.editDict) as Dict
      if (dict && dict.id) {
        dict = await _getDictDataByUrl(dict, DictType.article)
        let rIndex = store.article.bookList.findIndex(v => v.id === runtimeStore.editDict.id)
        if (rIndex > -1) {
          let item = store.article.bookList[rIndex]
          item.articles = dict.articles
          item.length = dict.articles.length
          item.url = dict.url
          item.cover = dict.cover
          item.description = dict.description
          item.name = dict.name
          item.category = dict.category
          item.tags = dict.tags
          item.enName = dict.enName
          item.sourceId = String(dict.id)
          if (item.lastLearnIndex >= item.articles.length) {
            item.lastLearnIndex = Math.max(item.articles.length - 1, 0)
          }
          runtimeStore.editDict = item
          Toast.success('恢复成功')
          return
        }
      }
      Toast.error('恢复失败')
    },
    null,
    null,
    { t }
  )
}

const currentPractice = $computed(() => {
  if (runtimeStore.editDict.statistics?.length) {
    return runtimeStore.editDict.statistics.filter(v => v.title === selectArticle.title)
  }
  return []
})

const totalSpend = $computed(() => {
  if (runtimeStore.editDict.statistics?.length) {
    return msToHourMinute(total(runtimeStore.editDict.statistics, 'spend'))
  }
  return 0
})

function next() {
  if (!settingStore.articleAutoPlayNext) return
  startPlay = true
  let index = runtimeStore.editDict.articles.findIndex(v => v.id === selectArticle.id)
  if (index > -1) {
    //如果是最后一个
    if (index === runtimeStore.editDict.articles.length - 1) index = -1
    selectArticle = runtimeStore.editDict.articles[index + 1]
  }
}

const list = $computed(() => {
  return [
    getDefaultArticle({
      title: '介绍',
      id: -1,
    }),
  ].concat(runtimeStore.editDict.articles)
})

let showTranslate = $ref(true)
let startPlay = $ref(false)
let displayMode = $ref<'card' | 'inline' | 'line'>('line')
let articleWrapperRef = $ref<HTMLElement>()

const handleVolumeUpdate = (volume: number) => {
  settingStore.articleSoundVolume = volume
}

const handleSpeedUpdate = (speed: number) => {
  settingStore.articleSoundSpeed = speed
}

const { playArticleTextAudio } = usePlayArticleTextAudio()

function playArticleTitleAudio() {
  playArticleTextAudio({ text: selectArticle.title }, audioRef)
}

function playArticleQuestionAudio() {
  if (!selectArticle?.question?.text) return
  playArticleTextAudio(
    {
      text: selectArticle.question.text,
      start: selectArticle.question.start,
      end: selectArticle.question.end,
    },
    audioRef
  )
}

function playArticleQuoteAudio() {
  if (!selectArticle?.quote?.text) return
  playArticleTextAudio(
    {
      text: selectArticle.quote.text,
      start: selectArticle.quote.start,
      end: selectArticle.quote.end,
    },
    audioRef
  )
}

// 计算段落数量
const paragraphCount = $computed(() => {
  if (!selectArticle.text) return 0
  return selectArticle.text.split('\n\n').filter(p => p.trim()).length
})

// 判断是否应该在段落下显示译文（card 模式且段落数 > 1）
const shouldShowInlineTranslation = $computed(() => {
  return displayMode === 'card' && paragraphCount > 1
})

// 翻译排版已升级为纯文档流排版，彻底消除重叠错位

watch(
  () => selectArticle.id,
  () => {
    _nextTick(() => {
      articleRef?.scrollTo(0, 0)
    })
  }
)

const { playSentenceAudio } = usePlaySentenceAudio()

function play(sentence: Sentence, onEnd: () => void) {
  playSentenceAudio(sentence, audioRef, onEnd)
}
</script>

<template>
  <div class="center h-screen">
    <div
      class="bg-second w-full 3xl:w-7/10 2xl:w-8/10 xl:w-full 2xl:card 2xl:h-[97vh] h-full p-3 box-border overflow-hidden mb-0"
    >
      <div class="flex box-border flex-col h-full" v-if="showBookDetail" v-loading="loading">
        <div class="dict-header flex justify-between items-center relative">
          <div class="flex gap-space">
            <BackIcon class="dict-back z-2" />
            <div class="dict-title text-2xl text-align-center">{{ runtimeStore.editDict.name }}</div>
          </div>
          <div class="dict-actions flex gap-2">
            <BaseButton
              v-if="runtimeStore.editDict.custom"
              type="primary"
              class="font-medium shadow-sm"
              @click="handleAddArticle"
            >
              + 添加篇目
            </BaseButton>
            <BaseButton v-if="runtimeStore.editDict.custom && runtimeStore.editDict.url" type="info" @click="reset">
              {{ $t('restore_default') }}
            </BaseButton>
            <BaseButton v-if="!runtimeStore.editDict.custom" type="info" @click="createCopy">{{
              $t('create_copy')
            }}</BaseButton>
            <BaseButton
              v-if="runtimeStore.editDict.custom"
              :loading="studyLoading || loading"
              type="info"
              @click="isEdit = true"
              >{{ $t('edit') }}</BaseButton
            >
            <BaseButton :loading="studyLoading || loading" @click="startPractice">{{ $t('learn') }}</BaseButton>
          </div>
        </div>
        <div class="flex flex-1 overflow-hidden mt-3">
          <div class="3xl:w-80 2xl:w-60 xl:w-55 lg:w-50 flex">
            <ArticleList
              :show-desc="true"
              v-if="list.length"
              @click="handleCheckedChange"
              :list="list"
              :active-id="selectArticle.id"
            >
            </ArticleList>
            <Empty v-else />
          </div>
          <div class="flex-1 shrink-0 pl-4 flex flex-col overflow-hidden">
            <template v-if="selectArticle.id">
              <template v-if="selectArticle.id === -1">
                <div class="flex items-start gap-6 mt-3">
                  <div class="shrink-0 pointer-events-none">
                    <Book
                      :is-add="false"
                      :item="runtimeStore.editDict"
                      :show-bottom-info="false"
                      :show-progress="false"
                      :show-checkbox="false"
                      quantifier="篇"
                    />
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="text-2xl font-bold mb-2 text-slate-800 dark:text-slate-100 flex items-center gap-3">
                      <span>{{ runtimeStore.editDict.name }}</span>
                      <span
                        v-if="runtimeStore.editDict.custom"
                        class="text-xs px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-medium"
                      >
                        {{ $t('custom') }}
                      </span>
                      <span
                        v-else
                        class="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 font-medium"
                      >
                        官方读物
                      </span>
                    </div>
                    <div class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                      {{ runtimeStore.editDict.description || '暂无简介' }}
                    </div>
                    <div class="flex items-center gap-3 mt-4 text-xs font-mono">
                      <span class="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border border-slate-200/60 dark:border-slate-700/60">
                        篇目数量：{{ runtimeStore.editDict.articles?.length || 0 }} 篇
                      </span>
                      <span v-if="totalSpend" class="px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-semibold border border-indigo-200/40 dark:border-indigo-800/40">
                        {{ $t('total_study_time') }}：{{ totalSpend }}
                      </span>
                    </div>
                  </div>
                </div>
                <div class="text-base mt-4" v-if="totalSpend">{{ $t('total_study_time') }}：{{ totalSpend }}</div>

                <!-- 针对合集为空时的友好引导卡片 -->
                <div
                  v-if="!runtimeStore.editDict.articles?.length"
                  class="mt-8 p-8 rounded-2xl border-2 border-dashed border-[#409eff]/30 bg-[#409eff]/5 flex flex-col items-center justify-center text-center max-w-2xl"
                >
                  <div class="text-5xl mb-3">📖</div>
                  <div class="text-xl font-bold text-gray-800 dark:text-gray-100 mb-2">
                    {{ runtimeStore.editDict.custom ? '当前合集还没有篇目' : '该读物暂无内容' }}
                  </div>
                  <div class="text-sm text-gray-500 max-w-lg mb-6 leading-relaxed">
                    {{
                      runtimeStore.editDict.custom
                        ? '这是您的个人专属读物合集。您可以录入自己的双语短文进行打字练习，也可以直接前往「读物库」挑选系统预置的经典双语名篇读物。'
                        : '您可以前往「读物库」挑选其他精品读物。'
                    }}
                  </div>
                  <div class="flex gap-4 flex-wrap justify-center">
                    <BaseButton
                      v-if="runtimeStore.editDict.custom"
                      type="primary"
                      size="large"
                      class="font-medium shadow-sm hover:scale-105 transition-all"
                      @click="handleAddArticle"
                    >
                      ✍️ 录入第一篇读物
                    </BaseButton>
                    <BaseButton
                      type="info"
                      size="large"
                      class="font-medium hover:scale-105 transition-all"
                      @click="router.push('/book-list')"
                    >
                      📚 浏览官方读物库
                    </BaseButton>
                  </div>
                </div>
              </template>
              <template v-else>
                <div ref="articleRef" class="flex-1 overflow-auto pb-30">
                  <div>
                    <div class="flex justify-between items-center relative">
                      <span>
                        <span class="inline-flex items-center gap-1">
                          <ClickableEnglishText
                            class="text-3xl"
                            :text="selectArticle.title"
                            word=""
                            :dictation="false"
                            :high-light="false"
                          />
                          <VolumeIcon :simple="true" :title="$t('play')" :cb="playArticleTitleAudio" />
                        </span>
                        <span class="ml-6 text-2xl" v-if="showTranslate">{{ selectArticle.titleTranslate }}</span>
                      </span>
                      <div class="flex items-center gap-2" v-if="runtimeStore.editDict.custom">
                        <BaseButton size="small" type="info" @click="handleEditArticle(selectArticle)">
                          ✏️ 编辑此篇
                        </BaseButton>
                        <BaseButton size="small" type="danger" @click="handleDeleteArticle(selectArticle)">
                          🗑️ 删除
                        </BaseButton>
                      </div>
                    </div>

                    <div class="mt-2 text-2xl" v-if="selectArticle?.question?.text">
                      <div class="inline-flex items-center gap-1 flex-wrap">
                        <span>Question:</span>
                        <ClickableEnglishText
                          :text="selectArticle?.question?.text"
                          word=""
                          :dictation="false"
                          :high-light="false"
                        />
                        <VolumeIcon :simple="true" :title="$t('play')" :cb="playArticleQuestionAudio" />
                      </div>
                      <div
                        class="text-xl color-translate-second"
                        v-if="showTranslate && (displayMode !== 'card' || shouldShowInlineTranslation)"
                      >
                        {{ $t('question') }}: {{ selectArticle?.question?.translate }}
                      </div>
                    </div>
                  </div>

                  <div
                    class="article-content mt-6"
                    ref="articleWrapperRef"
                  >
                    <!-- 1. 逐句对照模式 (line) - 默认精读，零重叠 -->
                    <div v-if="displayMode === 'line'" class="sentence-mode space-y-3">
                      <template v-for="(sections, i) in selectArticle.sections">
                        <div
                          v-for="(sentence, j) in sections"
                          :key="`${selectArticle.id}-${i}-${j}`"
                          class="sentence-row p-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.06] hover:border-[#409eff]/30 transition-all"
                        >
                          <div class="sentence-en text-xl md:text-2xl font-serif text-gray-900 dark:text-gray-100 flex items-start gap-1 leading-relaxed">
                            <TypingSentenceItem
                              :sentence="sentence"
                              :active="false"
                              :play="play"
                              :show-play-button="true"
                              :index="`${i}-${j}`"
                            />
                          </div>
                          <div
                            v-if="showTranslate && sentence.translate"
                            class="sentence-zh mt-1.5 text-base md:text-lg text-gray-500 dark:text-gray-400 font-normal leading-relaxed pl-1"
                          >
                            {{ sentence.translate }}
                          </div>
                        </div>
                      </template>
                    </div>

                    <!-- 2. 段落卡片对照模式 (card) -->
                    <div v-else-if="displayMode === 'card'" class="card-mode space-y-6">
                      <div
                        v-for="(sections, i) in selectArticle.sections"
                        :key="`card-para-${i}`"
                        class="paragraph-box p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.06]"
                      >
                        <div class="paragraph-en text-xl md:text-2xl font-serif leading-relaxed text-gray-900 dark:text-gray-100">
                          <TypingSentenceItem
                            v-for="(sentence, j) in sections"
                            :key="`${selectArticle.id}-${i}-${j}`"
                            :index="`${i}-${j}`"
                            :sentence="sentence"
                            :active="false"
                            :play="play"
                            :show-play-button="true"
                          />
                        </div>
                        <div
                          v-if="showTranslate && selectArticle.textTranslate"
                          class="paragraph-zh mt-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] text-base md:text-lg text-gray-600 dark:text-gray-300 font-normal leading-relaxed"
                        >
                          {{ selectArticle.textTranslate.split('\n\n')[i] || '' }}
                        </div>
                      </div>
                    </div>

                    <!-- 3. 经典连续纯英文排版模式 (inline) -->
                    <div v-else class="flow-mode">
                      <article class="text-xl md:text-2xl font-serif leading-loose text-gray-900 dark:text-gray-100 space-y-6">
                        <div v-for="(sections, i) in selectArticle.sections" :key="`inline-para-${i}`" class="mb-5 leading-loose">
                          <TypingSentenceItem
                            v-for="(sentence, j) in sections"
                            :key="`${selectArticle.id}-${i}-${j}`"
                            :index="`${i}-${j}`"
                            :sentence="sentence"
                            :active="false"
                            :play="play"
                            :show-play-button="true"
                          />
                        </div>
                      </article>

                      <div
                        v-if="showTranslate && selectArticle.textTranslate"
                        class="mt-8 p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.06]"
                      >
                        <div class="text-base font-bold text-gray-800 dark:text-gray-200 mb-2">
                          📖 参考译文
                        </div>
                        <div class="text-base md:text-lg text-gray-600 dark:text-gray-400 space-y-3 leading-relaxed">
                          <p v-for="(t, i) in selectArticle.textTranslate.split('\n\n')" :key="`trans-${i}`">
                            {{ t }}
                          </p>
                        </div>
                      </div>
                    </div>

                    <!-- 引用/结尾语 (Quote) -->
                    <div class="mt-6 text-right italic" v-if="selectArticle?.quote?.text">
                      <div class="inline-flex items-center gap-1 justify-end flex-wrap">
                        <ClickableEnglishText
                          class="text-xl text-gray-700 dark:text-gray-300"
                          :text="selectArticle.quote.text"
                          word=""
                          :dictation="false"
                          :high-light="false"
                        />
                        <VolumeIcon :simple="true" :title="$t('play')" :cb="playArticleQuoteAudio" />
                      </div>
                      <div class="text-sm text-gray-400 mt-1" v-if="showTranslate && selectArticle?.quote?.translate">
                        {{ selectArticle.quote.translate }}
                      </div>
                    </div>
                  </div>
                  <template v-if="currentPractice.length">
                    <div class="line my-10"></div>
                    <div class="font-family text-base pr-2">
                      <div class="text-2xl font-bold">{{ $t('study_record') }}</div>
                      <div class="mt-1 mb-3">
                        {{ $t('total_study_time') }}：{{ msToHourMinute(total(currentPractice, 'spend')) }}
                      </div>
                      <div
                        class="item border border-item border-solid mt-2 p-2 bg-[var(--bg-history)] rounded-md flex justify-between"
                        v-for="i in currentPractice"
                      >
                        <span class="color-gray">{{ _dateFormat(i.startDate) }}</span>
                        <span>{{ msToHourMinute(i.spend) }}</span>
                      </div>
                    </div>
                  </template>
                </div>
                <div
                  class="border-t-1 border-t-gray-300 dark:border-t-gray-700 border-solid border-0 flex items-center justify-between gap-2 pt-3"
                >
                  <ArticleAudio
                    ref="audioRef"
                    :article="selectArticle"
                    @update-speed="handleSpeedUpdate"
                    @update-volume="handleVolumeUpdate"
                    :autoplay="settingStore.articleAutoPlayNext && startPlay"
                    @ended="next"
                  />
                  <div class="flex items-center gap-2">
                    <span>{{ $t('play_next_after_end') }}</span>
                    <Switch v-model="settingStore.articleAutoPlayNext" />
                    <BaseIcon :title="$t('toggle_translation')" @click="showTranslate = !showTranslate">
                      <IconPhTranslate v-if="showTranslate" />
                      <IconFluentTranslateOff16Regular v-else />
                    </BaseIcon>
                    <BaseIcon
                      :title="$t('line_by_line')"
                      :active="displayMode === 'inline'"
                      @click="displayMode = 'inline'"
                    >
                      <IconFluentTextPositionThrough20Regular />
                    </BaseIcon>
                    <BaseIcon :title="$t('single_line')" :active="displayMode === 'line'" @click="displayMode = 'line'">
                      <IconFluentTextAlignLeft16Regular />
                    </BaseIcon>
                    <BaseIcon :title="$t('comparison')" :active="displayMode === 'card'" @click="displayMode = 'card'">
                      <IconFluentAlignSpaceFitVertical20Regular />
                    </BaseIcon>
                  </div>
                </div>
              </template>
            </template>
            <Empty v-else />
          </div>
        </div>
      </div>
      <div class="" v-else>
        <div class="dict-header flex justify-between items-center relative">
          <BackIcon class="dict-back z-2" @click="formClose" />
          <div class="dict-title absolute text-2xl text-align-center w-full">
            {{ isAdd ? $t('create_book') : $t('edit_book') }}
          </div>
        </div>
        <div class="center">
          <EditBook
            :is-add="isAdd"
            :is-book="true"
            :initial-data="_copyData"
            @close="formClose"
            @submit="handleSubmit"
          />
        </div>
      </div>
    </div>
  </div>
  <WordLookupPopover />
  <EditSingleArticleModal
    v-model="showArticleModal"
    :article="currentEditingArticle"
    @save="handleSaveArticle"
  />
</template>

<style scoped lang="scss">
.dict-detail-card {
  height: calc(100vh - 3rem);
}

.dict-header {
  gap: 0.5rem;
}

.dict-actions {
  flex-wrap: wrap;
}

// 打字式显示模式样式（复用 TypingArticle 的样式）
$translate-lh: 3.2;
$article-lh: 2.4;

.article-content {
  position: relative;
  font-size: 1.6rem;
  line-height: 1;

  &.tall {
    line-height: $article-lh;
    color: var(--color-article);
  }

  .article-row {
    word-break: keep-all;
    word-wrap: break-word;
    white-space: pre-wrap;
  }

  .trans-row {
    @apply cn-article-family font-bold;
  }

  article {
    @apply en-article-family;
  }

  .translate {
    @apply absolute top-0 left-0 h-full w-full text-xl pointer-events-none font-bold cn-article-family;
    line-height: $translate-lh;
    letter-spacing: 0.2rem;

    .row {
      @apply absolute left-0 w-full opacity-0 transition-all duration-300;
    }
  }
}

.space {
  @apply inline-block w-2 transition-all duration-300;
}

.sentence-translate-mobile {
  display: none;
  margin-top: 0.4rem;
  font-size: 0.9rem;
  line-height: 1.4;
  color: var(--color-font-3);
  font-family: var(--zh-article-family);
  word-break: break-word;
}

.tall {
  :deep(.sentence-item) {
    line-height: 2;
  }
}
</style>
