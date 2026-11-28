<script setup lang="ts">
import { _getDictDataByUrl, _nextTick, groupBy, isMobile, loadJsLib, resourceWrap, useNav } from '@/core/utils'
import { BackIcon, BaseButton, BaseIcon, BaseInput, BasePage } from '@/base'
import type { DictResource } from '@/core/types/types.ts'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import Empty from '@/components/Empty.vue'
import DictList from '@/components/list/DictList.vue'
import DictGroup from '@/components/list/DictGroup.vue'
import { useBaseStore } from '@/core/stores/base.ts'
import { useRoute, useRouter } from 'vue-router'
import { computed, watch } from 'vue'
import { getDefaultDict } from '@/core/types/func.ts'
import { useFetch } from '@vueuse/core'
import { DICT_LIST, LIB_JS_URL, TourConfig } from '@/core/config/env.ts'
import { useSettingStore } from '@/core/stores/setting.ts'
import { useSystemSettings } from '@/core/composables/useSystemSettings'
import { usePracticeWordPersistence } from '@/core/composables/practice-words/practice-word-session.ts'
import { getCurrentStudyWord } from '@/core/hooks/dict.ts'

const { nav } = useNav()
const runtimeStore = useRuntimeStore()
const settingStore = useSettingStore()
const store = useBaseStore()
const router = useRouter()
const route = useRoute()
const wordPersistence = usePracticeWordPersistence()
const { settings: systemSettings } = useSystemSettings()

let currentLangTab = $ref<string>((route.query?.lang as string) || 'all')

watch(
  () => route.query?.lang,
  val => {
    if (val) {
      currentLangTab = val as string
    }
  }
)

async function selectDict(e: { dict: DictResource }) {
  if (e.dict.support_practice === false) {
    alert('该词库/合集在后台未开启「键盘跟打」支持。\n如需练习，请在管理后台开启该合集的跟打权限，或选择其他支持跟打的词库。')
    return
  }
  // 若为双语篇章长文，优先引导至文章沉浸跟打精读页面
  if ((e.dict as any).type === 'article' || (e.dict as any).isArticle) {
    nav('/practice-articles/' + (e.dict.enName || e.dict.id))
    return
  }
  await startPracticeDict(e.dict)
}

async function startPracticeDict(val: DictResource) {
  try {
    await wordPersistence.clear()
  } catch {}
  runtimeStore.editDict = getDefaultDict(val)
  if (!val.words?.length && !val.custom) {
    try {
      const data = await _getDictDataByUrl(val as any)
      if (data?.words?.length) {
        val.words = data.words
        runtimeStore.editDict.words = data.words
      }
    } catch (err) {
      console.error('加载词典数据失败', err)
    }
  }
  await store.changeDict(getDefaultDict(runtimeStore.editDict))
  const initialTaskWords = getCurrentStudyWord()
  nav('/practice-words/' + (val.enName || val.id), {}, { taskWords: initialTaskWords })
}

async function getDictDetail(val: DictResource) {
  runtimeStore.editDict = getDefaultDict(val)
  nav('/dict', { from: 'list' })
}

function groupByDictTags(dictList: DictResource[]) {
  return dictList.reduce<Record<string, DictResource[]>>((result, dict) => {
    dict.tags.forEach(tag => {
      if (result[tag]) {
        result[tag].push(dict)
      } else {
        result[tag] = [dict]
      }
    })
    return result
  }, {})
}

const { data: dict_list, isFetching } = useFetch(resourceWrap(DICT_LIST.WORD.ALL, '20261101_v1'), { initialCache: false }).json()

const activeDictCategoryTabs = $computed(() => {
  const tabs = systemSettings.value.dict_categories_tabs || []
  return [...tabs]
    .filter(t => t.enabled !== false)
    .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0))
})

function isDictMatchTab(item: any, tab: any) {
  if (!tab || tab.id === 'all') return true
  const lang = (item.language || '').toLowerCase()
  const category = (item.category || '').toLowerCase()
  const name = (item.name || '').toLowerCase()
  const tags = Array.isArray(item.tags) ? item.tags.join(' ').toLowerCase() : ''

  if (tab.matchLang) {
    if (tab.matchLang === 'en') {
      const isOther = lang === 'ja' || lang === 'ko' || lang === 'code' ||
        category.includes('日') || category.includes('韩') ||
        category.includes('代码') || category.includes('程序员') || category.includes('科技')
      if (lang === 'en' || (!lang && !isOther)) return true
    } else if (lang === tab.matchLang.toLowerCase()) {
      return true
    }
  }

  if (Array.isArray(tab.matchKeywords) && tab.matchKeywords.length > 0) {
    return tab.matchKeywords.some((kw: string) => {
      const k = kw.toLowerCase()
      return category.includes(k) || name.includes(k) || tags.includes(k)
    })
  }

  return false
}

function getTabCount(tab: any) {
  if (!dict_list.value) return 0
  if (tab.id === 'all') return dict_list.value.length
  return dict_list.value.filter(item => isDictMatchTab(item, tab)).length
}

const tabThemeClasses: Record<string, { active: string; badgeActive: string }> = {
  indigo: { active: 'bg-indigo-600 text-white border-indigo-600 ring-2 ring-indigo-500/20', badgeActive: 'bg-white/20 text-white' },
  blue: { active: 'bg-blue-600 text-white border-blue-600 ring-2 ring-blue-500/20', badgeActive: 'bg-white/20 text-white' },
  rose: { active: 'bg-rose-500 text-white border-rose-500 ring-2 ring-rose-500/20', badgeActive: 'bg-white/20 text-white' },
  violet: { active: 'bg-violet-600 text-white border-violet-600 ring-2 ring-violet-500/20', badgeActive: 'bg-white/20 text-white' },
  emerald: { active: 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-500/20', badgeActive: 'bg-white/20 text-white' },
  amber: { active: 'bg-amber-600 text-white border-amber-600 ring-2 ring-amber-500/20', badgeActive: 'bg-white/20 text-white' }
}

function getTabTheme(color?: string) {
  return tabThemeClasses[color || 'indigo'] || tabThemeClasses.indigo
}

const filteredDictList = $computed(() => {
  if (!dict_list.value) return []
  if (!currentLangTab || currentLangTab === 'all') return dict_list.value
  const currentTabObj = activeDictCategoryTabs.find(t => t.id === currentLangTab)
  if (!currentTabObj) return dict_list.value
  return dict_list.value.filter(item => isDictMatchTab(item, currentTabObj))
})

const groupedByCategoryAndTag = $computed(() => {
  let data = []
  if (!filteredDictList.length) return data
  const groupByCategory = groupBy(filteredDictList, 'category')
  for (const [key, value] of Object.entries(groupByCategory)) {
    data.push([key, groupByDictTags(value)])
  }
  return data
})

let showSearchInput = $ref(false)
let searchKey = $ref('')

const searchList = computed<any[]>(() => {
  if (searchKey) {
    let s = searchKey.toLowerCase()
    return dict_list.value.filter(item => {
      return (
        item.enName.toLowerCase().includes(s) ||
        item.name.toLowerCase().includes(s) ||
        item.category.toLowerCase().includes(s) ||
        item.tags.join('').replace('所有', '').toLowerCase().includes(s) ||
        item?.url?.toLowerCase?.().includes?.(s)
      )
    })
  }
  return []
})

watch(dict_list, val => {
  if (!val.length) return
  let cet4 = val.find(v => v.id === 1)
  if (!cet4) return
  _nextTick(async () => {
    const Shepherd = await loadJsLib('Shepherd', LIB_JS_URL.SHEPHERD)
    const tour = new Shepherd.Tour(TourConfig)
    tour.on('cancel', () => {
      localStorage.setItem('tour-guide', '1')
    })
    tour.addStep({
      id: 'step2',
      text: '选一本自己准备学习的词典',
      attachTo: { element: '#dict-1', on: 'bottom' },
      buttons: [
        {
          text: `下一步（2/${TourConfig.total}）`,
          action() {
            tour.next()
            selectDict({ dict: cet4 })
          },
        },
      ],
    })

    const r = localStorage.getItem('tour-guide')
    if (settingStore.first && !r && !isMobile()) {
      tour.start()
    }
  }, 500)
})
</script>

<template>
  <BasePage>
    <div class="card min-h-200 dict-list-page" v-loading="isFetching">
      <div class="flex items-center relative gap-2 header-section">
        <BackIcon class="z-2" @click="router.back" />
        <div class="flex flex-1 gap-4" v-if="showSearchInput">
          <BaseInput clearable placeholder="请输入词典名称/缩写/类别" v-model="searchKey" class="flex-1" autofocus />
          <BaseButton @click="((showSearchInput = false), (searchKey = ''))">{{ $t('cancel') }}</BaseButton>
        </div>
        <div class="py-1 flex flex-1 justify-end" v-else>
          <span class="page-title absolute w-full center">{{ $t('dict_list') }}</span>
          <BaseIcon :title="$t('search')" @click="showSearchInput = true" class="z-1" icon="fluent:search-24-regular">
            <IconFluentSearch24Regular />
          </BaseIcon>
        </div>
      </div>
      <!-- 多语言专区顶栏切换 (全动态化配置矩阵驱动，可后台实时增删改、排序与开关) -->
      <div class="flex items-center gap-2.5 my-3 pb-2 border-0 border-b border-solid border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar" v-if="activeDictCategoryTabs.length > 0">
        <button
          v-for="tab in activeDictCategoryTabs"
          :key="tab.id"
          type="button"
          @click="currentLangTab = tab.id"
          :class="[
            'px-3.5 py-1.5 rounded-xl text-xs font-semibold shrink-0 cursor-pointer transition-all border border-solid flex items-center gap-1.5 shadow-sm',
            currentLangTab === tab.id
              ? getTabTheme(tab.colorTheme).active
              : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700'
          ]"
        >
          <span>{{ tab.name }}</span>
          <span
            class="text-[10px] font-bold px-1.5 py-0.2 rounded-full"
            :class="currentLangTab === tab.id ? getTabTheme(tab.colorTheme).badgeActive : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'"
          >
            {{ getTabCount(tab) }} 本
          </span>
        </button>
      </div>

      <!-- 词库数据来源与学习免责声明条 (全动态化配置驱动) -->
      <div class="flex items-center justify-between flex-wrap gap-2 px-3.5 py-2.5 my-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-solid border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-600 dark:text-slate-300">
        <div class="flex items-center gap-2">
          <span class="text-base shrink-0">📖</span>
          <div class="leading-relaxed">
            <span class="font-semibold text-slate-800 dark:text-slate-200">词库来源与维护说明：</span>
            <span>{{ systemSettings.global_copywriting?.dict_disclaimer || '本站词库整理自公开考试大纲、开源词典项目（遵循 CC / MIT 开源协议）及公开词表，部分特色词库与双语例句由平台团队自主校对与持续扩充维护，仅供外语爱好者个人学习与记忆训练使用。' }}</span>
          </div>
        </div>
      </div>

      <div class="mt-4" v-if="searchKey">
        <DictList
          v-if="searchList.length"
          @selectDict="selectDict"
          :list="searchList"
          quantifier="词"
          :select-id="'-1'"
        />
        <Empty v-else text="没有相关词典" />
      </div>
      <div class="w-full" v-else>
        <DictGroup
          v-for="item in groupedByCategoryAndTag"
          :select-id="store.sdict.id"
          @selectDict="selectDict"
          quantifier="词"
          :groupByTag="item[1]"
          :category="item[0]"
        />
      </div>
    </div>
  </BasePage>
</template>

<style scoped lang="scss">

@media (max-width: 768px) {
  .dict-list-page {
    padding: 0.8rem;
    margin-bottom: 1rem;

    .header-section {
      flex-direction: column;
      gap: 0.5rem;

      .flex.flex-1.gap-4 {
        width: 100%;

        .base-input {
          font-size: 0.9rem;
        }

        .base-button {
          padding: 0.5rem 0.8rem;
          font-size: 0.9rem;
        }
      }

      .py-1.flex.flex-1.justify-end {
        width: 100%;

        .page-title {
          font-size: 1.2rem;
        }

        .base-icon {
          font-size: 1.2rem;
        }
      }
    }

    .mt-4 {
      margin-top: 0.8rem;
    }
  }
}

// 超小屏幕适配
@media (max-width: 480px) {
  .dict-list-page {
    padding: 0.5rem;

    .header-section {
      .flex.flex-1.gap-4 {
        .base-input {
          font-size: 0.8rem;
        }

        .base-button {
          padding: 0.4rem 0.6rem;
          font-size: 0.8rem;
        }
      }

      .py-1.flex.flex-1.justify-end {
        .page-title {
          font-size: 1rem;
        }

        .base-icon {
          font-size: 1rem;
        }
      }
    }
  }
}
</style>
