<script setup lang="tsx">
import {
  BackIcon,
  BaseButton,
  BaseIcon,
  BaseInput,
  BasePage,
  DeleteIcon,
  Dialog,
  Form,
  FormItem,
  PopConfirm,
  Textarea,
  Toast,
  VolumeIcon,
} from '@/base'
import { queryWord } from '@/core/apis/words.ts'
import EditBook from '@/components/article/EditBook.vue'
import BaseTable from '@/components/BaseTable.vue'
import PracticeSettingDialog from '@/components/word/PracticeSettingDialog.vue'
import WordItem from '@/components/word/WordItem.vue'
import { flushStatToStore, usePracticeWordPersistence } from '@/core/composables/usePracticePersistence'
import { DICT_LIST, LIB_JS_URL, TourConfig } from '@/core/config/env.ts'
import { getCurrentStudyWord, useWordOptions } from '@/core/hooks/dict.ts'
import { useBaseStore } from '@/core/stores/base.ts'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import { useSettingStore } from '@/core/stores/setting.ts'
import { usePlayWordAudio, useTTsPlayAudio } from '@/core/hooks/sound.ts'
import { Sort, WordPracticeMode } from '@/core/types/enum.ts'
import { getDefaultDict, getDefaultWord } from '@/core/types/func.ts'
import type { Dict, Word } from '@/core/types/types.ts'
import {
  _getDictDataByUrl,
  _nextTick,
  cloneDeep,
  convertToWord,
  ensureCustomDictCopy,
  isDictIdMatch,
  isMobile,
  loadJsLib,
  resourceWrap,
  safeFetchJson,
  reverse,
  shuffle,
  useNav,
} from '@/core/utils'
import { getPracticeWordCacheLocal } from '@/core/utils/cache.ts'
import saveAs from 'file-saver'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSystemSettings } from '@/core/composables/useSystemSettings'
import { useRoute, useRouter } from 'vue-router'

const runtimeStore = useRuntimeStore()
const wordPersistence = usePracticeWordPersistence()
const base = useBaseStore()
const router = useRouter()
const route = useRoute()
const isMob = isMobile()
const { t: $t } = useI18n()
const { settings: systemSettings } = useSystemSettings()
const { isWordCollect, toggleWordCollect, isWordSimple, toggleWordSimple } = useWordOptions()
const ttsPlayAudio = useTTsPlayAudio()
let activeWord = $ref<Word | null>(null)
let loading = $ref(false)
let allList = $ref([])

const getDefaultFormWord = () => {
  return {
    id: '',
    word: '',
    phonetic0: '',
    phonetic1: '',
    note: '',
    trans: '',
    sentences: '',
    phrases: '',
    synos: '',
    relWords: '',
    etymology: '',
  }
}
let isOperate = $ref(false)
let wordForm = $ref(getDefaultFormWord())
let wordFormRef = $ref()
const wordRules = reactive({
  word: [
    { required: true, message: '请输入单词', trigger: 'blur' },
    { max: 100, message: '名称不能超过100个字符', trigger: 'blur' },
  ],
})
let studyLoading = $ref(false)
let officialWordSnapshot = $ref<Word | null>(null)
let wordSearchLoading = $ref(false)

function resetWordForm() {
  wordForm = getDefaultFormWord()
  officialWordSnapshot = null
}

function normalizeApiWord(apiData: Record<string, any>): Word {
  const relWords = apiData.relWords ?? apiData.rel_words
  return getDefaultWord({
    ...apiData,
    id: '',
    relWords: relWords ?? { root: '', rels: [] },
    synos: apiData.synos ?? [],
    etymology: apiData.etymology ?? [],
    trans: apiData.trans ?? [],
    sentences: apiData.sentences ?? [],
    phrases: apiData.phrases ?? [],
    custom: false,
  })
}

function wordContentKey(word: Word) {
  return JSON.stringify({
    word: word.word,
    phonetic0: word.phonetic0 ?? '',
    phonetic1: word.phonetic1 ?? '',
    trans: word.trans ?? [],
    sentences: word.sentences ?? [],
    phrases: word.phrases ?? [],
    synos: word.synos ?? [],
    relWords: word.relWords ?? { root: '', rels: [] },
    etymology: word.etymology ?? [],
  })
}

function isSameWordContent(a: Word, b: Word) {
  return wordContentKey(a) === wordContentKey(b)
}

function onWordFormWordChange(value: string) {
  wordForm.word = value
  if (officialWordSnapshot && value !== officialWordSnapshot.word) {
    officialWordSnapshot = null
  }
}

async function searchOfficialWord() {
  const word = wordForm.word?.trim()
  if (!word) {
    Toast.warning('请输入单词')
    return
  }
  wordSearchLoading = true
  try {
    const res = await queryWord({ word })
    if (!res.success || !res.data) {
      officialWordSnapshot = null
      Toast.warning('单词未收录')
      return
    }
    const normalized = normalizeApiWord(res.data)
    const note = wordForm.note
    const formId = wordForm.id
    wordForm = word2Str({ ...normalized, id: formId })
    wordForm.note = note
    officialWordSnapshot = convertToWord({ ...wordForm })
  } finally {
    wordSearchLoading = false
  }
}

function syncDictInMyStudyList(study = false) {
  _nextTick(() => {
    const originalId = runtimeStore.editDict.id

    runtimeStore.editDict.words = allList
    let temp = ensureCustomDictCopy(runtimeStore.editDict)
    let rIndex = base.word.bookList.findIndex(v => v.id === originalId)
    temp.length = temp.words.length
    runtimeStore.editDict = temp
    if (rIndex > -1) {
      base.word.bookList[rIndex] = getDefaultDict(temp)
      if (study) base.word.studyIndex = rIndex
    } else {
      base.word.bookList.push(getDefaultDict(temp))
      if (study) base.word.studyIndex = base.word.bookList.length - 1
    }
    tableRef.value.getData()
  }, 100)
}

async function onSubmitWord() {
  // return console.log('wordFormRef',wordFormRef,wordFormRef.validate)
  await wordFormRef.validate(valid => {
    if (valid) {
      let data: any = convertToWord(wordForm)
      data.custom = !officialWordSnapshot || !isSameWordContent(data, officialWordSnapshot)
      // 笔记集中存储，不保存在 Word 对象内
      const noteVal = wordForm.note?.trim()
      const wordKey = wordForm.word
      if (noteVal) {
        base.noteData[wordKey] = noteVal
      } else {
        delete base.noteData[wordKey]
      }
      //todo 可以检查的更准确些，比如json对比
      if (data.id) {
        let r = allList.find(v => v.id === data.id)
        if (r) {
          Object.assign(r, data)
          Toast.success('修改成功')
        } else {
          Toast.success('修改失败，未找到单词')
          return
        }
      } else {
        data.id = allList.length + 1
        data.checked = false
        let r = allList.find(v => v.word === wordForm.word)
        if (r) {
          Toast.warning('已有相同名称单词！')
          return
        } else allList.push(data)
        Toast.success('添加成功')
        resetWordForm()
      }
      syncDictInMyStudyList()
    } else {
      Toast.warning('请填写完整')
    }
  })
}

async function batchDel(ids: string[]) {
  let localHandle = () => {
    ids.map(id => {
      let rIndex2 = allList.findIndex(v => v.id === id)
      if (rIndex2 > -1) {
        if (id === wordForm.id) {
          resetWordForm()
        }
        allList.splice(rIndex2, 1)
      }
    })
    tableRef.value.getData()
    syncDictInMyStudyList()
  }
  localHandle()
}

//把word对象的字段全转成字符串
function word2Str(word) {
  let res = getDefaultFormWord()
  res.id = word.id
  res.word = word.word
  res.phonetic1 = word.phonetic1
  res.phonetic0 = word.phonetic0
  res.note = base.noteData[word.word] ?? ''
  res.trans = word.trans.map(v => (v.pos + v.cn).replaceAll('"', '')).join('\n')
  res.sentences = word.sentences.map(v => (v.c + '\n' + v.cn).replaceAll('"', '')).join('\n\n')
  res.phrases = word.phrases.map(v => (v.c + '\n' + v.cn).replaceAll('"', '')).join('\n\n')
  res.synos = word.synos.map(v => (v.pos + v.cn + '\n' + v.ws.join('/')).replaceAll('"', '')).join('\n\n')
  res.relWords = word.relWords.root
    ? '词根:' +
      word.relWords.root +
      '\n\n' +
      word.relWords.rels
        .map(v => (v.pos + '\n' + v.words.map(v => v.c + ':' + v.cn).join('\n')).replaceAll('"', ''))
        .join('\n\n')
    : ''
  res.etymology = word.etymology.map(v => (v.t + '\n' + v.d).replaceAll('"', '')).join('\n\n')
  return res
}

function editWord(word) {
  isOperate = true
  wordForm = word2Str(word)
  officialWordSnapshot = word.custom ? null : convertToWord({ ...wordForm, id: word.id })
  if (isMob) activeTab = 'edit'
}

function addWord() {
  // setTimeout(wordListRef?.scrollToBottom, 100)
  isOperate = true
  resetWordForm()
  if (isMob) activeTab = 'edit'
}

function closeWordForm() {
  isOperate = false
  resetWordForm()
  if (isMob) activeTab = 'list'
}

let isEdit = $ref(false)
let isAdd = $ref(false)
let activeTab = $ref<'list' | 'detail' | 'edit'>('list') // 移动端标签页状态
let _copyData: Dict | null = null // createCopy 生成的副本数据，作为 initialData 传给 EditBook

const showBookDetail = computed(() => {
  return !(isAdd || isEdit)
})

function createCopy() {
  // 生成副本数据，不写入 store。经由 initialData 传给 EditBook，确认后才写入
  const copy = ensureCustomDictCopy(runtimeStore.editDict)
  copy.name = runtimeStore.editDict.name + ' (副本)'
  _copyData = copy
  isAdd = true
}

async function initDictPage() {
  if (route.query?.isAdd) {
    isAdd = true
    runtimeStore.editDict = getDefaultDict()
    allList = runtimeStore.editDict.words || []
    tableRef.value?.getData?.()
    return
  }

  if (!base.load) {
    loading = true
    const unwatch = watch(
      () => base.load,
      async (loaded) => {
        if (loaded) {
          unwatch()
          await loadDictDetail()
        }
      },
      { immediate: true }
    )
    return
  }

  await loadDictDetail()
}

async function loadDictDetail() {
  const targetId = (route.query?.id as string) || (route.params?.id as string)
  if (!runtimeStore.editDict?.id) {
    let d: Dict | undefined = undefined
    if (targetId) {
      d = base.word.bookList.find(v => isDictIdMatch(v, targetId))
      if (!d) {
        let dictList = await safeFetchJson<any[]>(resourceWrap(DICT_LIST.WORD.ALL), [])
        d = (Array.isArray(dictList) ? dictList.flat() : []).find(v => isDictIdMatch(v, targetId))
      }
    }
    if (!d && base.sdict?.id) {
      d = base.sdict
    }
    if (d?.id) {
      runtimeStore.editDict = cloneDeep(d)
    } else {
      return router.push('/words')
    }
  }

  try {
    let dictList = await safeFetchJson<any[]>(resourceWrap(DICT_LIST.WORD.ALL), [])
    let r = Array.isArray(dictList)
      ? dictList.find(v => String(v.id) === String(runtimeStore.editDict.id) || v.enName === runtimeStore.editDict.id || v.enName === runtimeStore.editDict.enName)
      : null
    if (r) {
      if (!runtimeStore.editDict.source && r.source) runtimeStore.editDict.source = r.source
      if (!runtimeStore.editDict.license && r.license) runtimeStore.editDict.license = r.license
      if (!runtimeStore.editDict.licenseUrl && r.licenseUrl) runtimeStore.editDict.licenseUrl = r.licenseUrl
      if (!runtimeStore.editDict.licenseNote && r.licenseNote) runtimeStore.editDict.licenseNote = r.licenseNote
    }
    if (!runtimeStore.editDict.words?.length && !runtimeStore.editDict.custom && !runtimeStore.editDict.system) {
      loading = true
      let dict = await _getDictDataByUrl(runtimeStore.editDict)
      if (r && dict?.words?.length) {
        runtimeStore.editDict.words = dict.words
        runtimeStore.editDict.id = r.id
        runtimeStore.editDict.enName = r.enName
        runtimeStore.editDict.cover = r.cover
        runtimeStore.editDict.category = r.category
        runtimeStore.editDict.tags = r.tags
        runtimeStore.editDict.url = r.url
        runtimeStore.editDict.description = r.description
        runtimeStore.editDict.name = r.name
        runtimeStore.editDict.source = r.source
        runtimeStore.editDict.license = r.license
        runtimeStore.editDict.licenseUrl = r.licenseUrl
        runtimeStore.editDict.licenseNote = r.licenseNote
      } else if (dict?.words?.length) {
        runtimeStore.editDict = dict
      }
      runtimeStore.editDict.length = runtimeStore.editDict.words?.length || 0
    }
  } catch (err) {
    console.warn('获取词典详情异常:', err)
  } finally {
    loading = false
  }

  allList = runtimeStore.editDict.words || []
  tableRef.value?.getData?.()
}

onMounted(initDictPage)

function formClose() {
  if (isEdit) {
    isEdit = false
  } else if (isAdd) {
    _copyData = null
    isAdd = false
  } else {
    router.back()
  }
}

function handleSubmit() {
  _copyData = null
  isEdit = false
  isAdd = false
}

let showPracticeSettingDialog = $ref(false)

const store = useBaseStore()
const settingStore = useSettingStore()
const playWordAudio = usePlayWordAudio()
const { nav } = useNav()

//todo 可以和首页合并
async function startPractice(query = {}) {
  // 确保词典数据已完全载入，防止空词库传入练习页导致任务失败与 Abort
  if (!runtimeStore.editDict.words?.length && !runtimeStore.editDict.custom && !runtimeStore.editDict.system) {
    try {
      const fullDict = await _getDictDataByUrl(runtimeStore.editDict)
      if (fullDict?.words?.length) {
        runtimeStore.editDict.words = fullDict.words
        runtimeStore.editDict.length = fullDict.words.length
        if (fullDict.url) runtimeStore.editDict.url = fullDict.url
      }
    } catch (e) {
      console.warn('进入练习前预载词库数据:', e)
    }
  }

  //这里重置一下，因为下面切换词典后，导致学习进度为0，而切换前的模式有可能需要有进度才可以用
  if (![WordPracticeMode.Free, WordPracticeMode.System, WordPracticeMode.DictationOnly, WordPracticeMode.ListenOnly, WordPracticeMode.Review].includes(settingStore.wordPracticeMode)) {
    settingStore.wordPracticeMode = WordPracticeMode.System
  }
  // 切换词典前，先将进行中的练习统计落库，避免学习记录丢失
  const cache = await getPracticeWordCacheLocal()
  if (cache) {
    flushStatToStore((cache as any)?.statStoreData)
    await wordPersistence.clear()
  }
  await base.changeDict(runtimeStore.editDict)
  window.umami?.track('startStudyWord', {
    name: store.sdict.name,
    index: store.sdict.lastLearnIndex,
    perDayStudyNumber: store.sdict.perDayStudyNumber,
    custom: store.sdict.custom,
    complete: store.sdict.complete,
    wordPracticeMode: settingStore.wordPracticeMode,
  })
  let currentStudy = getCurrentStudyWord()
  nav('practice-words/' + store.sdict.id, query, { taskWords: currentStudy })
}

async function addMyStudyList() {
  if (!runtimeStore.editDict.words?.length && !runtimeStore.editDict.custom && !runtimeStore.editDict.system) {
    try {
      const fullDict = await _getDictDataByUrl(runtimeStore.editDict)
      if (fullDict?.words?.length) {
        runtimeStore.editDict.words = fullDict.words
        runtimeStore.editDict.length = fullDict.words.length
        if (fullDict.url) runtimeStore.editDict.url = fullDict.url
      }
    } catch {}
  }
  if (!runtimeStore.editDict.words?.length) {
    return Toast.warning('没有单词可学习！')
  }
  showPracticeSettingDialog = true
}

async function startTest() {
  loading = true
  //这里重置一下，因为下面切换词典后，导致学习进度为0，而切换前的模式有可能需要有进度才可以用
  if (![WordPracticeMode.Free, WordPracticeMode.System, WordPracticeMode.DictationOnly, WordPracticeMode.ListenOnly, WordPracticeMode.Review].includes(settingStore.wordPracticeMode)) {
    settingStore.wordPracticeMode = WordPracticeMode.System
  }
  await base.changeDict(runtimeStore.editDict)
  loading = false
  nav('words-test/' + store.sdict.id, {}, {})
}

let exportXlsxLoading = $ref(false)
let exportJsonLoading = $ref(false)

let tableRef = ref()

function goImportPage() {
  nav('/import', {
    type: 'word',
    targetId: String(runtimeStore.editDict.id),
    step: '2',
  })
}

async function exportXlsxData() {
  if (exportXlsxLoading) return
  exportXlsxLoading = true
  const XLSX = await loadJsLib('XLSX', LIB_JS_URL.XLSX)
  let list = runtimeStore.editDict.words
  let filename = runtimeStore.editDict.name
  let wb = XLSX.utils.book_new()
  let sheetData = list.map(v => {
    let t = word2Str(v)
    return {
      单词: t.word,
      '音标①': t.phonetic0,
      '音标②': t.phonetic1,
      笔记: t.note,
      翻译: t.trans,
      例句: t.sentences,
      短语: t.phrases,
      近义词: t.synos,
      同根词: t.relWords,
      词源: t.etymology,
    }
  })
  wb.Sheets['Sheet1'] = XLSX.utils.json_to_sheet(sheetData)
  wb.SheetNames = ['Sheet1']
  XLSX.writeFile(wb, `${filename}.xlsx`)
  Toast.success(filename + ' 导出成功！')
  exportXlsxLoading = false
}

async function exportJsonData() {
  if (exportJsonLoading) return
  exportJsonLoading = true
  let list = runtimeStore.editDict.words.map(w => {
    delete w.custom
    delete w.id
    return w
  })
  const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' })
  saveAs(blob, `${runtimeStore.editDict.name}.json`)
  exportJsonLoading = false
}

watch(
  () => loading,
  val => {
    if (!val) return
    _nextTick(async () => {
      const Shepherd = await loadJsLib('Shepherd', LIB_JS_URL.SHEPHERD)
      const tour = new Shepherd.Tour(TourConfig)
      tour.on('cancel', () => {
        localStorage.setItem('tour-guide', '1')
      })
      tour.addStep({
        id: 'step3',
        text: '点击这里开始学习',
        attachTo: { element: '#study', on: 'bottom' },
        buttons: [
          {
            text: `下一步（3/${TourConfig.total}）`,
            action() {
              tour.next()
              addMyStudyList()
            },
          },
        ],
      })

      tour.addStep({
        id: 'step4',
        text: '这里可以选择学习模式、设置学习数量、修改学习进度',
        attachTo: { element: '#mode', on: 'bottom' },
        beforeShowPromise() {
          return new Promise(resolve => {
            const timer = setInterval(() => {
              if (document.querySelector('#mode')) {
                clearInterval(timer)
                setTimeout(resolve, 500)
              }
            }, 100)
          })
        },
        buttons: [
          {
            text: `下一步（4/${TourConfig.total}）`,
            action: async () => {
              tour.next()
              await startPractice({ guide: 1 })
            },
          },
        ],
      })

      const r = localStorage.getItem('tour-guide')
      if (settingStore.first && !r && !isMobile()) {
        tour.start()
      }
    }, 500)
  }
)

const dict = $computed(() => runtimeStore.editDict)

//获取本地单词列表
function getLocalList({ pageNo, pageSize, searchKey }) {
  let list = allList
  let total = allList.length
  if (searchKey.trim()) {
    list = allList.filter(v => v.word.toLowerCase().includes(searchKey.trim().toLowerCase()))
    total = list.length
  }
  const pagedList = list.slice((pageNo - 1) * pageSize, (pageNo - 1) * pageSize + pageSize)
  if (!activeWord && pagedList.length) {
    activeWord = pagedList[0]
  }
  return { list: pagedList, total }
}

async function requestList({ pageNo, pageSize, searchKey }) {
  if (!dict.custom && !dict.system) {
    // 非自定义词典，直接请求json

    //如果没数据则请求
    if (!allList.length) {
      let r = await _getDictDataByUrl(dict)
      allList = r.words
    }
    return getLocalList({ pageNo, pageSize, searchKey })
  } else {
    // 自定义词典
    allList = dict.words
    return getLocalList({ pageNo, pageSize, searchKey })
  }
}

function onSort(type: Sort, pageNo: number, pageSize: number) {
  let fun = reverse
  if ([Sort.reverse, Sort.reverseAll].includes(type)) {
    fun = reverse
  } else if ([Sort.random, Sort.randomAll].includes(type)) {
    fun = shuffle
  }
  allList = allList
    .slice(0, pageSize * (pageNo - 1))
    .concat(fun(allList.slice(pageSize * (pageNo - 1), pageSize * (pageNo - 1) + pageSize)))
    .concat(allList.slice(pageSize * (pageNo - 1) + pageSize))
  runtimeStore.editDict.words = allList
  Toast.success('操作成功')
  tableRef.value.getData()
  syncDictInMyStudyList()
}

const editable = $computed(() => runtimeStore.editDict.custom || runtimeStore.editDict.system)


let showExportModal = $ref(false)

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
  Toast.success('词库文件已成功下载到您的本地电脑！')
}

// 导出 1：标准双语打印版（带音标、词性释义、例句）
function exportTxtPrintable() {
  const dictName = runtimeStore.editDict.name || '记词猫词书'
  const words = allList || []
  let lines = [
    '================================================================================',
    `《${dictName}》单词背诵清单（全量共 ${words.length} 词）`,
    `生成平台：记词猫 (https://tt.jingxialai.com) · 全键盘肌肉记忆伴读平台`,
    `导出日期：${new Date().toLocaleDateString()}`,
    '================================================================================',
    '',
  ]

  words.forEach((w: any, idx: number) => {
    const num = (idx + 1).toString().padStart(4, ' ')
    const phon = w.usphone ? `[${w.usphone}]` : (w.ukphone ? `[${w.ukphone}]` : '')
    lines.push(`${num}. ${w.word}  ${phon}`)
    if (w.trans && w.trans.length) {
      lines.push(`     释义: ${Array.isArray(w.trans) ? w.trans.join('； ') : w.trans}`)
    }
    if (w.sentences && w.sentences.length) {
      lines.push(`     例句: ${w.sentences[0].sentence}`)
      if (w.sentences[0].translation) {
        lines.push(`     翻译: ${w.sentences[0].translation}`)
      }
    }
    lines.push('')
  })

  downloadTextFile(`${dictName}_打印版背诵清单.txt`, lines.join('\n'))
  showExportModal = false
}

// 导出 2：默写自测单（英文留空下划线，用于线下听写默写测试）
function exportTxtQuiz() {
  const dictName = runtimeStore.editDict.name || '记词猫词书'
  const words = allList || []
  let lines = [
    '================================================================================',
    `《${dictName}》默写自测单（全量共 ${words.length} 词）`,
    `生成平台：记词猫 · 请在下划线空白处默写出对应的英文单词：`,
    `导出日期：${new Date().toLocaleDateString()}`,
    '================================================================================',
    '',
  ]

  words.forEach((w: any, idx: number) => {
    const num = (idx + 1).toString().padStart(4, ' ')
    const phon = w.usphone ? `[${w.usphone}]` : ''
    const trans = (w.trans && w.trans.length) ? (Array.isArray(w.trans) ? w.trans.join('； ') : w.trans) : '—'
    lines.push(`${num}. ____________________  ${phon}`)
    lines.push(`     中文释义: ${trans}`)
    lines.push('')
  })

  downloadTextFile(`${dictName}_默写自测表.txt`, lines.join('\n'))
  showExportModal = false
}

// 导出 3：JSON 数据格式（方便备份与离线分享）
function exportFullJsonData() {
  const dictName = runtimeStore.editDict.name || '记词猫词书'
  const words = allList || []
  const data = {
    name: dictName,
    enName: runtimeStore.editDict.enName,
    total: words.length,
    exported_at: new Date().toISOString(),
    words: words,
  }
  const jsonStr = JSON.stringify(data, null, 2)
  downloadTextFile(`${dictName}_完整数据.json`, jsonStr)
  showExportModal = false
}

// 导出 4：Anki 闪卡格式（Tab 分隔，可直接导入 Anki 软件制作数字卡包）
function exportAnkiData() {
  const dictName = runtimeStore.editDict.name || '记词猫词书'
  const words = allList || []
  let lines: string[] = []

  words.forEach((w: any) => {
    const word = (w.word || '').trim()
    if (!word) return
    const phon = w.usphone ? `/${w.usphone}/` : (w.ukphone ? `/${w.ukphone}/` : '')
    const trans = (w.trans && w.trans.length) ? (Array.isArray(w.trans) ? w.trans.join('<br>') : w.trans) : ''
    let example = ''
    if (w.sentences && w.sentences.length) {
      example = `<br><br><small style="color:#666">${w.sentences[0].sentence || w.sentences[0].c || ''}<br>${w.sentences[0].translation || w.sentences[0].cn || ''}</small>`
    }
    const front = word
    const back = `${phon ? `<b>${phon}</b><br>` : ''}${trans}${example}`
    const tag = dictName.replace(/\s+/g, '_')
    lines.push(`${front}\t${back}\t${tag}`)
  })

  downloadTextFile(`${dictName}_Anki卡包.txt`, lines.join('\n'))
  showExportModal = false
}

defineRender(() => {
  return (
    <BasePage>
      {showBookDetail.value ? (
        <div className="card mb-0 dict-detail-card flex flex-col">
          <div class="dict-header flex flex-col xl:flex-row xl:items-center justify-between gap-3 mb-3 pb-3 border-b border-solid border-slate-100 dark:border-slate-800">
            <div class="flex items-center gap-3 min-w-0 flex-1">
              <BackIcon class="dict-back shrink-0 cursor-pointer" />
              <h1 class="dict-title page-title text-xl md:text-2xl font-bold text-[var(--color-main-text)] m-0 leading-tight">
                {runtimeStore.editDict.name}
              </h1>
            </div>
            <div class="dict-actions flex items-center gap-2 flex-wrap shrink-0">
              <BaseButton
                type="primary"
                loading={studyLoading || loading}
                onClick={() => startPractice()}
                class="font-bold shadow-sm flex items-center gap-1.5"
              >
                <svg class="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
                <span>{runtimeStore.editDict.id === 'wordWrong' ? '开启错词训练' : '开始打字练习'}</span>
              </BaseButton>
              <BaseButton
                loading={studyLoading || loading}
                type="info"
                onClick={() => (showExportModal = true)}
                class="flex items-center gap-1.5 hover:border-indigo-500 transition"
                title="导出下载到本地设备"
              >
                <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                <span>导出词库</span>
              </BaseButton>
              {runtimeStore.editDict.custom ? (
                <BaseButton loading={studyLoading || loading} type="info" onClick={() => (isEdit = true)}>
                  {$t('edit')}
                </BaseButton>
              ) : (
                <BaseButton loading={studyLoading || loading} type="info" onClick={createCopy}>
                  {$t('create_copy')}
                </BaseButton>
              )}
              <BaseButton loading={studyLoading || loading} type="info" onClick={startTest}>
                {$t('test')}
              </BaseButton>
              <BaseButton id="study" loading={studyLoading || loading} onClick={addMyStudyList}>
                {$t('learn')}
              </BaseButton>
            </div>
          </div>
          <div class="flex flex-col gap-2.5 my-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-solid border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-600 dark:text-slate-300">
            {dict.description && (
              <div class="flex items-start gap-2 leading-relaxed text-sm">
                <span class="font-semibold text-slate-800 dark:text-white shrink-0">{$t('introduction')}：</span>
                <span>{dict.description}</span>
              </div>
            )}
            {(dict.source || dict.license) && (
              <div class="flex flex-wrap items-center gap-2 pt-2 border-0 border-t border-solid border-slate-200/60 dark:border-slate-700/60">
                {dict.license && (
                  <span class="px-2 py-0.5 rounded-md font-mono font-semibold text-[11px] bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-solid border-indigo-200 dark:border-indigo-800/50">
                    {dict.license}
                  </span>
                )}
                {dict.source && (
                  <div class="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                    <span class="font-medium text-slate-700 dark:text-slate-200">数据源：</span>
                    {dict.licenseUrl ? (
                      <a href={dict.licenseUrl} target="_blank" rel="noopener noreferrer" class="hover:text-indigo-600 dark:hover:text-indigo-400 underline underline-offset-2">
                        {dict.source}
                      </a>
                    ) : (
                      <span>{dict.source}</span>
                    )}
                  </div>
                )}
                {dict.licenseNote && (
                  <div class="text-[11px] text-slate-400 dark:text-slate-400 w-full mt-0.5 leading-relaxed">
                    📜 来源说明：{dict.licenseNote}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 移动端标签页导航 */}
          {isMob && (
            <div class="tab-navigation mb-3">
              <div class={`tab-item ${activeTab === 'list' ? 'active' : ''}`} onClick={() => (activeTab = 'list')}>
                {$t('word_list')}
              </div>
              <div class={`tab-item ${activeTab === 'detail' ? 'active' : ''}`} onClick={() => (activeTab = 'detail')}>
                单词精读
              </div>
              {isOperate && (
                <div class={`tab-item ${activeTab === 'edit' ? 'active' : ''}`} onClick={() => (activeTab = 'edit')}>
                  {wordForm.id ? $t('edit') : $t('add')}
                  {$t('word')}
                </div>
              )}
            </div>
          )}

          <div class="flex flex-1 overflow-hidden content-area">
            <div class={`word-list-section ${isMob && activeTab !== 'list' ? 'mobile-hidden' : ''}`}>
              <BaseTable
                ref={tableRef}
                class="h-full"
                request={requestList}
                onDel={batchDel}
                onSort={onSort}
                onAdd={addWord}
                onImport={goImportPage}
                onExportXlsx={exportXlsxData}
                onExportJson={exportJsonData}
                exportXlsxLoading={exportXlsxLoading}
                exportJsonLoading={exportJsonLoading}
                readonly={!editable}
                readonlyTip={$t('create_copy_to_edit')}
              >
                {val => (
                  <WordItem
                    showTransPop={false}
                    active={activeWord?.id === val.item.id || (Boolean(activeWord?.word) && activeWord?.word === val.item.word)}
                    onClick={() => {
                      activeWord = val.item
                      if (isMob) activeTab = 'detail'
                      playWordAudio(val.item.word, true, undefined, undefined, {
                        lang: val.item.langType || dict.language,
                        phonetic: val.item.notation || val.item.phonetic0,
                      })
                    }}
                    index={val.index}
                    showCollectIcon={false}
                    showMarkIcon={false}
                    excludeDictId={runtimeStore.editDict.id}
                    item={val.item}
                  >
                    {{
                      prefix: () => val.checkbox(val.item),
                      suffix: () => (
                        <div class="flex flex-col">
                          <BaseIcon
                            class="option-icon"
                            disabled={!editable}
                            title={runtimeStore.editDict.custom ? $t('edit') : $t('create_copy_to_edit')}
                            onClick={() => runtimeStore.editDict.custom && editWord(val.item)}
                          >
                            <IconFluentTextEditStyle20Regular />
                          </BaseIcon>
                          {editable ? (
                            <PopConfirm title="确认删除？" onConfirm={() => batchDel([val.item.id])}>
                              <BaseIcon class="option-icon" title={$t('delete')}>
                                <DeleteIcon />
                              </BaseIcon>
                            </PopConfirm>
                          ) : (
                            <BaseIcon class="option-icon" disabled={true} title={$t('create_copy_to_edit')}>
                              <DeleteIcon />
                            </BaseIcon>
                          )}
                        </div>
                      ),
                    }}
                  </WordItem>
                )}
              </BaseTable>
            </div>
            {isOperate ? (
              <div class={`edit-section flex-1 flex flex-col ${isMob && activeTab !== 'edit' ? 'mobile-hidden' : ''}`}>
                <div class="common-title">
                  {wordForm.id ? $t('edit') : $t('add')}
                  {$t('word')}
                </div>
                <Form
                  class="flex-1 overflow-auto pr-2"
                  ref={e => (wordFormRef = e)}
                  rules={wordRules}
                  model={wordForm}
                  label-width="7rem"
                >
                  <FormItem label="单词" prop="word">
                    <BaseInput
                      modelValue={wordForm.word}
                      onUpdate:modelValue={onWordFormWordChange}
                      searchable
                      searchLoading={wordSearchLoading}
                      clearable
                      onSearch={searchOfficialWord}
                      onEnter={searchOfficialWord}
                    />
                  </FormItem>
                  <FormItem label="英音音标">
                    <BaseInput modelValue={wordForm.phonetic0} onUpdate:modelValue={e => (wordForm.phonetic0 = e)} />
                  </FormItem>
                  <FormItem label="美音音标">
                    <BaseInput modelValue={wordForm.phonetic1} onUpdate:modelValue={e => (wordForm.phonetic1 = e)} />
                  </FormItem>
                  <FormItem label="翻译">
                    <Textarea
                      modelValue={wordForm.trans}
                      onUpdate:modelValue={e => (wordForm.trans = e)}
                      placeholder="一行一个翻译，前面词性，后面内容（如n.取消）；多个翻译请换行"
                      autosize={{ minRows: 6, maxRows: 10 }}
                    />
                  </FormItem>
                  <FormItem label="笔记">
                    <Textarea
                      modelValue={wordForm.note}
                      onUpdate:modelValue={e => (wordForm.note = e)}
                      placeholder="记录这个单词的个人笔记"
                      autosize={{ minRows: 3, maxRows: 8 }}
                    />
                  </FormItem>
                  <FormItem label="例句">
                    <Textarea
                      modelValue={wordForm.sentences}
                      onUpdate:modelValue={e => (wordForm.sentences = e)}
                      placeholder="一行原文，一行译文；多个请换两行"
                      autosize={{ minRows: 6, maxRows: 10 }}
                    />
                  </FormItem>
                  <FormItem label="短语">
                    <Textarea
                      modelValue={wordForm.phrases}
                      onUpdate:modelValue={e => (wordForm.phrases = e)}
                      placeholder="一行原文，一行译文；多个请换两行"
                      autosize={{ minRows: 6, maxRows: 10 }}
                    />
                  </FormItem>
                  <FormItem label="同义词">
                    <Textarea
                      modelValue={wordForm.synos}
                      onUpdate:modelValue={e => (wordForm.synos = e)}
                      placeholder="请参考已有单词格式"
                      autosize={{ minRows: 6, maxRows: 20 }}
                    />
                  </FormItem>
                  <FormItem label="同根词">
                    <Textarea
                      modelValue={wordForm.relWords}
                      onUpdate:modelValue={e => (wordForm.relWords = e)}
                      placeholder="请参考已有单词格式"
                      autosize={{ minRows: 6, maxRows: 20 }}
                    />
                  </FormItem>
                  <FormItem label="词源">
                    <Textarea
                      modelValue={wordForm.etymology}
                      onUpdate:modelValue={e => (wordForm.etymology = e)}
                      placeholder="请参考已有单词格式"
                      autosize={{ minRows: 6, maxRows: 10 }}
                    />
                  </FormItem>
                </Form>
                <div class="center">
                  <BaseButton type="info" onClick={closeWordForm}>
                    {$t('close')}
                  </BaseButton>
                  <BaseButton type="primary" onClick={onSubmitWord}>
                    {$t('save')}
                  </BaseButton>
                </div>
              </div>
            ) : (
              <div class={`inspector-section flex-1 flex flex-col ${isMob && activeTab !== 'detail' ? 'mobile-hidden' : ''}`}>
                {activeWord ? (
                  <div class="inspector-card h-full flex flex-col bg-second rounded-xl overflow-hidden border border-item">
                    {/* A. 顶部吸顶面板：单词大标题 + 音标 + 快捷发音 + 快捷操作 */}
                    <div class="inspector-header shrink-0 p-4 border-b border-item bg-third/40 flex flex-col gap-3">
                      <div class="flex items-center justify-between gap-2 flex-wrap">
                        <div class="flex items-baseline gap-3 flex-wrap">
                          <span class="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 font-serif">
                            {activeWord.word}
                          </span>
                          {activeWord.notation && activeWord.notation !== activeWord.word && (
                            <span class="text-sm font-mono text-rose-500 font-semibold bg-rose-500/10 px-2 py-0.5 rounded">
                              {activeWord.notation}
                            </span>
                          )}
                        </div>

                        {/* 快捷动作栏 */}
                        <div class="flex items-center gap-2">
                          <BaseButton
                            size="small"
                            type={isWordCollect(activeWord) ? 'primary' : 'info'}
                            onClick={() => {
                              toggleWordCollect(activeWord)
                              Toast.success(isWordCollect(activeWord) ? '已加入收藏本 ⭐' : '已取消收藏')
                            }}
                            class="font-medium"
                          >
                            {isWordCollect(activeWord) ? '⭐ 已收藏' : '☆ 收藏'}
                          </BaseButton>

                          <BaseButton
                            size="small"
                            type={isWordSimple(activeWord) ? 'success' : 'info'}
                            onClick={() => {
                              toggleWordSimple(activeWord)
                              Toast.success(isWordSimple(activeWord) ? '已标为已掌握 ✔️' : '已取消已掌握标记')
                            }}
                            class="font-medium"
                          >
                            {isWordSimple(activeWord) ? '✔️ 已掌握' : '标为掌握'}
                          </BaseButton>

                          {editable && (
                            <BaseButton
                              size="small"
                              type="info"
                              onClick={() => editWord(activeWord)}
                              title="编辑当前词条"
                            >
                              ✏️ 编辑
                            </BaseButton>
                          )}
                        </div>
                      </div>

                      {/* 音标发音栏 */}
                      <div class="flex items-center gap-2 flex-wrap text-xs">
                        {activeWord.phonetic0 && (
                          <button
                            type="button"
                            class="phonetic-badge flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                            onClick={() =>
                              playWordAudio(activeWord.word, true, undefined, undefined, {
                                lang: activeWord.langType || dict.language,
                                phonetic: activeWord.phonetic0,
                              })
                            }
                            title="点击收听英音发音"
                          >
                            <span class="text-[10px] font-bold text-indigo-500 uppercase">英</span>
                            <span class="font-mono">{activeWord.phonetic0}</span>
                            <VolumeIcon class="w-3.5 h-3.5 text-indigo-500" />
                          </button>
                        )}

                        {activeWord.phonetic1 && (
                          <button
                            type="button"
                            class="phonetic-badge flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                            onClick={() =>
                              playWordAudio(activeWord.word, true, undefined, undefined, {
                                lang: activeWord.langType || dict.language,
                                phonetic: activeWord.phonetic1,
                              })
                            }
                            title="点击收听美音发音"
                          >
                            <span class="text-[10px] font-bold text-amber-500 uppercase">美</span>
                            <span class="font-mono">{activeWord.phonetic1}</span>
                            <VolumeIcon class="w-3.5 h-3.5 text-amber-500" />
                          </button>
                        )}

                        {!activeWord.phonetic0 && !activeWord.phonetic1 && (
                          <button
                            type="button"
                            class="phonetic-badge flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 cursor-pointer border border-indigo-200 dark:border-indigo-800"
                            onClick={() =>
                              playWordAudio(activeWord.word, true, undefined, undefined, {
                                lang: activeWord.langType || dict.language,
                              })
                            }
                          >
                            <span>发音朗读</span>
                            <VolumeIcon class="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* B. 滚动主体：结构化释义卡片、精选双语例句、搭配短语、同反义词 */}
                    <div class="inspector-body flex-1 overflow-y-auto p-4 space-y-4">
                      {/* 1. 核心中文释义 */}
                      <div class="inspector-section-block">
                        <div class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                          <span>📖</span>
                          <span>考纲核心释义</span>
                        </div>
                        <div class="space-y-2">
                          {activeWord.trans && activeWord.trans.length > 0 ? (
                            activeWord.trans.map((t, idx) => {
                              const pos = t.pos || ''
                              let posClass = 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20'
                              if (pos.startsWith('v')) posClass = 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/30'
                              else if (pos.startsWith('n')) posClass = 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                              else if (pos.startsWith('adj')) posClass = 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30'
                              else if (pos.startsWith('adv')) posClass = 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/30'

                              return (
                                <div
                                  key={idx}
                                  class="flex items-start gap-2.5 p-2 rounded-lg bg-third/30 hover:bg-third/60 transition-colors"
                                >
                                  {pos && (
                                    <span class={`shrink-0 font-mono font-bold text-xs px-2 py-0.5 rounded border ${posClass}`}>
                                      {pos}
                                    </span>
                                  )}
                                  <div class="text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed overflow-wrap-anywhere">
                                    {t.cn}
                                  </div>
                                </div>
                              )
                            })
                          ) : (
                            <div class="text-sm text-slate-400 italic">暂无明确释义</div>
                          )}
                        </div>
                      </div>

                      {/* 2. 精选权威双语例句 */}
                      {activeWord.sentences && activeWord.sentences.length > 0 && (
                        <div class="inspector-section-block">
                          <div class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                            <span>📘</span>
                            <span>精选双语考点例句 ({activeWord.sentences.length})</span>
                          </div>
                          <div class="space-y-2.5">
                            {activeWord.sentences.map((st, sIdx) => (
                              <div
                                key={sIdx}
                                class="sentence-card p-3 rounded-lg bg-third/20 border border-item hover:border-indigo-400/50 transition-all flex flex-col gap-1.5"
                              >
                                <div class="flex items-start justify-between gap-2">
                                  <div class="text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed font-serif overflow-wrap-anywhere">
                                    {st.c}
                                  </div>
                                  <button
                                    type="button"
                                    class="sentence-audio-btn shrink-0 p-1 rounded-md text-slate-400 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                                    title="朗读此例句"
                                    onClick={() => ttsPlayAudio(st.c, { lang: activeWord.langType || 'en-US' })}
                                  >
                                    <VolumeIcon class="w-4 h-4" />
                                  </button>
                                </div>
                                {st.cn && (
                                  <div class="text-xs text-slate-500 dark:text-slate-400 leading-normal">
                                    {st.cn}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 3. 常用短语与高频搭配 */}
                      {activeWord.phrases && activeWord.phrases.length > 0 && (
                        <div class="inspector-section-block">
                          <div class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                            <span>💡</span>
                            <span>核心常用短语搭配 ({activeWord.phrases.length})</span>
                          </div>
                          <div class="flex flex-wrap gap-2">
                            {activeWord.phrases.map((ph, pIdx) => (
                              <div
                                key={pIdx}
                                class="px-3 py-1.5 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/50 dark:border-indigo-800/40 text-xs flex flex-col gap-0.5"
                              >
                                <span class="font-bold text-indigo-900 dark:text-indigo-200 font-serif">
                                  {ph.c}
                                </span>
                                <span class="text-[11px] text-slate-500 dark:text-slate-400">
                                  {ph.cn}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 4. 近义词辨析 */}
                      {activeWord.synos && activeWord.synos.length > 0 && (
                        <div class="inspector-section-block">
                          <div class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                            <svg class="w-3.5 h-3.5 text-sky-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
                            </svg>
                            <span>近义词辨析与替换</span>
                          </div>
                          <div class="space-y-2">
                            {activeWord.synos.map((syn, syIdx) => (
                              <div key={syIdx} class="p-2.5 rounded-lg bg-third/20 border border-item text-xs flex flex-col gap-1">
                                <div class="flex items-center gap-1.5 text-slate-500">
                                  {syn.pos && <span class="font-mono font-bold text-sky-600">{syn.pos}</span>}
                                  <span>{syn.cn}</span>
                                </div>
                                {syn.ws && (
                                  <div class="flex flex-wrap gap-1.5 mt-0.5">
                                    {syn.ws.map((w, wIdx) => (
                                      <span
                                        key={wIdx}
                                        class="px-2 py-0.5 rounded bg-slate-200/60 dark:bg-slate-700/60 font-mono text-slate-700 dark:text-slate-300"
                                      >
                                        {w}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 5. 派生词与同根词 */}
                      {activeWord.relWords && (activeWord.relWords.root || (activeWord.relWords.rels && activeWord.relWords.rels.length > 0)) && (
                        <div class="inspector-section-block">
                          <div class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                            <svg class="w-3.5 h-3.5 text-emerald-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                              <line x1="6" y1="3" x2="6" y2="15"/>
                              <circle cx="18" cy="6" r="3"/>
                              <circle cx="6" cy="18" r="3"/>
                              <path d="M18 9a9 9 0 0 1-9 9"/>
                            </svg>
                            <span>词根与派生词</span>
                          </div>
                          <div class="p-3 rounded-lg bg-third/20 border border-item text-xs space-y-2">
                            {activeWord.relWords.root && (
                              <div class="flex items-center gap-2">
                                <span class="text-slate-400 font-semibold">词根:</span>
                                <span class="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                                  {activeWord.relWords.root}
                                </span>
                              </div>
                            )}
                            {activeWord.relWords.rels?.map((rel, rIdx) => (
                              <div key={rIdx} class="flex flex-col gap-1">
                                <span class="text-sky-600 font-bold font-mono">{rel.pos}</span>
                                <div class="flex flex-wrap gap-2">
                                  {rel.words?.map((rw, rwIdx) => (
                                    <span key={rwIdx} class="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                      <strong class="font-medium">{rw.c}</strong>: {rw.cn}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 6. 词源典故与助记 */}
                      {activeWord.etymology && activeWord.etymology.length > 0 && (
                        <div class="inspector-section-block">
                          <div class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                            <svg class="w-3.5 h-3.5 text-amber-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
                              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                            </svg>
                            <span>词源典故与助记</span>
                          </div>
                          <div class="space-y-2">
                            {activeWord.etymology.map((et, eIdx) => (
                              <div key={eIdx} class="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
                                {et.t && <div class="font-bold text-amber-700 dark:text-amber-400 mb-1">{et.t}</div>}
                                <div class="whitespace-pre-line">{et.d}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 7. 个人笔记 */}
                      {base.noteData[activeWord.word] && (
                        <div class="inspector-section-block">
                          <div class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                            <span>📝</span>
                            <span>我的生词笔记</span>
                          </div>
                          <div class="p-3 rounded-lg bg-third/30 border border-item text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                            {base.noteData[activeWord.word]}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div class="h-full flex flex-col items-center justify-center p-8 text-center text-slate-400 bg-second rounded-xl border border-dashed border-item">
                    <div class="text-5xl mb-3">👈</div>
                    <div class="text-base font-bold text-slate-600 dark:text-slate-300 mb-1">
                      点击左侧单词查看完整释义
                    </div>
                    <div class="text-xs text-slate-400 max-w-xs leading-relaxed">
                      点击任意单词，即可在此即时研读音标发音、多词性分类、双语例句、搭配短语及词源
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div class="card mb-0 dict-detail-card">
          <div class="dict-header flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3 pb-2 border-b border-solid border-slate-100 dark:border-slate-800">
            <div class="flex items-center gap-3 min-w-0 flex-1">
              <BackIcon class="dict-back shrink-0 cursor-pointer" onClick={formClose} />
              <h1 class="dict-title page-title text-xl md:text-2xl font-bold truncate text-[var(--color-main-text)] m-0">
                {isAdd ? $t('create_dict') : $t('edit_dict')}
              </h1>
            </div>
          </div>
          <div class="center">
            <EditBook
              isAdd={isAdd}
              isBook={false}
              initialData={_copyData}
              onClose={formClose}
              onSubmit={handleSubmit}
            />
          </div>
        </div>
      )}

      <PracticeSettingDialog
        showLeftOption
        modelValue={showPracticeSettingDialog}
        onUpdate:modelValue={val => (showPracticeSettingDialog = val)}
        onConfirm={startPractice}
      />

      <Dialog
        title="📥 导出 / 下载词库到本地设备"
        modelValue={showExportModal}
        footer={false}
        onClose={() => (showExportModal = false)}
      >
        <div class="p-4 pt-0 space-y-3.5 text-xs">
          <p class="text-slate-500 leading-normal">
            将当前词库完整下载至您的本地设备，支持离线无网复习、纸质 A4 打印或听写自测：
          </p>
          <div class="space-y-2.5">
            <div
              class="p-3.5 rounded-xl border border-solid border-[var(--color-item-border)] bg-[var(--color-second)] hover:border-indigo-500 transition cursor-pointer flex items-center justify-between group"
              onClick={exportTxtPrintable}
            >
              <div>
                <div class="font-bold text-sm text-[var(--color-main-text)] group-hover:text-indigo-600 transition flex items-center gap-1.5">
                  <span>📄 导出 TXT 打印版背诵单</span>
                </div>
                <div class="text-[11px] text-slate-500 mt-1">包含规范序号、音标、词性中文释义及双语例句，排版整洁，可直接打印</div>
              </div>
              <BaseButton size="small" type="primary">下载 TXT</BaseButton>
            </div>

            <div
              class="p-3.5 rounded-xl border border-solid border-[var(--color-item-border)] bg-[var(--color-second)] hover:border-emerald-500 transition cursor-pointer flex items-center justify-between group"
              onClick={exportTxtQuiz}
            >
              <div>
                <div class="font-bold text-sm text-[var(--color-main-text)] group-hover:text-emerald-600 transition flex items-center gap-1.5">
                  <span>📑 导出默写自测表 (下划线空白版)</span>
                </div>
                <div class="text-[11px] text-slate-500 mt-1">隐藏英文留出下划线，仅保留音标与中文，适合课后听写与自测默写</div>
              </div>
              <BaseButton size="small">下载自测单</BaseButton>
            </div>

            <div
              class="p-3.5 rounded-xl border border-solid border-[var(--color-item-border)] bg-[var(--color-second)] hover:border-purple-500 transition cursor-pointer flex items-center justify-between group"
              onClick={exportFullJsonData}
            >
              <div>
                <div class="font-bold text-sm text-[var(--color-main-text)] group-hover:text-purple-600 transition flex items-center gap-1.5">
                  <span>💾 导出标准 JSON 词库数据包</span>
                </div>
                <div class="text-[11px] text-slate-500 mt-1">全量单词结构化 JSON，方便本地技术备份或流转</div>
              </div>
              <BaseButton size="small">下载 JSON</BaseButton>
            </div>

            {systemSettings.value.anki_export_enabled && (
              <div
                class="p-3.5 rounded-xl border border-solid border-[var(--color-item-border)] bg-[var(--color-second)] hover:border-amber-500 transition cursor-pointer flex items-center justify-between group"
                onClick={exportAnkiData}
              >
                <div>
                  <div class="font-bold text-sm text-[var(--color-main-text)] group-hover:text-amber-600 transition flex items-center gap-1.5">
                    <span>⚡ 导出 Anki 记忆卡包格式 (.txt)</span>
                  </div>
                  <div class="text-[11px] text-slate-500 mt-1">标准 Tab 分隔闪卡格式，可直接导入 Anki 软件制作移动端记忆卡</div>
                </div>
                <BaseButton size="small">下载 Anki 包</BaseButton>
              </div>
            )}
          </div>
        </div>
      </Dialog>
    </BasePage>
  )
})
</script>

<style scoped lang="scss">
.dict-detail-card {
  height: calc(100vh - 3rem);
}

.dict-header {
  gap: 0.75rem;
}

.dict-actions {
  flex-wrap: wrap;
}

.dict-title {
  max-width: 100%;
}

.word-list-section {
  width: 40%;
  min-width: 320px;
  max-width: 480px;
  flex-shrink: 0;
  border-right: 1px solid var(--color-item-border, rgba(226, 232, 240, 0.8));
  padding-right: 0.75rem;
}

.inspector-section {
  flex: 1;
  min-width: 0; /* 关键：防止 flex 子项被文本撑破 */
  margin-left: 1rem;
  overflow: hidden;
  height: 100%;
}

.edit-section {
  flex: 1;
  min-width: 0;
  margin-left: 1rem;
  overflow: hidden;
  height: 100%;
}

.inspector-card {
  box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.05);
}

.overflow-wrap-anywhere {
  overflow-wrap: anywhere;
  word-break: break-word;
}

:deep(.common-list-item.active) {
  border-color: var(--color-primary, #409eff) !important;
  box-shadow: 0 0 0 1px var(--color-primary, #409eff), 0 4px 12px -2px rgba(64, 158, 255, 0.15) !important;
  background-color: rgba(64, 158, 255, 0.06) !important;
}

.tab-navigation {
  display: none; // 默认隐藏，移动端显示
}

.mobile-hidden {
  display: none;
}

@media (max-width: 768px) {
  .dict-detail-card {
    height: unset;
    min-height: calc(100vh - 2rem);
    margin-bottom: 0 !important;
  }

  .dict-header {
    width: 100%;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 0.75rem;
  }

  .dict-header .dict-back {
    align-self: flex-start;
  }

  .dict-header .dict-title {
    position: static !important;
    width: 100%;
  }

  .dict-header .dict-actions {
    width: 100%;
    justify-content: center;
    gap: 0.75rem;
  }

  .tab-navigation {
    display: flex;
    border-bottom: 2px solid var(--color-item-border);
    margin-bottom: 1rem;
    gap: 0;

    .tab-item {
      flex: 1;
      padding: 0.75rem 1rem;
      text-align: center;
      cursor: pointer;
      font-size: 0.95rem;
      font-weight: 500;
      color: var(--color-sub-text);
      border-bottom: 2px solid transparent;
      margin-bottom: -2px;
      transition: all 0.3s ease;
      user-select: none;

      &:active {
        transform: scale(0.98);
      }

      &.active {
        color: var(--color-icon-hightlight);
        border-bottom-color: var(--color-icon-hightlight);
      }
    }
  }

  .content-area {
    flex-direction: column;

    .word-list-section,
    .inspector-section,
    .edit-section {
      width: 100% !important;
      margin-left: 0 !important;
      max-width: 100%;
      border-right: none !important;
      padding-right: 0 !important;
    }

    .edit-section {
      margin-top: 0;
    }
  }
}

// 超小屏幕适配
@media (max-width: 480px) {
  .dict-detail-card {
    height: unset;
    min-height: calc(100vh - 1rem);
  }

  .tab-navigation {
    .tab-item {
      padding: 0.6rem 0.5rem;
      font-size: 0.9rem;
    }
  }
}
</style>
